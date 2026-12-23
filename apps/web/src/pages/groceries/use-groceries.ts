import {
  isoWeekOf,
  type ItemPatch,
  type ShoppingItem,
  type ShoppingItemInput,
  type ShoppingList,
  type ShopInput,
  type StockRule,
  weekDays,
} from "@nutrigo/shared";
import { useEffect, useRef, useState } from "react";
import {
  createSyncQueue,
  idbStore,
  memoryStore,
  type QueueOp,
  type SyncQueue,
  withPendingItems,
} from "../../sync-queue.ts";
import { addDays } from "../shared/dates.ts";

const SAVE_ERROR =
  "Couldn’t save the change. Check the connection and try again.";

const listUrl = (isoWeek: string) => `/api/shopping-lists/${isoWeek}`;
const send = (method: string, url: string, body?: unknown) =>
  fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const defaultQueue = createSyncQueue(
  typeof indexedDB === "undefined" ? memoryStore() : idbStore(),
  send,
);

export type Connection = "idle" | "offline" | "syncing" | "error";

export type Change = { item: ShoppingItem; patch: ItemPatch };
export type Groceries = ReturnType<typeof useGroceries>;

type View =
  | { status: "loading" }
  | { status: "error" }
  /** `list` is null when none was generated. */
  | { status: "ready"; list: ShoppingList | null };

/**
 * One week's list and its changes. A change shows at once and waits in a queue on the device,
 * which sends it when the network allows (SPEC-005 AC-6 to AC-8).
 */
export function useGroceries(isoWeek: string, queue: SyncQueue = defaultQueue) {
  const [view, setView] = useState<View>({ status: "loading" });
  const [previous, setPrevious] = useState<ShoppingList | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(0);
  /** The items with a change that waits on the device. */
  const [waitingIds, setWaitingIds] = useState<ReadonlySet<number>>(new Set());
  /** How many times changes reached the server. */
  const [saves, setSaves] = useState(0);
  const [connection, setConnection] = useState<Connection>(
    navigator.onLine ? "idle" : "offline",
  );
  // After a failed send, the server may have newer values: reload the list once it goes through.
  const stale = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setView({ status: "loading" });
    const before = isoWeekOf(addDays(weekDays(isoWeek)[0]!, -7));
    Promise.all([
      fetch(listUrl(isoWeek), { signal }),
      fetch(listUrl(before), { signal }).catch(() => null),
    ])
      .then(async ([current, last]) => {
        if (!current.ok && current.status !== 404) throw new Error();
        const list = current.ok
          ? ((await current.json()) as ShoppingList)
          : null;
        const lastList = last?.ok
          ? ((await last.json()) as ShoppingList)
          : null;
        const waiting = await queue.forWeek(isoWeek);
        if (signal.aborted) return;
        setPrevious(lastList);
        setView({ status: "ready", list: list && withChanges(list, waiting) });
      })
      .catch(() => {
        if (!signal.aborted) setView({ status: "error" });
      });
    return () => controller.abort();
  }, [isoWeek, queue, attempt]);

  const setItems = (change: (items: ShoppingItem[]) => ShoppingItem[]) =>
    setView((v) =>
      v.status === "ready" && v.list
        ? { ...v, list: { ...v.list, items: change(v.list.items) } }
        : v,
    );

  /** Reads the list again, and shows the changes that still wait on top of it. */
  async function refresh() {
    const res = await fetch(listUrl(isoWeek)).catch(() => null);
    if (!res?.ok) return;
    const list = (await res.json()) as ShoppingList;
    const waiting = await queue.forWeek(isoWeek);
    setView({ status: "ready", list: withChanges(list, waiting) });
  }

  async function countWaiting() {
    const count = await queue.pending();
    const ops = count ? await queue.forWeek(isoWeek) : [];
    setPending(count);
    setWaitingIds(
      new Set(ops.map((op) => (op.kind === "add" ? op.tempId : op.id))),
    );
    return count;
  }

  /** Sends what is queued. Quiet when there is nothing to send. */
  async function sync() {
    const waiting = await countWaiting();
    if (waiting === 0)
      return setConnection(navigator.onLine ? "idle" : "offline");
    if (!navigator.onLine) {
      stale.current = true;
      return setConnection("offline");
    }
    setConnection("syncing");
    let added = 0;
    let done: Awaited<ReturnType<SyncQueue["flush"]>>;
    // A change made during the sending goes in the next one.
    do {
      done = await queue.flush();
      if (done.ok) added += done.added;
    } while ((await countWaiting()) > 0 && done.ok);
    if (!done.ok) {
      stale.current = true;
      return setConnection(navigator.onLine ? "error" : "offline");
    }
    setConnection("idle");
    setSaves((n) => n + 1);
    if (stale.current || added > 0) {
      stale.current = false;
      await refresh();
    }
  }
  const syncNow = useRef(sync);
  syncNow.current = sync;

  // Changes left from an earlier visit go out when the page opens and whenever the network returns.
  useEffect(() => {
    const go = () => void syncNow.current();
    // They were not in the list just loaded: reload it once they are sent.
    void queue.pending().then((n) => {
      if (n > 0) stale.current = true;
      go();
    });
    addEventListener("online", go);
    addEventListener("offline", go);
    return () => {
      removeEventListener("online", go);
      removeEventListener("offline", go);
    };
  }, [queue]);

  /** Shows the changes now, then sends them. False when the device couldn't keep them. */
  async function apply(ops: QueueOp[]) {
    try {
      for (const op of ops) await queue.enqueue(op);
      setProblem(null);
      setItems((items) => withPendingItems(items, ops));
      void sync();
      return true;
    } catch {
      setProblem(SAVE_ERROR);
      return false;
    }
  }
  // An item just added gets its number from the server: a window opened before still has the old one.
  const latest = useRef<ShoppingItem[]>([]);
  latest.current = (view.status === "ready" && view.list?.items) || [];
  const idOf = ({ id, clientId }: ShoppingItem) =>
    latest.current.find((item) => clientId && item.clientId === clientId)?.id ??
    id;

  // Each change is newer than the one before, even in the same millisecond.
  const lastChangeAt = useRef(0);
  const timestamp = () => {
    lastChangeAt.current = Math.max(Date.now(), lastChangeAt.current + 1);
    return new Date(lastChangeAt.current).toISOString();
  };

  return {
    view,
    previous,
    problem,
    saving,
    pending,
    waitingIds,
    refresh,
    saves,
    connection,
    sync,
    reload: () => setAttempt((n) => n + 1),
    change: (changes: Change[]) =>
      apply(
        changes.map(({ item, patch }) => ({
          kind: "patch",
          isoWeek,
          id: idOf(item),
          patch,
          updatedAt: timestamp(),
        })),
      ),
    /** Gives the item's client id, or null when the device couldn't keep it. */
    add: async (input: ShoppingItemInput) => {
      const tempId = -(crypto.getRandomValues(new Uint32Array(1))[0]! + 1);
      const clientId = crypto.randomUUID();
      const kept = await apply([
        {
          kind: "add",
          isoWeek,
          tempId,
          input: { ...input, clientId },
          updatedAt: timestamp(),
        },
      ]);
      return kept ? clientId : null;
    },
    /** Changes what the stock does to the list. It needs the network: false when it failed. */
    put: async (
      ...[path, body]: ["stock", StockRule] | ["shop", ShopInput]
    ) => {
      const url = `${listUrl(isoWeek)}/${path}`;
      const res = await send("PUT", url, body).catch(() => null);
      if (res?.status === 409) await refresh(); // changed on another device
      if (!res?.ok) return false;
      const list = (await res.json()) as ShoppingList;
      const waiting = await queue.forWeek(isoWeek);
      setView({ status: "ready", list: withChanges(list, waiting) });
      setSaves((n) => n + 1);
      return true;
    },
    /** Builds the list from the plan, or brings it up to date. Gives it, or null when it failed. */
    generate: async (mode: "create" | "regenerate") => {
      setSaving(true);
      setProblem(null);
      try {
        const res = await send("POST", `${listUrl(isoWeek)}/generate`, {
          mode,
        });
        if (!res.ok) throw new Error();
        const list = (await res.json()) as ShoppingList;
        setView({ status: "ready", list });
        return list;
      } catch {
        setProblem(SAVE_ERROR);
        return null;
      } finally {
        setSaving(false);
      }
    },
  };
}

const withChanges = (list: ShoppingList, ops: QueueOp[]): ShoppingList => ({
  ...list,
  items: withPendingItems(list.items, ops),
});

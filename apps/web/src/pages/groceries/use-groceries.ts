import {
  isoWeekOf,
  type ItemPatch,
  type ShoppingItem,
  type ShoppingItemInput,
  type ShoppingList,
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

  /** Sends what is queued. Quiet when there is nothing to send. */
  async function sync() {
    const waiting = await queue.pending();
    setPending(waiting);
    if (waiting === 0)
      return setConnection(navigator.onLine ? "idle" : "offline");
    if (!navigator.onLine) {
      stale.current = true;
      return setConnection("offline");
    }
    setConnection("syncing");
    const done = await queue.flush();
    setPending(await queue.pending());
    if (!done.ok) {
      stale.current = true;
      return setConnection(navigator.onLine ? "error" : "offline");
    }
    setConnection("idle");
    setSaves((n) => n + 1);
    if (stale.current || done.added > 0) {
      stale.current = false;
      const res = await fetch(listUrl(isoWeek)).catch(() => null);
      if (!res?.ok) return;
      const { items } = (await res.json()) as ShoppingList;
      const added = await queue.forWeek(isoWeek);
      setItems(() => withPendingItems(items, added));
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
      await sync();
      return true;
    } catch {
      setProblem(SAVE_ERROR);
      return false;
    }
  }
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
    saves,
    connection,
    sync,
    reload: () => setAttempt((n) => n + 1),
    change: (items: ShoppingItem[], patch: ItemPatch) =>
      apply(
        items.map(({ id }) => ({
          kind: "patch",
          isoWeek,
          id,
          patch,
          updatedAt: timestamp(),
        })),
      ),
    add: (input: ShoppingItemInput) =>
      apply([
        {
          kind: "add",
          isoWeek,
          tempId: -(crypto.getRandomValues(new Uint32Array(1))[0]! + 1),
          input: { ...input, clientId: crypto.randomUUID() },
          updatedAt: timestamp(),
        },
      ]),
    /** Builds the list from the plan, or brings it up to date. */
    generate: async (mode: "create" | "regenerate") => {
      setSaving(true);
      setProblem(null);
      try {
        const res = await send("POST", `${listUrl(isoWeek)}/generate`, {
          mode,
        });
        if (!res.ok) throw new Error();
        setView({ status: "ready", list: (await res.json()) as ShoppingList });
        return true;
      } catch {
        setProblem(SAVE_ERROR);
        return false;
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

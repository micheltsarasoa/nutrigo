import type { Category, ShoppingItem } from "@nutrigo/shared";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { parseMoney } from "../../design-system/atoms/MoneyField/parse-money.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import dialog from "../shared/Dialog.module.css";
import hero from "../shared/hero.module.css";
import { plural } from "../shared/plural.ts";
import basket from "./Hero.module.css";
import { packText } from "./list-text.ts";
import table from "./List.module.css";
import { keyOf, sortItems, type Totals } from "./list.ts";
import { gapOf } from "./spending.ts";
import styles from "./StoreMode.module.css";
import { useAmounts } from "./use-amounts.ts";
import type { GroceryActions } from "./use-grocery-actions.ts";
import type { Connection } from "./use-groceries.ts";

type Props = {
  weekName: string;
  items: ShoppingItem[];
  totals: Totals;
  actions: GroceryActions;
  connection: Connection;
  /** Changes that wait on the device. */
  pending: number;
  waitingIds: ReadonlySet<number>;
  /** Puts away what is in the basket. Null for a past week. */
  onFinish: (() => void) | null;
  onClose: () => void;
};

/** The list in full screen, for the shop: large rows by aisle, and the price after each tick. */
export function StoreMode({
  weekName,
  items,
  totals,
  actions,
  connection,
  pending,
  waitingIds,
  onFinish,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const [startedAt] = useState(Date.now);
  const [hidesBasket, setHidesBasket] = useState(false);
  /** The item whose price is asked. */
  const [askedKey, setAskedKey] = useState<string | null>(null);
  const [lastTicked, setLastTicked] = useState<ShoppingItem | null>(null);

  useEffect(() => {
    dialogRef.current!.showModal();
  }, []);
  // When it opens, and after each price.
  useEffect(() => {
    if (!askedKey) focusNext(main.current!);
  }, [askedKey]);

  const toBuy = items.filter((item) => !item.atHome);
  const next = totals.aisles.find(({ bought, count }) => bought < count);

  function tick(item: ShoppingItem) {
    const isBuying = !item.purchasedAt;
    setLastTicked(isBuying ? item : null);
    setAskedKey(isBuying && item.actualCostCents === null ? keyOf(item) : null);
    void actions.tick(item);
  }
  function answer(item: ShoppingItem, cents: number | null) {
    if (cents !== null) void actions.pay(item, cents);
    setAskedKey(null);
  }
  function goTo(category: Category) {
    const aisle = document.getElementById(`aisle-${category}`)!;
    aisle.scrollIntoView({ block: "start" });
    focusNext(aisle);
  }

  return (
    <dialog
      ref={dialogRef}
      className={`${ui.page} ${styles.store}`}
      aria-labelledby="store-title"
      onCancel={(event) => {
        event.preventDefault();
        if (askedKey) setAskedKey(null);
        else onClose();
      }}
    >
      <div className={styles.st}>
        <Side
          weekName={weekName}
          totals={totals}
          net={
            connection === "syncing"
              ? "Syncing…"
              : pending
                ? `${plural(pending, "change")} on this device`
                : "Synced"
          }
          onAisle={goTo}
          onFinish={next && totals.bought ? onFinish : null}
          onClose={onClose}
        />
        <div ref={main} className={styles.stMain} onKeyDown={move}>
          {!next && !askedKey ? (
            <Finish
              weekName={weekName}
              totals={totals}
              minutes={Math.max(
                1,
                Math.round((Date.now() - startedAt) / 60_000),
              )}
              onUndo={
                lastTicked &&
                (() => {
                  const item = toBuy.find(
                    (i) => keyOf(i) === keyOf(lastTicked),
                  );
                  if (item) tick(item);
                })
              }
              isPast={!onFinish}
              onClose={onFinish ?? onClose}
            />
          ) : (
            <>
              <div className={styles.stHead}>
                <div>
                  <p className={`${hero.eyebrow} ${styles.eyebrow}`}>
                    {next ? "Next aisle" : "Last price"}
                  </p>
                  <h3>
                    {next ? next.aisle : "Everything is in the basket"}{" "}
                    {next && <small>{next.count - next.bought} left</small>}
                  </h3>
                </div>
                <label className={table.swtog}>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={hidesBasket}
                    onChange={(event) => setHidesBasket(event.target.checked)}
                  />
                  <span>Hide the basket</span>
                </label>
              </div>
              {totals.aisles.map(({ key, aisle, colour, count, bought }) => {
                const inside = sortItems(
                  toBuy.filter((item) => item.category === key),
                  "aisle",
                );
                const shown = inside.filter(
                  (item) =>
                    !hidesBasket ||
                    !item.purchasedAt ||
                    keyOf(item) === askedKey,
                );
                return (
                  <section
                    key={key}
                    id={`aisle-${key}`}
                    className={`${styles.ssec} ${colour}`}
                  >
                    <h4>
                      <span className={table.ghChip}>
                        <Icon name={`food-${key}`} />
                      </span>
                      {aisle}
                      <small>
                        {bought} of {count}
                      </small>
                    </h4>
                    {shown.map((item) => (
                      <StoreRow
                        key={keyOf(item)}
                        item={item}
                        isWaiting={waitingIds.has(item.id)}
                        isAsked={keyOf(item) === askedKey}
                        onTick={() => tick(item)}
                        onAnswer={(cents) => answer(item, cents)}
                      />
                    ))}
                    {!shown.length && (
                      <p className={styles.ssecDone}>
                        <Icon name="check" />
                        All {count} in the basket
                      </p>
                    )}
                  </section>
                );
              })}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** The first row left to buy. */
function focusNext(inside: HTMLElement) {
  const rows = [
    ...inside.querySelectorAll<HTMLElement>("button[role=checkbox]"),
  ];
  const next =
    rows.find((row) => row.getAttribute("aria-checked") === "false") ?? rows[0];
  next?.focus();
}

/** ↑ and ↓ move between the rows. Space ticks: the rows are buttons. */
function move(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  const row = event.target as HTMLElement;
  if (!step || row.role !== "checkbox") return;
  event.preventDefault();
  const rows = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      "button[role=checkbox]",
    ),
  ];
  rows[rows.indexOf(row) + step]?.focus();
}

const RING = 2 * Math.PI * 58;

type SideProps = {
  weekName: string;
  totals: Totals;
  /** The state of the connection, in words. */
  net: string;
  onAisle: (category: Category) => void;
  /** Null when there is nothing to put away yet, or on the last screen. */
  onFinish: (() => void) | null;
  onClose: () => void;
};

/** The green side: the ring, the money and the aisles. */
function Side({
  weekName,
  totals,
  net,
  onAisle,
  onFinish,
  onClose,
}: SideProps) {
  const { money, signedPercent } = useAmounts();
  const { bought, toBuy, paid, left, estimate, priced, aisles } = totals;
  const done = bought / (toBuy || 1);
  const whole = Math.max(estimate, paid + left, 1);
  const width = (cents: number) => `${(cents / whole) * 100}%`;
  const gap = priced ? gapOf(totals) : 0;
  return (
    <aside className={styles.stSide} data-surface="hero">
      <div className={styles.stTop}>
        <span className={styles.stBadge}>
          <Icon name="store" />
          Store mode
        </span>
        <button
          type="button"
          className={`${ui.iconBtn} ${styles.stX}`}
          aria-label="Leave store mode"
          title="Leave (Esc)"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <h2 className={styles.stTitle} id="store-title">
        {weekName} shop
      </h2>
      <div
        className={styles.stRing}
        role="progressbar"
        aria-label="Shopping progress"
        aria-valuenow={bought}
        aria-valuemin={0}
        aria-valuemax={toBuy}
      >
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <circle className={basket.oTrk} cx="70" cy="70" r="58" />
          <circle
            className={styles.stArc}
            cx="70"
            cy="70"
            r="58"
            strokeDasharray={`${done * RING} ${RING}`}
          />
        </svg>
        <div>
          <b>
            {bought}
            <small>/{toBuy}</small>
          </b>
          <span>{Math.round(done * 100)}% done</span>
        </div>
      </div>
      <div className={styles.stMoney}>
        <div className={styles.stmTop}>
          <span>Paid</span>
          <b>{money(paid)}</b>
        </div>
        <div className={`${basket.bkBar} ${styles.bkBar}`} aria-hidden="true">
          <i className={basket.paid} style={{ width: width(paid) }} />
          <i className={basket.left} style={{ width: width(left) }} />
          <span className={basket.bkMark} style={{ left: width(estimate) }} />
        </div>
        <p>
          ~{money(left)} still to buy · estimate ~{money(estimate)}
          {priced > 0 && (
            <>
              {" · running "}
              <b className={gap > 0 ? styles.over : styles.under}>
                {signedPercent(gap)}
              </b>
            </>
          )}
        </p>
      </div>
      {onFinish && (
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary} ${styles.stFinish}`}
          title="Add purchased ingredients to Fridge"
          onClick={onFinish}
        >
          Finish &amp; add to Fridge ({bought})
        </button>
      )}
      <nav className={styles.stAisles} aria-label="Aisles">
        {aisles.map(({ key, aisle, colour, count, bought }) => (
          <button
            key={key}
            type="button"
            className={`${styles.sta} ${colour} ${bought === count ? styles.isDone : ""}`}
            onClick={() => onAisle(key)}
          >
            <span className={styles.staIc}>
              <Icon name={bought === count ? "check" : `food-${key}`} />
            </span>
            <span className={styles.staN}>{aisle}</span>
            <span className={styles.staC}>
              {bought}/{count}
            </span>
            <i style={{ width: `${(bought / count) * 100}%` }} />
          </button>
        ))}
      </nav>
      <div className={styles.stFoot}>
        <span className={styles.stNet} role="status">
          <Icon name="cloud" />
          {net}
        </span>
      </div>
    </aside>
  );
}

type RowProps = {
  item: ShoppingItem;
  isWaiting: boolean;
  isAsked: boolean;
  onTick: () => void;
  /** In cents; null skips the question. */
  onAnswer: (cents: number | null) => void;
};

function StoreRow({ item, isWaiting, isAsked, onTick, onAnswer }: RowProps) {
  const text = useAmounts();
  const { money, quantity } = text;
  const { label, category, estCostCents, actualCostCents: paid } = item;
  const details = [
    item.quantity !== null && quantity(item.quantity, item.unit),
    packText(item, text) ?? item.note,
  ];
  return (
    <>
      <button
        type="button"
        role="checkbox"
        aria-checked={item.purchasedAt !== null}
        className={`${styles.srow} ${item.purchasedAt ? styles.isBought : ""}`}
        onClick={onTick}
      >
        <span className={styles.srowBox} aria-hidden="true">
          <Icon name="check" />
        </span>
        <FoodThumb category={category} />
        <span className={styles.srowT}>
          <b>{label}</b>
          <small>{details.filter(Boolean).join(" · ")}</small>
        </span>
        {isWaiting ? (
          <span className={styles.syncdot} title="Waiting to sync">
            <Icon name="cloud" />
          </span>
        ) : (
          <span />
        )}
        <span className={styles.srowP}>
          <b>
            {paid !== null
              ? money(paid)
              : estCostCents === null
                ? "–"
                : `~${money(estCostCents)}`}
          </b>
          <small>
            {paid !== null
              ? "paid"
              : estCostCents === null
                ? "no price"
                : "estimate"}
          </small>
        </span>
      </button>
      {isAsked && <PriceQuestion item={item} onAnswer={onAnswer} />}
    </>
  );
}

function PriceQuestion({
  item: { label, estCostCents: estimate },
  onAnswer,
}: Pick<RowProps, "item" | "onAnswer">) {
  const { amount, money } = useAmounts();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  return (
    <form
      className={styles.spad}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const cents = parseMoney(text);
        if (cents === null || Number.isNaN(cents))
          setProblem("Enter an amount like 3,50, or skip.");
        else onAnswer(cents);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault(); // it would leave store mode
        onAnswer(null);
      }}
    >
      <label htmlFor="store-price">
        What did you pay for <b>{label}</b>?
      </label>
      <div className={styles.spadRow}>
        <div className={`${table.money} ${styles.moneyLg}`}>
          <input
            id="store-price"
            className={`${table.moneyIn} ${styles.moneyIn}`}
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder={amount(estimate ?? 0)}
            value={text}
            aria-invalid={problem ? true : undefined}
            aria-describedby="store-price-error"
            onChange={(event) => setText(event.target.value)}
          />
          <span>€</span>
        </div>
        {estimate !== null && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnSoft} ${styles.btn}`}
            onClick={() => onAnswer(estimate)}
          >
            Same as estimate · {money(estimate)}
          </button>
        )}
        <button
          type="submit"
          className={`${ui.btn} ${ui.btnPrimary} ${styles.btn}`}
        >
          <Icon name="check" />
          Save
        </button>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost} ${styles.btn}`}
          onClick={() => onAnswer(null)}
        >
          Skip <kbd className={ui.kbd}>Esc</kbd>
        </button>
      </div>
      <p
        className={`${dialog.err} ${styles.err}`}
        id="store-price-error"
        aria-live="polite"
      >
        {problem}
      </p>
    </form>
  );
}

type FinishProps = {
  weekName: string;
  totals: Totals;
  minutes: number;
  /** Null when the last action wasn't a tick. */
  onUndo: (() => void) | null;
  isPast: boolean;
  onClose: () => void;
};

/** The end of the shopping. */
function Finish({
  weekName,
  totals,
  minutes,
  onUndo,
  isPast,
  onClose,
}: FinishProps) {
  const { money, signedPercent } = useAmounts();
  const { toBuy, unpriced, paid, estimate, priced, atHome } = totals;
  const gap = priced ? gapOf(totals) : 0;
  return (
    <div className={styles.fin}>
      <Basket />
      <p className={`${hero.eyebrow} ${styles.eyebrow}`}>
        Store mode · {weekName}
      </p>
      <h3>Basket complete</h3>
      <p className={styles.finP}>
        All {plural(toBuy, "item")} in {minutes} min
        {unpriced > 0 && ` · ${unpriced} without a price`}.
      </p>
      <dl className={styles.finK}>
        <div>
          <dt>Paid</dt>
          <dd>{money(paid)}</dd>
        </div>
        <div>
          <dt>Estimate</dt>
          <dd>~{money(estimate)}</dd>
        </div>
        <div>
          <dt>Priced items vs estimate</dt>
          <dd className={gap > 0 ? styles.over : styles.under}>
            {priced ? signedPercent(gap) : "—"}
          </dd>
        </div>
        <div>
          <dt>At home</dt>
          <dd>{atHome}</dd>
        </div>
      </dl>
      <div className={styles.finActs}>
        {onUndo && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            onClick={onUndo}
          >
            <Icon name="undo" />
            Undo the last tick
          </button>
        )}
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary}`}
          autoFocus
          onClick={onClose}
        >
          <Icon name="check" />
          {isPast ? "Back to the list" : "Finish & add to Fridge"}
        </button>
      </div>
    </div>
  );
}

const Basket = () => (
  <div className={styles.finArt} aria-hidden="true">
    <svg viewBox="0 0 200 160">
      <ellipse className={styles.faSh} cx="100" cy="138" rx="70" ry="10" />
      <g className={styles.faItems}>
        <circle className={styles.fa1} cx="74" cy="58" r="16" />
        <rect
          className={styles.fa2}
          x="92"
          y="30"
          width="22"
          height="40"
          rx="6"
        />
        <circle className={styles.fa3} cx="128" cy="56" r="14" />
        <path className={styles.fa4} d="M60 70c8-22 30-26 40-6" />
      </g>
      <path
        className={styles.faB}
        d="M40 70h120l-11 56a10 10 0 0 1-10 8H61a10 10 0 0 1-10-8z"
      />
      <path
        className={styles.faH}
        d="M70 70 84 40M130 70l-14-30M80 92v22M100 92v22M120 92v22"
      />
    </svg>
  </div>
);

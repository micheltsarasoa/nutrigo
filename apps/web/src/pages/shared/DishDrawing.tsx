import type { Dish, MealType } from "@nutrigo/shared";
import type { ReactNode } from "react";

const line = (stroke: string, strokeWidth = 2) =>
  ({
    fill: "none",
    stroke,
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  }) as const;

/** `at`: "x y radius" of each dot. */
const Dots = ({ at, fill }: { at: string; fill: string }) =>
  at.split(", ").map((dot) => {
    const [x, y, r] = dot.split(" ");
    return <circle key={dot} cx={x} cy={y} r={r} fill={fill} />;
  });

const Shadow = () => (
  <ellipse cx="32" cy="35.5" rx="27" ry="25" fill="var(--art-shadow)" />
);

const Plate = () => (
  <>
    <Shadow />
    <circle cx="32" cy="32" r="27" fill="var(--art-plate)" />
    <circle cx="32" cy="32" r="21" {...line("var(--art-rim)", 1.4)} />
  </>
);

const Bowl = ({ fill }: { fill: string }) => (
  <>
    <Shadow />
    <circle cx="32" cy="32" r="27" fill="var(--art-bowl)" />
    <circle cx="32" cy="32" r="26.2" {...line("var(--art-bowl-rim)", 1.6)} />
    <circle cx="32" cy="32" r="21.5" fill={fill} />
  </>
);

const Gloss = () => (
  <path d="M13.5 24a20 20 0 0 1 9-10" {...line("var(--art-gloss)", 2.6)} />
);

/** One shape per kind of dish, coloured with its three main foods. */
const DRAWINGS = {
  bowl: (a, b, c) => (
    <>
      <Bowl fill={a} />
      <Dots
        at="25 26 3, 36 23.5 2.6, 41 32 3, 30 38 2.8, 21.5 34 2.4, 36 40 2.2, 31 30 2.2"
        fill={b}
      />
      <path d="M23 30c3-3 6 2 9-1s6 2 9-1" {...line(c, 2.2)} />
      <Gloss />
    </>
  ),
  soup: (a, b, c) => (
    <>
      <Bowl fill={a} />
      <path
        d="M32 25.5a6.5 6.5 0 1 1-6.5 6.5 4.2 4.2 0 1 1 4.2 4.2"
        {...line(b, 2.6)}
      />
      <Dots
        at="41 24 1.6, 22 39 1.6, 43 38 1.4, 23.5 24.5 1.3, 37 43 1.2"
        fill={c}
      />
      <Gloss />
    </>
  ),
  salad: (a, b, c) => (
    <>
      <Bowl fill={c} />
      <path
        d="M19 33c4-3 9-1 11 4M33 20c2 5 7 6 11 4M37 44c-1-4 2-8 7-8M21 25c3 0 6 2 6 6"
        {...line("var(--f-herb)", 2)}
      />
      <Dots at="24 27 4.2, 39 39 4" fill={a} />
      <circle cx="38.5" cy="25" r="5.4" fill="var(--f-white)" />
      <circle cx="38.5" cy="25" r="2.6" fill={b} />
      <circle cx="26" cy="40" r="4.6" fill="var(--f-white)" />
      <circle cx="26" cy="40" r="2.2" fill={b} />
      <Gloss />
    </>
  ),
  buddha: (a, b, c) => (
    <>
      <Bowl fill="var(--art-bowl)" />
      <path d="M32 32V10.5a21.5 21.5 0 0 1 18.6 32.3z" fill={a} />
      <path d="M32 32l18.6 10.8a21.5 21.5 0 0 1-37.2 0z" fill={b} />
      <path d="M32 32 13.4 42.8A21.5 21.5 0 0 1 32 10.5z" fill={c} />
      <rect
        x="27"
        y="38"
        width="5.5"
        height="5.5"
        rx="1.2"
        fill="var(--f-crust)"
      />
      <rect
        x="34"
        y="40"
        width="5.5"
        height="5.5"
        rx="1.2"
        fill="var(--f-crust)"
      />
      <Dots at="40 22 1.2, 44 28 1.2, 38 28 1.1" fill="var(--f-white)" />
      <Dots at="21 26 2.6, 24 32 2.2" fill="var(--f-tomato)" />
      <Gloss />
    </>
  ),
  plate: (a, b, c) => (
    <>
      <Plate />
      <path d="M13.5 30c0-7 8-11 15-9 6 2 7 9 3 13-5 5-18 4-18-4z" fill={a} />
      <path
        d="M18.5 25.5l6 8M23.5 23.5l6 8"
        {...line("var(--art-shadow)", 1.8)}
      />
      <Dots at="40 21.5 5.8, 45.5 28.5 5.2, 38.5 28.5 5, 44 21 3.6" fill={b} />
      <path d="M29 42.5l12 4M31 39.5l12 5.5M30 46l9 1.6" {...line(c, 2.8)} />
    </>
  ),
  pie: (a, b, c) => (
    <>
      <Plate />
      <path d="M16 42 46 15.5a27 27 0 0 1 5.5 27.5z" fill={c} />
      <path d="M22.5 39.5 44.5 21a20 20 0 0 1 3.5 18.5z" fill={a} />
      <path
        d="M32 33.5c2-2 4-2 6 0M37 37.5c2-2 4-2 6 0M38 28c2-2 4-2 6 0"
        {...line(b, 2)}
      />
    </>
  ),
  galette: (a, b, c) => (
    <>
      <Plate />
      <rect x="13.5" y="13.5" width="37" height="37" rx="5" fill={a} />
      <rect x="21" y="21" width="22" height="22" rx="3" fill={c} />
      <circle cx="32" cy="32" r="7.4" fill="var(--f-white)" />
      <circle cx="32" cy="32" r="3.6" fill={b} />
      <path
        d="M14 14l8 8M50 14l-8 8M14 50l8-8M50 50l-8-8"
        {...line("var(--f-crust)", 1.5)}
      />
    </>
  ),
  pasta: (a, b, c) => (
    <>
      <Bowl fill={a} />
      <path
        d="M17.5 30c3-4 6 4 9 0s6 4 9 0 6 4 9 0M19 37c3-4 6 4 9 0s6 4 9 0 5 4 7 0M22 23.5c3-4 6 4 9 0s6 4 9 0"
        {...line("var(--f-crust)", 2.4)}
      />
      <Dots at="30 31 5, 39 36 4.2, 25 25 3" fill={b} />
      <Dots at="25 39 2.6, 41 27 2.6, 34 42 2" fill={c} />
      <Gloss />
    </>
  ),
  stew: (a, b, c) => (
    <>
      <Bowl fill={a} />
      <rect x="21" y="24" width="8" height="7" rx="2.5" fill="var(--f-meat)" />
      <rect x="34" y="34" width="8" height="7" rx="2.5" fill="var(--f-meat)" />
      <Dots at="37 25.5 3.6, 26 38 3.4, 43 30 2.6" fill={b} />
      <Dots at="31 29 1.4, 40 42 1.4, 23 31 1.3, 33 39 1.2" fill={c} />
      <circle cx="39" cy="37" r="2.2" fill="var(--art-gloss)" />
      <Gloss />
    </>
  ),
  gratin: (a, b, c) => (
    <>
      <rect
        x="7"
        y="15"
        width="50"
        height="38"
        rx="11"
        fill="var(--art-shadow)"
      />
      <rect
        x="7"
        y="12"
        width="50"
        height="38"
        rx="11"
        fill="var(--art-bowl)"
      />
      <rect
        x="7"
        y="12"
        width="50"
        height="38"
        rx="11"
        {...line("var(--art-bowl-rim)", 1.6)}
      />
      <rect x="12.5" y="17" width="39" height="28" rx="7" fill={a} />
      <Dots at="21 24 4, 33 29 5, 44 23 3.4, 27 37 3.6, 42 37 4" fill={b} />
      <Dots at="28 22 1.2, 37 40 1.2, 46 31 1.1, 18 34 1.1" fill={c} />
    </>
  ),
  toast: (a, b, c) => (
    <>
      <Plate />
      <g transform="rotate(-10 32 31)">
        <rect
          x="14.5"
          y="15"
          width="35"
          height="32"
          rx="10"
          fill="var(--f-bread)"
        />
        <rect
          x="18"
          y="18.5"
          width="28"
          height="25"
          rx="8"
          fill="var(--f-crust)"
        />
      </g>
      <ellipse
        cx="25.5"
        cy="27"
        rx="7"
        ry="3.4"
        transform="rotate(-32 25.5 27)"
        fill={a}
      />
      <ellipse
        cx="27"
        cy="35"
        rx="6.4"
        ry="3.2"
        transform="rotate(-32 27 35)"
        fill={a}
      />
      <circle cx="38" cy="33" r="6.2" fill="var(--f-white)" />
      <circle cx="38" cy="33" r="2.9" fill={b} />
      <Dots at="23 41 1.1, 34 23 1.1, 43 26 1" fill={c} />
    </>
  ),
  omelette: (a, b, c) => (
    <>
      <Plate />
      <path d="M12.5 35c0-11 9-19 19.5-19s19.5 8 19.5 19z" fill={a} />
      <path d="M12.5 35h39" {...line("var(--f-crust)", 2)} />
      <path d="M22 28a4 4 0 0 1 8 0zM34 25a4 4 0 0 1 8 0z" fill={b} />
      <Dots at="28 22 1.3, 40 30 1.3, 19 31 1.2, 45 32 1.1" fill={c} />
      <path d="M20 41h24" {...line("var(--art-rim)", 2)} />
    </>
  ),
  pan: (a, b, c) => (
    <>
      <rect
        x="45"
        y="44.5"
        width="17"
        height="6"
        rx="3"
        transform="rotate(42 53 47.5)"
        fill="var(--art-pan)"
      />
      <ellipse cx="30" cy="33" rx="26" ry="25" fill="var(--art-shadow)" />
      <circle cx="30" cy="30" r="25" fill="var(--art-pan)" />
      <circle cx="30" cy="30" r="20.5" fill={a} />
      <path
        d="M22 24c3 2 1 6 5 7M38 36c-2 2 0 5-3 7"
        {...line("var(--f-crust)", 1.6)}
      />
      <circle cx="23.5" cy="25" r="6.4" fill="var(--f-white)" />
      <circle cx="23.5" cy="25" r="3" fill={b} />
      <circle cx="36" cy="35" r="6.4" fill="var(--f-white)" />
      <circle cx="36" cy="35" r="3" fill={b} />
      <Dots at="37 22 1.4, 20 37 1.4, 30 41 1.2, 41 27 1.2" fill={c} />
    </>
  ),
  snack: (a, b, c) => (
    <>
      <Plate />
      <circle cx="26" cy="33" r="11" fill={a} />
      <path d="M26 22.5c0-3 1-4.5 3.5-5.5" {...line("var(--f-meat)", 1.8)} />
      <ellipse
        cx="32"
        cy="19.5"
        rx="4.4"
        ry="2.2"
        transform="rotate(-25 32 19.5)"
        fill={c}
      />
      <path d="M20 29a7 7 0 0 1 4-4" {...line("var(--art-gloss)", 2.2)} />
      {[
        [42, 27, 25],
        [44.5, 37, -10],
        [37.5, 44, 40],
      ].map(([x, y, angle]) => (
        <ellipse
          key={x}
          cx={x}
          cy={y}
          rx="3.4"
          ry="5.4"
          transform={`rotate(${angle} ${x} ${y})`}
          fill={b}
        />
      ))}
    </>
  ),
  balls: (a, b, c) => (
    <>
      <Plate />
      <Dots at="24.5 28 7.2, 38.5 26 6.8, 31.5 40 7.2" fill={a} />
      <Dots
        at="22 26 1.1, 27 30 1, 36 24 1.1, 41 28 1, 29 39 1.1, 34 42 1"
        fill={b}
      />
      <path
        d="M21 25a4 4 0 0 1 3-2.5M35.5 23a4 4 0 0 1 3-2.4M28 37a4 4 0 0 1 3-2.5"
        {...line("var(--art-gloss)", 1.8)}
      />
      <Dots at="45 38 1.5, 18 38 1.4" fill={c} />
    </>
  ),
  jar: (a, b, c) => (
    <>
      <ellipse cx="32" cy="55" rx="15" ry="3.5" fill="var(--art-shadow)" />
      <rect
        x="18.5"
        y="13"
        width="27"
        height="42"
        rx="8"
        fill="var(--art-glass)"
      />
      <path d="M19.5 37.5h25V47a7 7 0 0 1-7 7h-11a7 7 0 0 1-7-7z" fill={b} />
      <rect x="19.5" y="26.5" width="25" height="11" fill={a} />
      <Dots at="25 23.5 3, 32 22.5 3.2, 39 24 2.8" fill={c} />
      <rect
        x="18.5"
        y="13"
        width="27"
        height="42"
        rx="8"
        {...line("var(--art-rim)", 1.5)}
      />
      <rect
        x="16.5"
        y="8.5"
        width="31"
        height="7"
        rx="3"
        fill="var(--f-crust)"
      />
      <path d="M23 30v18" {...line("var(--art-gloss)", 2.4)} />
    </>
  ),
  stack: (a, b, c) => (
    <>
      <Plate />
      <circle cx="27" cy="36" r="14" fill="var(--f-crust)" />
      <circle cx="27" cy="36" r="11.4" fill={a} />
      <circle cx="36.5" cy="28" r="14" fill="var(--f-crust)" />
      <circle cx="36.5" cy="28" r="11.4" fill={a} />
      <path d="M30 21.5c3 3 9 1 12 5s1 8-3 9" {...line(c, 2.6)} />
      <Dots
        at="33 26 2.6, 40.5 31 2.4, 36.5 21.5 2.2, 21 40.5 2.4, 28 44.5 2.1"
        fill={b}
      />
      <rect
        x="32"
        y="24.5"
        width="6"
        height="5"
        rx="1.4"
        fill="var(--f-cream)"
      />
    </>
  ),
} satisfies Record<Dish, (a: string, b: string, c: string) => ReactNode>;

/** Until a recipe has its own drawing. */
const OF_MEAL: Record<MealType, string> = {
  breakfast: "bowl white berry grain",
  lunch: "salad tomato yolk leaf",
  snack: "snack tomato bread leaf",
  dinner: "plate meat pumpkin leaf",
};

type Props = {
  /** The recipe's: a dish and three foods for its colours, --f-* in prototype.css. */
  drawing: string | null | undefined;
  meal: MealType;
};

export function DishDrawing({ drawing, meal }: Props) {
  const [dish, ...foods] = (drawing ?? OF_MEAL[meal]).split(" ");
  const [a, b, c] = foods.map((food) => `var(--f-${food})`);
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {DRAWINGS[dish as Dish](a!, b!, c!)}
    </svg>
  );
}

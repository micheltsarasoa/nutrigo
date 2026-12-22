import { useEffect, useRef, useState } from "react";

/** Counts from the figure shown to `value`, starting at 0. Reduced motion: no counting. */
export function useCount(value: number, duration = 900) {
  const still =
    typeof matchMedia === "undefined" || // tests
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (still) return;
    const from = last.current;
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const t = Math.min((now - start) / duration, 1);
      last.current = from + (value - from) * (1 - (1 - t) ** 4);
      setShown(last.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, duration, still]);
  return still ? value : shown;
}

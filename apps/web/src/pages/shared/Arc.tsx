type ArcProps = {
  className: string;
  /** The middle of the drawing. */
  centre?: number;
  radius: number;
  start: number;
  length: number;
  hatch?: string;
};

export function Arc({
  className,
  centre = 150,
  radius,
  start,
  length,
  hatch,
}: ArcProps) {
  if (length < 0.3) return null; // a round cap would still draw a dot
  return (
    <circle
      className={className}
      cx={centre}
      cy={centre}
      r={radius}
      pathLength={100}
      stroke={hatch && `url(#hatch-${hatch})`}
      style={{ strokeDasharray: `${length} 100`, strokeDashoffset: -start }}
    />
  );
}

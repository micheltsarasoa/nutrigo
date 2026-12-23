import type { ReactNode } from "react";
import hero from "./hero.module.css";

type Props = {
  label: ReactNode;
  unit?: string;
  note: string;
  children: ReactNode;
};

/** A figure of the large green card. */
export const Kpi = ({ label, unit, note, children }: Props) => (
  <div className={hero.kpi}>
    <dt>{label}</dt>
    <dd>
      <b>{children}</b>
      {unit && <span>{unit}</span>}
      <small>{note}</small>
    </dd>
  </div>
);

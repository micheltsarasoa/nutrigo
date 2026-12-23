import { createContext, type ReactNode } from "react";

export type Command = {
  id: string;
  /** The heading above it. Commands of one group follow each other. */
  group: string;
  mark: ReactNode;
  label: ReactNode;
  detail?: string;
  end?: ReactNode;
  /** The one to run right away: it gets a green edge. */
  quick?: boolean;
  run: () => void;
};

/** What the page adds to the palette for the text typed so far. */
export type PageCommands = (query: string) => Command[];

/** Provided by Shell. */
export const PaletteContext = createContext<{
  open: () => void;
  /** The text typed in the palette, for a page that asks the server. */
  query: string;
  setPageCommands: (commands: PageCommands | null) => void;
}>({ open: () => {}, query: "", setPageCommands: () => {} });

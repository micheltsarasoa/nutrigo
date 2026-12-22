import { createContext } from "react";

/** Opens the command palette. Provided by Shell, for a page's own search button. */
export const OpenPalette = createContext<() => void>(() => {});

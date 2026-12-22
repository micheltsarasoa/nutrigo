/** Lower case, without accents, to compare words: "Bœuf haché" → "boeuf hache". */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .trim();

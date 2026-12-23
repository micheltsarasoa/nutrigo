import { fold } from "../../shell/fold.ts";
import ui from "../../shell/ui.module.css";

/** `text` with the first match of `word` in green. */
export function Marked({ text, word }: { text: string; word: string }) {
  const folded = fold(text);
  const at = word ? folded.indexOf(fold(word)) : -1;
  // "œ" becomes two letters: the positions no longer match.
  if (at < 0 || folded.length !== text.length) return text;
  const end = at + fold(word).length;
  return (
    <>
      {text.slice(0, at)}
      <mark className={ui.found}>{text.slice(at, end)}</mark>
      {text.slice(end)}
    </>
  );
}

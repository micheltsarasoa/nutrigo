/** Text with **bold** parts. */
export const Rich = ({ text }: { text: string }) =>
  // Every second part was between ** and **.
  text.split("**").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

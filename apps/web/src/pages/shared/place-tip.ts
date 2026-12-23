/** Opens `node` under a part of a drawing, or above it when there is no room. CSS can't anchor to one. */
export function placeTip(node: HTMLElement, anchor: Element) {
  node.showPopover?.();
  const { offsetWidth: width, offsetHeight: height } = node;
  const part = anchor.getBoundingClientRect();
  const left = part.x + part.width / 2 - width / 2;
  const under = part.bottom + 10;
  const fits = under + height <= innerHeight - 8;
  node.style.left = `${Math.min(Math.max(left, 8), innerWidth - width - 8)}px`;
  node.style.top = `${fits ? under : Math.max(8, part.top - height - 10)}px`;
}

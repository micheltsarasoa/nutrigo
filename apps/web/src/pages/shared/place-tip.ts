/**
 * Opens `node` under a part of a drawing, or above it when there is no room; with `above`,
 * the other way round. CSS can't anchor to one.
 */
export function placeTip(node: HTMLElement, anchor: Element, above = false) {
  node.showPopover?.();
  const { offsetWidth: width, offsetHeight: height } = node;
  const part = anchor.getBoundingClientRect();
  const left = part.x + part.width / 2 - width / 2;
  const under = part.bottom + 10;
  const over = part.top - height - 10;
  const isUnder = above ? over < 8 : under + height <= innerHeight - 8;
  node.style.left = `${Math.min(Math.max(left, 8), innerWidth - width - 8)}px`;
  node.style.top = `${isUnder ? under : Math.max(8, over)}px`;
}

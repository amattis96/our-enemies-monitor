/** Path of a rectangle with continuous corners: the SVG counterpart of `corner-shape` in tokens.css. */
export function squirclePath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  const r = Math.min(radius, width / 2, height / 2);
  // Handle length that puts the curve's midpoint on the superellipse(1.38).
  const h = Math.round(r * 0.709 * 1000) / 1000;
  const c = Math.round((r - h) * 1000) / 1000;
  return [
    `M${x} ${y + r}`,
    `c0 ${-h} ${c} ${-r} ${r} ${-r}`,
    `h${width - 2 * r}`,
    `c${h} 0 ${r} ${c} ${r} ${r}`,
    `v${height - 2 * r}`,
    `c0 ${h} ${-c} ${r} ${-r} ${r}`,
    `h${2 * r - width}`,
    `c${-h} 0 ${-r} ${-c} ${-r} ${-r}`,
    "z",
  ].join("");
}

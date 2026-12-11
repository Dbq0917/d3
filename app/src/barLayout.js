// Fills the full width with exactly `count` bars and `count - 1` uniform
// inner gaps. Every boundary lands on an integer pixel, so there is no
// sub-pixel anti-aliasing ("hairy" edges) and no dead space on the right.
export function barLayout(count, width, gap = 1) {
  if (!Number.isInteger(count) || count <= 0) throw new Error("count must be a positive integer");
  if (!Number.isInteger(width) || width <= 0) throw new Error("width must be a positive integer");
  if (!Number.isInteger(gap) || gap < 0) throw new Error("gap must be a non-negative integer");

  const innerGaps = count - 1;
  const usable = width - innerGaps * gap;
  const barWidth = Math.floor(usable / count);
  let remainder = usable - barWidth * count;

  const bars = new Array(count);
  let cursor = 0;
  for (let i = 0; i < count; ++i) {
    const thisWidth = barWidth + (remainder > 0 ? 1 : 0);
    if (remainder > 0) --remainder;
    bars[i] = {index: i, x: cursor, width: thisWidth, x2: cursor + thisWidth};
    cursor += thisWidth + gap;
  }
  // The last bar carries no trailing gap; covered equals width exactly.
  return {bars, barWidth, width, gap, covered: bars[count - 1].x2};
}

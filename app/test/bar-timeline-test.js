import assert from "node:assert";
import {describe, it} from "vitest";
import {barLayout, createDataset, timelineTicks, tickPositions, createTimeScale, TICK_COUNT, DAY_COUNT, BAR_COUNT} from "../src/index.js";

describe("bar layout for a 360px-wide chart", () => {
  it("fills the full width with no dead space on either side", () => {
    const {bars, covered, width} = barLayout(BAR_COUNT, 360, 1);
    assert.strictEqual(width, 360);
    assert.strictEqual(bars[0].x, 0);
    assert.strictEqual(covered, 360);
    assert.strictEqual(bars[BAR_COUNT - 1].x2, 360);
  });

  it("uses one identical gap between every pair of bars", () => {
    const {bars} = barLayout(BAR_COUNT, 360, 1);
    const gaps = bars.slice(1).map((bar, i) => bar.x - bars[i].x2);
    assert.ok(gaps.every((gap) => gap === 1), `non-uniform gaps: ${[...new Set(gaps)].join(",")}`);
  });

  it("snaps every edge to an integer pixel so edges stay crisp", () => {
    const {bars} = barLayout(BAR_COUNT, 360, 1);
    for (const bar of bars) {
      assert.ok(Number.isInteger(bar.x) && Number.isInteger(bar.x2) && Number.isInteger(bar.width));
    }
  });

  it("generalises to other counts and widths without remainder drift", () => {
    for (const [count, width] of [[12, 360], [60, 360], [31, 359], [7, 100]]) {
      const layout = barLayout(count, width, 1);
      assert.strictEqual(layout.covered, width);
      assert.strictEqual(layout.bars[0].x, 0);
      const gaps = layout.bars.slice(1).map((bar, i) => bar.x - layout.bars[i].x2);
      assert.ok(gaps.every((gap) => gap === 1));
    }
  });
});

describe("45-day timeline with twelve ticks", () => {
  const dataset = createDataset();

  it("emits exactly twelve ticks over forty-five days", () => {
    const ticks = timelineTicks(dataset.days, TICK_COUNT);
    assert.strictEqual(ticks.length, 12);
    assert.strictEqual(dataset.days.length, DAY_COUNT);
  });

  it("spans the full range and keeps endpoints on the boundaries", () => {
    const ticks = timelineTicks(dataset.days, TICK_COUNT);
    assert.strictEqual(ticks[0].date.getTime(), dataset.days[0].date.getTime());
    assert.strictEqual(ticks[11].date.getTime(), dataset.days[DAY_COUNT - 1].date.getTime());
  });

  it("aligns both lines and every tick through the shared time scale", () => {
    const positions = tickPositions(dataset.days, TICK_COUNT, 360);
    const scale = createTimeScale(dataset.days, 360);
    for (const tick of positions) {
      assert.ok(Number.isInteger(tick.x));
      assert.strictEqual(tick.x, Math.round(scale(tick.date)));
    }
    const lineX = dataset.days.map((day) => Math.round(scale(day.date)));
    assert.strictEqual(lineX.length, DAY_COUNT);
    assert.strictEqual(lineX[0], 0);
    assert.strictEqual(lineX[DAY_COUNT - 1], 360);
  });
});

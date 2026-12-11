import assert from "node:assert";
import {describe, it} from "vitest";
import {createDashboard} from "../src/index.js";

const BUDGET_BYTES = 40 * 1024 * 1024;

function forceGc() {
  if (global.gc) global.gc();
}

describe("resident memory", () => {
  it("keeps the fully built dashboard heap under 40 MiB", () => {
    forceGc();
    const baseline = process.memoryUsage().heapUsed;
    const dashboard = createDashboard();
    // Touch every structure so nothing is optimised away.
    const live = [
      dashboard.dataset.nodes.length,
      dashboard.dataset.links.length,
      dashboard.dataset.bars.length,
      dashboard.dataset.days.length,
      dashboard.layout.x.length,
      dashboard.layout.y.length
    ];
    forceGc();
    const delta = process.memoryUsage().heapUsed - baseline;
    console.log(`dashboard heap delta: ${(delta / 1024 / 1024).toFixed(2)} MiB (live refs: ${live.join(",")})`);
    assert.ok(delta < BUDGET_BYTES, `heap delta ${delta} bytes exceeds ${BUDGET_BYTES}`);
  });
});

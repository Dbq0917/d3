import assert from "node:assert";
import {beforeAll, describe, it} from "vitest";
import {
  createDataset,
  layoutGraph,
  medianNearestSpacing,
  NODE_COUNT,
  LINK_COUNT,
  VIEW_WIDTH,
  VIEW_HEIGHT
} from "../src/index.js";

const TARGET_MS = 900;
const HARD_LIMIT_MS = 1100;

describe("graph layout on the 360x640 phone viewport", () => {
  const dataset = createDataset();
  let layout;
  let elapsed;

  beforeAll(() => {
    assert.strictEqual(dataset.nodes.length, NODE_COUNT);
    assert.strictEqual(dataset.links.length, LINK_COUNT);
    const start = performance.now();
    layout = layoutGraph(dataset.nodes, dataset.links);
    elapsed = performance.now() - start;
  });

  it("finishes first-screen placement inside the 900ms target (hard limit 1100ms)", () => {
    console.log(`first-screen placement: ${elapsed.toFixed(1)} ms`);
    assert.ok(elapsed <= HARD_LIMIT_MS, `layout took ${elapsed} ms, hard limit ${HARD_LIMIT_MS}`);
    assert.ok(elapsed <= TARGET_MS, `layout took ${elapsed} ms, target ${TARGET_MS}`);
  });

  it("keeps every node inside the pannable world (zero out-of-bounds nodes)", () => {
    const margin = 1e-9;
    for (let i = 0; i < NODE_COUNT; ++i) {
      assert.ok(layout.x[i] >= -margin && layout.x[i] <= layout.width + margin, `node ${i} x=${layout.x[i]}`);
      assert.ok(layout.y[i] >= -margin && layout.y[i] <= layout.height + margin, `node ${i} y=${layout.y[i]}`);
    }
  });

  it("keeps the median nearest-neighbour spacing at or above 60px", () => {
    const median = medianNearestSpacing(layout.x, layout.y, layout.width, layout.height);
    console.log(`median nearest-neighbour spacing: ${median.toFixed(1)} px (world ${layout.width}x${layout.height}, viewport ${VIEW_WIDTH}x${VIEW_HEIGHT})`);
    assert.ok(median >= 60, `median spacing ${median} px < 60`);
  });

  it("produces bit-identical coordinates when the same data runs twice", () => {
    const again = layoutGraph(createDataset().nodes, createDataset().links);
    assert.strictEqual(again.width, layout.width);
    assert.strictEqual(again.height, layout.height);
    for (let i = 0; i < NODE_COUNT; ++i) {
      assert.strictEqual(again.x[i], layout.x[i], `x mismatch at ${i}`);
      assert.strictEqual(again.y[i], layout.y[i], `y mismatch at ${i}`);
    }
  });
});

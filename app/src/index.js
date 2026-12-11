export {createDataset, NODE_COUNT, LINK_COUNT, BAR_COUNT, DAY_COUNT, TICK_COUNT} from "./data.js";
export {createRng} from "./rng.js";
export {
  layoutGraph,
  medianNearestSpacing,
  worldSize,
  VIEW_WIDTH,
  VIEW_HEIGHT
} from "./graphLayout.js";
export {barLayout} from "./barLayout.js";
export {createTimeScale, timelineTicks, tickPositions, seriesPoints} from "./timeline.js";
export {mountGraph, renderBars, renderTimeline} from "./render.js";

import {createDataset} from "./data.js";
import {layoutGraph} from "./graphLayout.js";

// One entry point for the app: deterministic data in, fully laid-out view out.
export function createDashboard(seed) {
  const dataset = createDataset(seed);
  const layout = layoutGraph(dataset.nodes, dataset.links);
  layout.links = dataset.links;
  return {dataset, layout};
}

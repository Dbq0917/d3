import {createRng} from "./rng.js";

export const NODE_COUNT = 2000;
export const LINK_COUNT = 3000;
export const BAR_COUNT = 60;
export const DAY_COUNT = 45;
export const TICK_COUNT = 12;

// Builds the full, bit-reproducible demo dataset from a single integer seed.
export function createDataset(seed = 20261212) {
  const rng = createRng(seed);
  const nodes = new Array(NODE_COUNT);
  for (let i = 0; i < NODE_COUNT; ++i) {
    nodes[i] = {id: i, group: i % 8, weight: 0.5 + rng() * 1.5};
  }

  // A sparse, connected graph: a backbone chain plus bounded-degree shortcuts.
  const links = new Array(LINK_COUNT);
  for (let i = 0; i < NODE_COUNT - 1; ++i) {
    links[i] = {source: i, target: i + 1, value: 1 + Math.floor(rng() * 4)};
  }
  for (let i = NODE_COUNT - 1; i < LINK_COUNT; ++i) {
    const source = Math.floor(rng() * NODE_COUNT);
    const offset = 1 + Math.floor(rng() * 40);
    const target = (source + offset) % NODE_COUNT;
    links[i] = {source, target, value: 1 + Math.floor(rng() * 3)};
  }

  const bars = new Array(BAR_COUNT);
  for (let i = 0; i < BAR_COUNT; ++i) {
    bars[i] = {id: i, label: `B${i}`, value: Math.round(20 + rng() * 80 + (i % 5) * 6)};
  }

  const start = Date.UTC(2026, 0, 1);
  const dayMs = 86400000;
  const days = new Array(DAY_COUNT);
  for (let i = 0; i < DAY_COUNT; ++i) {
    const wave = Math.sin(i / 5) * 18;
    days[i] = {
      date: new Date(start + i * dayMs),
      a: Math.round(50 + wave + rng() * 12),
      b: Math.round(42 + Math.cos(i / 4) * 15 + rng() * 10)
    };
  }

  return {nodes, links, bars, days};
}

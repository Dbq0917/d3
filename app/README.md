# Mobile visualization (`app/`)

Dependency-free replacement for the d3-based phone dashboard. No `d3-*`
package is imported anywhere under `app/src`, which is what makes the bundle
and memory budgets possible.

## Layout

The screen is a 360x640 viewport. Two thousand nodes cannot physically sit
60px apart inside that rectangle (even hexagonal packing fits only ~80), so
the graph is placed in a larger pannable **world** that keeps the viewport's
9:16 aspect ratio. World size is derived purely from the node count
(`graphLayout.worldSize`), every node is hard-clamped to `[0, width]` and
`[0, height]`, and the canvas offers pan, zoom and a fit-to-screen overview so
no node is ever unreachable.

`layoutGraph` is deterministic by construction:

- seeded mulberry32 PRNG (`rng.js`), no `Math.random`;
- jittered-grid initial placement instead of a random cloud;
- index-ordered loops only;
- spatial-hash repulsion (`O(n)` per tick), edge springs, weak gravity, then a
  settle phase with six collision-projection sweeps per tick.

The same input produces bit-identical `Float64Array` coordinates on every
run, verified by `app/test/graph-layout-test.js`.

## Bars

`barLayout(count, width, gap)` fills the width exactly: `count` integer-pixel
rects with `count - 1` identical gaps, no side margins and no right dead
space. The remainder from integer division is spread over bar widths (max 1px
difference), never over the gaps. Rendered with
`shape-rendering="crispEdges"` so the edges stay sharp.

## Timeline

`timelineTicks(days, 12)` always returns exactly twelve evenly spaced ticks
covering the full 45-day range, including both endpoints. Both lines and the
axis read from one shared `createTimeScale`, so points on the same day —
including month boundaries — always share the same x coordinate.

## Scripts

- `pnpm test:app` — run the metric suite under `app/test`
- `pnpm build:app` — emit `app/dist/mobile-viz(.min).mjs`
- `app/index.html` — standalone 360px-wide demo

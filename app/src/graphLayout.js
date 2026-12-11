import {createRng} from "./rng.js";

export const VIEW_WIDTH = 360;
export const VIEW_HEIGHT = 640;

const MIN_SPACING = 60;
const REPULSE_RADIUS = 90;
const COLLIDE_RADIUS = 70;
const RELAX_ITERATIONS = 70;
const SETTLE_ITERATIONS = 30;
const COLLIDE_SWEEPS = 6;
const WORLD_DENSITY = 1.8;

// The on-screen viewport is 360x640 (a phone), but 2000 nodes kept 60px apart
// cannot physically fit inside it. The graph lives in a larger pannable
// "world" that shares the viewport's 9:16 aspect ratio; pan/zoom (and the
// fit-to-screen overview) make every node reachable while hard clamping keeps
// every node inside the world. World size is derived from the data only, so it
// stays reproducible.
export function worldSize(nodeCount) {
  const cells = Math.ceil(nodeCount * WORLD_DENSITY);
  const height = Math.ceil(Math.sqrt(cells * (VIEW_HEIGHT / VIEW_WIDTH)) * MIN_SPACING);
  const width = Math.round(height * (VIEW_WIDTH / VIEW_HEIGHT));
  return {width, height};
}

class SpatialHash {
  constructor(cellSize, width, height) {
    this.cellSize = cellSize;
    this.cols = Math.ceil(width / cellSize) + 1;
    this.rows = Math.ceil(height / cellSize) + 1;
    this.buckets = Array.from({length: this.cols * this.rows}, () => []);
  }
  clear() {
    for (const bucket of this.buckets) bucket.length = 0;
  }
  index(x, y, id) {
    const cx = Math.min(this.cols - 1, Math.max(0, (x / this.cellSize) | 0));
    const cy = Math.min(this.rows - 1, Math.max(0, (y / this.cellSize) | 0));
    this.buckets[cy * this.cols + cx].push(id);
  }
  forEachNear(x, y, callback) {
    const cx = Math.min(this.cols - 1, Math.max(0, (x / this.cellSize) | 0));
    const cy = Math.min(this.rows - 1, Math.max(0, (y / this.cellSize) | 0));
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(this.rows - 1, cy + 1); ++gy) {
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(this.cols - 1, cx + 1); ++gx) {
        for (const other of this.buckets[gy * this.cols + gx]) callback(other);
      }
    }
  }
}

// Deterministic force-directed placement. All randomness comes from a seeded
// PRNG and every loop is index-ordered, so identical input yields bit-identical
// coordinates on every run.
export function layoutGraph(nodes, links, options = {}) {
  const seed = options.seed ?? 7;
  const rng = createRng(seed);
  const count = nodes.length;
  const {width, height} = worldSize(count);

  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const fx = new Float64Array(count);
  const fy = new Float64Array(count);

  // Jittered grid initial placement: already roughly uniform, so relaxation
  // has far less work to do than a random cloud.
  const cols = Math.ceil(Math.sqrt(count * (width / height)));
  const rows = Math.ceil(count / cols);
  const cellW = width / cols;
  const cellH = height / rows;
  for (let i = 0; i < count; ++i) {
    const col = i % cols;
    const row = (i / cols) | 0;
    x[i] = (col + 0.5) * cellW + (rng() - 0.5) * cellW * 0.6;
    y[i] = (row + 0.5) * cellH + (rng() - 0.5) * cellH * 0.6;
  }

  const linkSource = new Int32Array(links.length);
  const linkTarget = new Int32Array(links.length);
  for (let i = 0; i < links.length; ++i) {
    linkSource[i] = links[i].source;
    linkTarget[i] = links[i].target;
  }

  const hash = new SpatialHash(REPULSE_RADIUS, width, height);
  const repulseR2 = REPULSE_RADIUS * REPULSE_RADIUS;
  const centerX = width / 2;
  const centerY = height / 2;

  function clampToBounds(index) {
    if (x[index] < 0) x[index] = 0;
    else if (x[index] > width) x[index] = width;
    if (y[index] < 0) y[index] = 0;
    else if (y[index] > height) y[index] = height;
  }

  for (let iteration = 0; iteration < RELAX_ITERATIONS + SETTLE_ITERATIONS; ++iteration) {
    const settling = iteration >= RELAX_ITERATIONS;
    const cooling = 1 - iteration / (RELAX_ITERATIONS + SETTLE_ITERATIONS);

    hash.clear();
    for (let i = 0; i < count; ++i) hash.index(x[i], y[i], i);

    fx.fill(0);
    fy.fill(0);

    // Short-range repulsion through the spatial hash: O(n) per tick.
    for (let i = 0; i < count; ++i) {
      hash.forEachNear(x[i], y[i], (j) => {
        if (j <= i) return;
        let dx = x[i] - x[j];
        let dy = y[i] - y[j];
        let d2 = dx * dx + dy * dy;
        if (d2 >= repulseR2) return;
        if (d2 < 0.01) {
          dx = (i & 1) === 0 ? 0.5 : -0.5;
          dy = (j & 1) === 0 ? 0.5 : -0.5;
          d2 = dx * dx + dy * dy;
        }
        const d = Math.sqrt(d2);
        const push = ((REPULSE_RADIUS - d) / REPULSE_RADIUS) * 2.2;
        const ux = dx / d;
        const uy = dy / d;
        fx[i] += ux * push;
        fy[i] += uy * push;
        fx[j] -= ux * push;
        fy[j] -= uy * push;
      });
    }

    // Edge springs keep connected nodes together (skipped while settling).
    if (!settling) {
      const restLength = MIN_SPACING * 0.9;
      for (let k = 0; k < links.length; ++k) {
        const s = linkSource[k];
        const t = linkTarget[k];
        const dx = x[t] - x[s];
        const dy = y[t] - y[s];
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const stretch = (d - restLength) / d;
        const pull = stretch * 0.12;
        fx[s] += dx * pull;
        fy[s] += dy * pull;
        fx[t] -= dx * pull;
        fy[t] -= dy * pull;
      }
    }

    // Gentle gravity toward the world center so nothing hugs an edge.
    for (let i = 0; i < count; ++i) {
      fx[i] += (centerX - x[i]) * 0.004;
      fy[i] += (centerY - y[i]) * 0.004;
      const step = 0.55 * (0.4 + cooling * 0.6);
      x[i] += fx[i] * step;
      y[i] += fy[i] * step;
      clampToBounds(i);
    }

    // Hard collision projection in the settle phase guarantees local spacing.
    // Several sweeps per tick are needed so the displacement ripples through
    // dense clusters; a single sweep leaves the median spacing well under the
    // collision radius.
    if (settling) {
      for (let sweep = 0; sweep < COLLIDE_SWEEPS; ++sweep) {
        hash.clear();
        for (let i = 0; i < count; ++i) hash.index(x[i], y[i], i);
        for (let i = 0; i < count; ++i) {
          hash.forEachNear(x[i], y[i], (j) => {
            if (j <= i) return;
            let dx = x[j] - x[i];
            let dy = y[j] - y[i];
            let d = Math.sqrt(dx * dx + dy * dy);
            if (d >= COLLIDE_RADIUS) return;
            if (d < 0.01) {
              dx = (i & 1) === 0 ? 0.5 : -0.5;
              dy = (j & 1) === 0 ? 0.5 : -0.5;
              d = Math.sqrt(dx * dx + dy * dy);
            }
            const overlap = (COLLIDE_RADIUS - d) * 0.5;
            const ux = dx / d;
            const uy = dy / d;
            x[i] -= ux * overlap;
            y[i] -= uy * overlap;
            x[j] += ux * overlap;
            y[j] += uy * overlap;
            clampToBounds(i);
            clampToBounds(j);
          });
        }
      }
    }
  }

  const positions = new Array(count);
  for (let i = 0; i < count; ++i) positions[i] = {x: x[i], y: y[i]};
  return {width, height, x, y, positions};
}

// Median nearest-neighbour distance, evaluated via spatial hash.
export function medianNearestSpacing(x, y, width, height) {
  const cellSize = 256;
  const cols = Math.ceil(width / cellSize) + 1;
  const rows = Math.ceil(height / cellSize) + 1;
  const buckets = Array.from({length: cols * rows}, () => []);
  for (let i = 0; i < x.length; ++i) {
    const cx = Math.min(cols - 1, Math.max(0, (x[i] / cellSize) | 0));
    const cy = Math.min(rows - 1, Math.max(0, (y[i] / cellSize) | 0));
    buckets[cy * cols + cx].push(i);
  }
  const distances = new Float64Array(x.length);
  for (let i = 0; i < x.length; ++i) {
    let best = Infinity;
    let ring = 0;
    const cx = Math.min(cols - 1, Math.max(0, (x[i] / cellSize) | 0));
    const cy = Math.min(rows - 1, Math.max(0, (y[i] / cellSize) | 0));
    while (best === Infinity) {
      for (let gy = Math.max(0, cy - ring); gy <= Math.min(rows - 1, cy + ring); ++gy) {
        for (let gx = Math.max(0, cx - ring); gx <= Math.min(cols - 1, cx + ring); ++gx) {
          for (const j of buckets[gy * cols + gx]) {
            if (j === i) continue;
            const dx = x[i] - x[j];
            const dy = y[i] - y[j];
            const d2 = dx * dx + dy * dy;
            if (d2 < best) best = d2;
          }
        }
      }
      ++ring;
    }
    distances[i] = Math.sqrt(best);
  }
  const sorted = Float64Array.from(distances).sort();
  return sorted[sorted.length >> 1];
}

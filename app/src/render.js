import {VIEW_WIDTH, VIEW_HEIGHT} from "./graphLayout.js";
import {barLayout} from "./barLayout.js";
import {createTimeScale, tickPositions, timelineTicks} from "./timeline.js";

const NODE_RADIUS = 2;

// Canvas renderer for the 2000-node graph with pan/zoom and a fit overview so
// every node is reachable even though the world is larger than the viewport.
export function mountGraph(canvas, layout) {
  const context = canvas.getContext("2d");
  const view = {x: 0, y: 0, scale: 1};

  function fit() {
    view.scale = Math.min(VIEW_WIDTH / layout.width, VIEW_HEIGHT / layout.height);
    view.x = (VIEW_WIDTH - layout.width * view.scale) / 2;
    view.y = (VIEW_HEIGHT - layout.height * view.scale) / 2;
  }

  function draw() {
    context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);

    context.strokeStyle = "rgba(80, 110, 150, 0.35)";
    context.lineWidth = 1 / view.scale;
    context.beginPath();
    for (const link of layout.links) {
      context.moveTo(layout.x[link.source], layout.y[link.source]);
      context.lineTo(layout.x[link.target], layout.y[link.target]);
    }
    context.stroke();

    context.fillStyle = "#2b6cb0";
    for (let i = 0; i < layout.x.length; ++i) {
      context.beginPath();
      context.arc(layout.x[i], layout.y[i], NODE_RADIUS / view.scale, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener("pointerdown", (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    view.x += event.clientX - lastX;
    view.y += event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    draw();
  });
  canvas.addEventListener("pointerup", () => {
    dragging = false;
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
    const next = Math.min(4, Math.max(0.05, view.scale * factor));
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    view.x = px - ((px - view.x) / view.scale) * next;
    view.y = py - ((py - view.y) / view.scale) * next;
    view.scale = next;
    draw();
  }, {passive: false});

  fit();
  draw();
  return {view, fit, draw};
}

// Integer-aligned SVG rects: crisp edges, full-width fill, uniform gaps.
export function renderBars(bars, width, height) {
  const layout = barLayout(bars.length, width, 1);
  const max = Math.max(...bars.map((bar) => bar.value));
  return layout.bars.map((slot, i) => {
    const barHeight = Math.round((bars[i].value / max) * (height - 1));
    const y = height - barHeight;
    return `<rect x="${slot.x}" y="${y}" width="${slot.width}" height="${barHeight}" fill="#2b6cb0" shape-rendering="crispEdges"/>`;
  }).join("");
}

// One scale drives both lines and the axis, guaranteeing alignment.
export function renderTimeline(days, tickCount, width, height) {
  const scale = createTimeScale(days, width);
  const ticks = timelineTicks(days, tickCount);
  const max = Math.max(...days.flatMap((day) => [day.a, day.b]));
  const line = (key) => days
    .map((day, i) => `${i === 0 ? "M" : "L"}${Math.round(scale(day.date))},${height - Math.round((day[key] / max) * (height - 4)) - 2}`)
    .join("");
  const tickMarks = tickPositions(days, tickCount, width)
    .map((tick) => `<line x1="${tick.x}" y1="${height - 4}" x2="${tick.x}" y2="${height}" stroke="#333" shape-rendering="crispEdges"/>`)
    .join("");
  return {
    lineA: line("a"),
    lineB: line("b"),
    ticks,
    tickMarks
  };
}

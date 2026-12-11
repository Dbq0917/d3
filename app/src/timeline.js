// A single shared time scale for every series on the timeline. Both lines are
// positioned through this one object, so points that fall on the same day can
// never drift apart (the old mis-alignment at month boundaries).
export function createTimeScale(days, width) {
  const start = days[0].date.getTime();
  const span = days[days.length - 1].date.getTime() - start;
  return function timeScale(date) {
    return ((date.getTime() - start) / span) * width;
  };
}

// Exactly `tickCount` evenly spaced ticks spanning the whole range, inclusive
// of both endpoints. d3.timeTicks silently dropped ticks to ~7; here the
// requested count is a contract. Positions are rounded to integer pixels.
export function timelineTicks(days, tickCount) {
  if (!Number.isInteger(tickCount) || tickCount < 2) throw new Error("tickCount must be an integer >= 2");
  const start = days[0].date.getTime();
  const end = days[days.length - 1].date.getTime();
  const span = end - start;
  const ticks = new Array(tickCount);
  for (let i = 0; i < tickCount; ++i) {
    const t = i / (tickCount - 1);
    const time = start + span * t;
    ticks[i] = {
      index: i,
      date: new Date(time),
      dayIndex: t * (days.length - 1)
    };
  }
  return ticks;
}

// Integer-pixel tick x positions for crisp axis rendering.
export function tickPositions(days, tickCount, width) {
  const scale = createTimeScale(days, width);
  return timelineTicks(days, tickCount).map((tick) => ({
    ...tick,
    x: Math.round(scale(tick.date))
  }));
}

// Shared x coordinate lookup used by both lines and the axis.
export function seriesPoints(days, width, valueKey) {
  const scale = createTimeScale(days, width);
  const max = Math.max(...days.map((day) => day[valueKey]));
  return days.map((day) => ({
    date: day.date,
    x: Math.round(scale(day.date)),
    y: day[valueKey] / max
  }));
}

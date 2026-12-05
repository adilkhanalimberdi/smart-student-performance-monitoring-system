export type Point = readonly [number, number];

/** A repeatable sequence of numbers in [0, 1), so the backdrop draws the same lines on every visit. */
export function seededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/** Points of one wandering line across `width`, every `step` px, around `baseY` by up to ±`swing` / 2. */
export function wanderingLine(seed: number, width: number, baseY: number, swing: number, step = 120): Point[] {
  const random = seededRandom(seed);
  const points: Point[] = [];
  for (let x = -step; x <= width + step; x += step) points.push([x, Math.round(baseY + (random() - 0.5) * swing)]);
  return points;
}

/** An SVG path through every point, smoothed as a Catmull-Rom spline so it reads like a calm chart line. */
export function smoothPath(points: readonly Point[]): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  let path = `M${first[0]},${first[1]}`;
  rest.forEach((point, i) => {
    const before = points[Math.max(0, i - 1)];
    const from = points[i];
    const after = points[Math.min(points.length - 1, i + 2)];
    const control1 = [from[0] + (point[0] - before[0]) / 6, from[1] + (point[1] - before[1]) / 6];
    const control2 = [point[0] - (after[0] - from[0]) / 6, point[1] - (after[1] - from[1]) / 6];
    path += ` C${control1[0].toFixed(1)},${control1[1].toFixed(1)} ${control2[0].toFixed(1)},${control2[1].toFixed(1)} ${point[0]},${point[1]}`;
  });
  return path;
}

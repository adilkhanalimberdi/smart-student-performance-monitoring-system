import { smoothPath, wanderingLine } from './trendPaths';

/*
 * The backdrop of the sign-in page: calm chart lines like Risk over time, with the app's square points, and a pulse of
 * accent light now and then travelling along each one. Decoration only.
 */
const WIDTH = 1440;
const HEIGHT = 900;
// Above and below the pitch and the form, never through them, so the text stays clear
const BASELINES = [80, 180, 650, 745, 840];
const LINES = BASELINES.map((baseY, index) => {
  const points = wanderingLine(31 + index * 17, WIDTH, baseY, 110);
  return { index, points, path: smoothPath(points) };
});

export function TrendField() {
  return (
    <svg aria-hidden className="trend-field" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice">
      {LINES.map(line => (
        <g key={line.index} className="trend-field-line" style={{ animationDelay: `${-line.index * 3}s` }}>
          <path d={line.path} className="trend-field-base" pathLength={1} />
          <path
            d={line.path}
            className="trend-field-pulse"
            pathLength={1000}
            style={{ animationDuration: `${11 + (line.index % 3) * 3}s`, animationDelay: `${-line.index * 2.3}s` }}
          />
          {line.points.filter((_, i) => i % 2 === line.index % 2).map(([x, y]) => (
            <rect key={x} x={x - 3} y={y - 3} width={6} height={6} className="trend-field-point" />
          ))}
        </g>
      ))}
    </svg>
  );
}

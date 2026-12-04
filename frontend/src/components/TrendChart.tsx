import { useEffect, useId, useRef, useState } from 'react';
import type { RiskLevels, RiskPoint } from '../types';
import { fmtDateTime, fmtShortDate } from '../utils/format';

const HEIGHT = 170;
const TOP = 14;
const BOTTOM = 26;
const MAX_TICKS = 6;
const DEFAULT_LEVELS: RiskLevels = { medium: 30, high: 60 };

/** Width of an element, followed as it resizes. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Up to six evenly spread points to label, without the same date twice in a row. */
function tickIndexes(points: RiskPoint[]): number[] {
  const step = Math.max(1, Math.ceil((points.length - 1) / (MAX_TICKS - 1)));
  const indexes: number[] = [];
  for (let i = 0; i < points.length; i += step) indexes.push(i);
  if (indexes.at(-1) !== points.length - 1) indexes.push(points.length - 1);
  return indexes.filter((index, i) => i === 0 || fmtShortDate(points[index].computedAt) !== fmtShortDate(points[indexes[i - 1]].computedAt));
}

/**
 * The risk score over time: a thin line with square points, the Medium and High thresholds as labelled lines and the
 * latest point in the accent. Only meaningful with two or more points; the caller decides.
 */
export function TrendChart({ points, levels }: { points: RiskPoint[]; levels?: RiskLevels | null }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const fillId = useId();
  const { medium, high } = levels ?? DEFAULT_LEVELS;
  const first = points[0];
  const last = points.at(-1);
  const summary = first && last
    ? `Risk score from ${Math.round(first.score)} on ${fmtShortDate(first.computedAt)} to ${Math.round(last.score)} on ${fmtShortDate(last.computedAt)}`
    : 'Risk score over time';

  const x = (index: number) => 6 + (index * (width - 12)) / Math.max(1, points.length - 1);
  const y = (score: number) => TOP + (1 - Math.min(100, Math.max(0, score)) / 100) * (HEIGHT - TOP - BOTTOM);

  return (
    <div ref={ref} className="w-full mt-5">
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={summary} className="block overflow-visible">
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--rule)" stopOpacity={0.16} />
              <stop offset="1" stopColor="var(--rule)" stopOpacity={0} />
            </linearGradient>
          </defs>
          {/* A soft wash under the line, so the shape of the trend reads at a glance */}
          <polygon
            className="fade-in-late"
            points={`${x(0)},${y(0)} ${points.map((point, i) => `${x(i)},${y(point.score)}`).join(' ')} ${x(points.length - 1)},${y(0)}`}
            fill={`url(#${fillId})`}
          />
          {[medium, high].map((level, i) => <line key={i === 0 ? 'medium' : 'high'} x1={0} x2={width} y1={y(level)} y2={y(level)} stroke="var(--line)" />)}
          <polyline
            className="draw-line"
            pathLength={1}
            points={points.map((point, i) => `${x(i)},${y(point.score)}`).join(' ')}
            fill="none"
            stroke="var(--rule)"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {points.map((point, i) => {
            const isLast = i === points.length - 1;
            return (
              <rect
                key={`${point.computedAt}-${i}`}
                className="fade-in-late"
                x={x(i) - 3}
                y={y(point.score) - 3}
                width={6}
                height={6}
                fill={isLast ? 'var(--accent)' : 'var(--bg)'}
                stroke={isLast ? 'var(--accent)' : 'var(--rule)'}
                strokeWidth={1.5}
              >
                <title>{`${Math.round(point.score)} · ${fmtDateTime(point.computedAt)}`}</title>
              </rect>
            );
          })}
          {/* Over the line, with a halo of the page color, so they stay readable where the line crosses them */}
          {[medium, high].map((level, i) => (
            <text key={i === 0 ? 'medium' : 'high'} x={width} y={y(level) - 5} textAnchor="end" fontSize={11} fill="var(--fg-3)" stroke="var(--bg)" strokeWidth={4} paintOrder="stroke">
              {i === 0 ? 'Medium' : 'High'} from {Math.round(level)}
            </text>
          ))}
          {tickIndexes(points).map((index, i, all) => (
            <text
              key={index}
              x={x(index)}
              y={HEIGHT - 6}
              textAnchor={i === 0 ? 'start' : i === all.length - 1 ? 'end' : 'middle'}
              fontSize={11}
              fill="var(--fg-3)"
              fontFamily="var(--font-mono)"
            >
              {fmtShortDate(points[index].computedAt)}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}

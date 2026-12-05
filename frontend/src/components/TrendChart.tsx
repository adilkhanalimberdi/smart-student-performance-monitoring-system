import { useEffect, useId, useRef, useState } from 'react';
import type { RiskLevels, RiskPoint } from '../types';
import { fmtDateTime, fmtShortDate } from '../utils/format';
import { toRiskLevel } from '../utils/role';
import { RiskIndicator } from './ui';
import { cn } from '../utils/cn';
import { changeText, nearestIndex } from '../utils/trendChart';

const HEIGHT = 170;
const TOP = 14;
const BOTTOM = 26;
const MAX_TICKS = 6;
const DEFAULT_LEVELS: RiskLevels = { medium: 30, high: 60 };
const TOOLTIP_WIDTH = 188;
// On a phone the chart is narrow and the finger covers part of it, so the tooltip keeps to the essentials
const COMPACT_TOOLTIP_WIDTH = 128;
const COMPACT_BELOW = 480;
const TOOLTIP_GAP = 14;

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
 * latest point in the accent. Pointing at the chart (or arrow keys when it has focus) picks the nearest point and shows
 * its score, level, date and change beside it. Only meaningful with two or more points; the caller decides.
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

  const [active, setActive] = useState<number | null>(null);

  const x = (index: number) => 6 + (index * (width - 12)) / Math.max(1, points.length - 1);
  const y = (score: number) => TOP + (1 - Math.min(100, Math.max(0, score)) / 100) * (HEIGHT - TOP - BOTTOM);

  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(nearestIndex(event.clientX - box.left, width, points.length));
  };
  const step = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const from = active ?? points.length - 1;
    setActive(Math.min(points.length - 1, Math.max(0, from + (event.key === 'ArrowRight' ? 1 : -1))));
  };

  const point = active != null ? points[active] : null;
  const isCompact = width < COMPACT_BELOW;
  const tooltipWidth = isCompact ? COMPACT_TOOLTIP_WIDTH : TOOLTIP_WIDTH;
  // The tooltip goes where the chart is empty: beside the point, on the side with more room, and away from it vertically
  const tooltipLeft = point && active != null
    ? (x(active) > width / 2 ? Math.max(0, x(active) - TOOLTIP_GAP - tooltipWidth) : Math.min(width - tooltipWidth, x(active) + TOOLTIP_GAP))
    : 0;
  const isPointHigh = point ? y(point.score) < HEIGHT / 2 : false;

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={step}
      onFocus={() => setActive(current => current ?? points.length - 1)}
      onBlur={() => setActive(null)}
      role="group"
      aria-label={`${summary}. Use the arrow keys to read each point.`}
      className="relative w-full mt-5 rounded-[2px]"
    >
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={summary}
          className="block overflow-visible cursor-crosshair touch-none"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
        >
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
              </rect>
            );
          })}
          {point && active != null && (
            <g aria-hidden pointerEvents="none">
              <line x1={x(active)} x2={x(active)} y1={TOP - 6} y2={HEIGHT - BOTTOM} stroke="var(--fg-3)" strokeDasharray="2 3" />
              <circle cx={x(active)} cy={y(point.score)} r={11} fill="var(--accent)" fillOpacity={0.14} />
              <circle cx={x(active)} cy={y(point.score)} r={5} fill="var(--accent)" stroke="var(--bg)" strokeWidth={2} />
            </g>
          )}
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
      {point && active != null && (
        <div
          role="status"
          className={cn(
            'absolute z-10 bg-panel border border-line rounded-[4px] shadow-[0_6px_20px_-8px_rgb(0_0_0/0.35)] pointer-events-none',
            isCompact ? 'px-2.5 py-1.5' : 'px-3 py-2.5'
          )}
          style={{ left: tooltipLeft, width: tooltipWidth, ...(isPointHigh ? { bottom: BOTTOM + 4 } : { top: 0 }) }}
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className={cn('font-display font-semibold leading-none tabular-nums text-fg', isCompact ? 'text-lg' : 'text-2xl')}>
              {Math.round(point.score)}
            </span>
            <RiskIndicator level={toRiskLevel(point.level)} className={isCompact ? 'text-[11px] gap-1.5' : 'text-[13px]'} />
          </div>
          <div className={cn('font-mono text-fg-3', isCompact ? 'mt-1 text-[10px]' : 'mt-1.5 text-[11px]')}>
            {isCompact ? fmtShortDate(point.computedAt) : fmtDateTime(point.computedAt)}
          </div>
          {changeText(points, active) && (
            <div className={cn('text-fg-2', isCompact ? 'text-[11px]' : 'mt-0.5 text-[13px]')}>
              {isCompact ? changeText(points, active)?.replace(/ since .*/, '') : changeText(points, active)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

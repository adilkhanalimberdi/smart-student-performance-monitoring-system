import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { RiskIndicator, Skeleton } from '../components';
import type { RiskDriver, RiskPoint } from '../types';
import { toRiskLevel, fmtNum, fmtDateTime, fmtShortDate, riskLevelText } from '../utils';
import { cn } from '../utils/cn';

// ---- Building blocks shared with the advisor's student view ----


function StatLabel({ children }: { children: string }) {
  return <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">{children}</div>;
}

const DRIVER_LABEL: Record<RiskDriver['metric'], string> = {
  ABSENCE: 'Absences',
  CURRENT_GRADE: 'Current grades',
  GPA: 'Cumulative GPA',
};

function driverDetail(d: RiskDriver): string {
  switch (d.metric) {
    case 'ABSENCE':
      return `${d.course}: ${fmtNum(d.courseValue)}% of classes missed (warning at ${fmtNum(d.warn)}%, critical at ${fmtNum(d.crit)}%)`;
    case 'CURRENT_GRADE':
      return `Average ${fmtNum(d.value, 1)} this term; lowest is ${d.course} with ${fmtNum(d.courseValue)} (warning below ${fmtNum(d.warn)}, critical below ${fmtNum(d.crit)})`;
    default:
      return `${fmtNum(d.value, 2)} (warning below ${fmtNum(d.warn, 2)}, critical below ${fmtNum(d.crit, 2)})`;
  }
}

function driverHeadline(top: RiskDriver | undefined): string {
  if (!top || top.level === 'LOW') return 'Nothing is pulling the risk up right now.';
  if (top.metric === 'ABSENCE') return `Most of the risk comes from absences in ${top.course}.`;
  if (top.metric === 'CURRENT_GRADE') return `Most of the risk comes from current grades, lowest in ${top.course}.`;
  return 'Most of the risk comes from the cumulative GPA.';
}

/**
 * What the risk score is made of (US15): one row per formula part, largest first, with the course behind it.
 * `isBare` drops the box and the headline, for use inside another block (the student's status block).
 */
export function RiskDrivers({ drivers, isBare = false }: { drivers: RiskDriver[]; isBare?: boolean }) {
  if (drivers.length === 0) return null;
  return (
    <div className={cn('fade-in', !isBare && 'mb-6 border border-border rounded-[3px] bg-surface p-5 sm:px-6')}>
      {!isBare && <StatLabel>What Affects the Risk</StatLabel>}
      {!isBare && <div className="text-sm text-fg mb-3">{driverHeadline(drivers[0])}</div>}
      <div className="flex flex-col gap-3">
        {drivers.map(d => (
          <div key={d.metric}>
            <div className="flex items-center justify-between gap-3 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <RiskIndicator level={toRiskLevel(d.level)} />
                <span className="text-xs font-medium text-fg">{DRIVER_LABEL[d.metric]}</span>
              </div>
              <span className="text-xs text-fg-muted shrink-0">+{fmtNum(d.points, 1)} pts</span>
            </div>
            <div className="h-1 rounded-full bg-border overflow-hidden mb-1">
              <div
                className={cn('h-full', d.level === 'HIGH' ? 'bg-risk-high' : d.level === 'MEDIUM' ? 'bg-risk-medium' : 'bg-risk-low')}
                style={{ width: `${Math.min(100, Math.max(0, Number(d.points)))}%` }}
              />
            </div>
            <div className="text-xs text-fg-muted">{driverDetail(d)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const LEVEL_COLOR: Record<string, string> = { LOW: 'var(--risk-low)', MEDIUM: 'var(--risk-medium)', HIGH: 'var(--risk-high)' };

export function RiskTrend({ points, pending }: { points: RiskPoint[]; pending?: boolean }) {
  const data = points.map(p => ({
    when: fmtShortDate(p.computedAt),
    full: fmtDateTime(p.computedAt),
    score: Math.round(Number(p.score)),
    level: p.level,
  }));
  return (
    <div className="mb-6">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3 flex items-center gap-1.5">
        <TrendingUp size={12} /> Risk over time
      </div>
      {data.length === 0 && pending ? (
        <Skeleton className="h-[100px] w-full" />
      ) : data.length < 2 ? (
        <div className="h-[100px] border border-border rounded-[3px] bg-surface flex items-center justify-center text-xs text-fg-muted">
          The trend records changes in your risk score or risk level.
        </div>
      ) : (
        <div className="h-[140px] border border-border rounded-[3px] bg-surface pt-3 px-2 pb-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="when" tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} minTickGap={28} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} tickCount={3} />
              <Tooltip content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const point = payload[0].payload as (typeof data)[number];
                  return (
                    <div className="bg-surface border border-border rounded-[2px] p-2 text-xs shadow-sm">
                      <div className="font-medium text-fg mb-0.5">{point.full}</div>
                      <div className="text-fg">{riskLevelText(point.level)} · {point.score} / 100</div>
                    </div>
                  );
                }
                return null;
              }} />
              <Line
                type="monotone"
                dataKey="score"
                stroke="var(--fg-muted)"
                strokeWidth={1.5}
                isAnimationActive={false}
                dot={({ cx, cy, payload, index }) => (
                  <circle key={index} cx={cx} cy={cy} r={3.5} fill={LEVEL_COLOR[(payload as (typeof data)[number]).level] ?? 'var(--accent)'} stroke="var(--surface)" strokeWidth={1} />
                )}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

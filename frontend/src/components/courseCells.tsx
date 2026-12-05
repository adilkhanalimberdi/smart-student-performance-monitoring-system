import type { ApiRiskLevel } from '../types';
import { cn } from '../utils/cn';
import { fmtNum } from '../utils/format';
import { toRiskLevel } from '../utils/role';
import { RiskIndicator } from './ui';

/** A course's risk in a list: Medium and High in their colour, Low plain, so the courses that matter stand out. */
export function CourseRisk({ level, className }: { level: ApiRiskLevel; className?: string }) {
  if (level === 'LOW') return <span className={cn('text-sm text-fg-3', className)}>Low</span>;
  return <RiskIndicator level={toRiskLevel(level)} className={className} />;
}

/** The one line under an absences column saying where its two marks stand. */
export function AbsenceMarks({ warn, crit }: { warn: number; crit: number }) {
  return <p className="m-0 mt-3 text-[13px] text-fg-3">Absence marks: warning at {fmtNum(warn)}%, limit at {fmtNum(crit)}%.</p>;
}

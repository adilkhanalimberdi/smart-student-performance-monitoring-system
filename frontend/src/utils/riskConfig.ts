import type { AdminRiskConfig, UpdateRiskConfigPayload } from '../types';

type RiskNumberKey = Exclude<keyof UpdateRiskConfigPayload, 'recalculatedStudents'>;

const RISK_NUMBER_KEYS: RiskNumberKey[] = [
  'absenceWeight', 'gradeWeight', 'gpaWeight', 'mediumThreshold', 'highThreshold',
  'absenceWarn', 'absenceCrit', 'gradeWarn', 'gradeCrit', 'gpaWarn', 'gpaCrit',
];

/** The editable numbers of a saved risk formula; the server sends some of them as strings. */
export function riskFormOf(config: AdminRiskConfig): UpdateRiskConfigPayload {
  return {
    absenceWeight: Number(config.absenceWeight),
    gradeWeight: Number(config.gradeWeight),
    gpaWeight: Number(config.gpaWeight),
    mediumThreshold: Number(config.mediumThreshold),
    highThreshold: Number(config.highThreshold),
    absenceWarn: Number(config.absenceWarn),
    absenceCrit: Number(config.absenceCrit),
    gradeWarn: Number(config.gradeWarn),
    gradeCrit: Number(config.gradeCrit),
    gpaWarn: Number(config.gpaWarn),
    gpaCrit: Number(config.gpaCrit),
  };
}

/** The sum of the weights, rounded so decimals like 0.1 + 64.1 + 35.8 make exactly 100 as on the server. */
export function totalWeightOf(form: UpdateRiskConfigPayload): number {
  return Math.round((form.absenceWeight + form.gradeWeight + form.gpaWeight) * 1e6) / 1e6;
}

/** The first rule a risk formula breaks, in words for the admin; null when it can be saved. */
export function riskFormProblem(form: UpdateRiskConfigPayload): string | null {
  const numbers = RISK_NUMBER_KEYS.map(key => form[key]);
  if (numbers.some(value => !Number.isFinite(value))) return 'Every field needs a number';
  if (numbers.some(value => value < 0)) return 'Numbers cannot be negative';
  const totalWeight = totalWeightOf(form);
  if (totalWeight !== 100) return `The weights must add up to 100%; now they add up to ${totalWeight}%`;
  if (form.highThreshold > 100) return 'The high level must start at 100 or below';
  if (form.mediumThreshold >= form.highThreshold) return 'Medium risk must start below high risk';
  if (form.absenceWarn >= form.absenceCrit) return 'The absence warning must be below the critical cutoff';
  if (form.gradeWarn <= form.gradeCrit) return 'The grade warning must be above the critical cutoff';
  if (form.gpaWarn <= form.gpaCrit) return 'The GPA warning must be above the critical cutoff';
  return null;
}

/** True when the form differs from the saved formula, so leaving would lose the change. */
export function isRiskFormChanged(form: UpdateRiskConfigPayload, saved: UpdateRiskConfigPayload): boolean {
  return RISK_NUMBER_KEYS.some(key => form[key] !== saved[key]);
}

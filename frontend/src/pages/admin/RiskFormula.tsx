import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Btn, ErrorBox, Section, Skeleton, TopLine } from '../../components';
import type { AdminRiskConfig, UpdateRiskConfigPayload } from '../../types';
import { adminService } from '../../service';
import { useLoad, riskFormOf, riskFormProblem, totalWeightOf, isRiskFormChanged } from '../../utils';
import { fmtShortDate } from '../../utils/format';
import { cn } from '../../utils/cn';

type RiskKey = keyof UpdateRiskConfigPayload;

/** A number field in the Ledger style; an empty field is NaN, so it cannot pass for zero. */
function NumberField({ label, visibleLabel, value, onChange, suffix, step }: {
  label: string; visibleLabel?: string; value: number; onChange: (value: number) => void; suffix: string; step?: number;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      {visibleLabel && <span aria-hidden className="text-[13px] font-medium text-fg-2">{visibleLabel}</span>}
      <label htmlFor={id} className="sr-only">{label}</label>
      <span className="inline-flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={Number.isNaN(value) ? '' : value}
          onChange={event => onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))}
          min={0}
          step={step}
          className="w-[92px] px-3 py-2 border-[1.5px] border-line rounded-[4px] bg-bg text-fg font-mono text-[15px] text-right outline-none focus:border-fg"
        />
        {/* A fixed width keeps the fields of every row in one column */}
        <span className="w-11 text-sm text-fg-2 whitespace-nowrap">{suffix}</span>
      </span>
    </div>
  );
}

/** A ruled row: what the number means on the left, the field on the right. */
function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 py-4 border-b border-line">
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-sm text-fg-2">{hint}</div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">{children}</div>
    </div>
  );
}

/** The three levels on a 0–100 line, as the form now sets them. */
function LevelLine({ medium, high }: { medium: number; high: number }) {
  if (!(medium >= 0 && high > medium && high <= 100)) return null;
  const zones = [
    { label: 'Low', range: `0–${medium - 1}`, width: medium, tone: 'bg-risk-low' },
    { label: 'Medium', range: `${medium}–${high - 1}`, width: high - medium, tone: 'bg-risk-medium' },
    { label: 'High', range: `${high}–100`, width: 100 - high + 1, tone: 'bg-risk-high' },
  ];
  return (
    <div className="flex gap-1 pt-5 pb-1" aria-hidden>
      {zones.map(zone => (
        <div key={zone.label} style={{ flexGrow: zone.width }} className="min-w-[64px] basis-0">
          <div className={cn('h-1 rounded-full', zone.tone)} />
          <div className="mt-2 text-[13px]"><span className="font-medium">{zone.label}</span> <span className="font-mono text-xs text-fg-2">{zone.range}</span></div>
        </div>
      ))}
    </div>
  );
}

function RiskFormulaAnswer({ form }: { form: UpdateRiskConfigPayload }) {
  return (
    <>
      <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[44px] leading-[1.05] tracking-[-0.03em] max-w-[900px] text-balance">
        A student is at high risk from a score of <span className="text-accent">{form.highThreshold}</span>.
      </h1>
      <p className="m-0 mt-3 text-[17px] text-fg-2 max-w-[760px]">
        The score runs from 0 to 100: absences count {form.absenceWeight}%, the current grade {form.gradeWeight}% and GPA {form.gpaWeight}%.
        Medium risk starts at {form.mediumThreshold}.
      </p>
    </>
  );
}

function RiskForm({ config }: { config: AdminRiskConfig }) {
  const [saved, setSaved] = useState(config);
  const savedForm = riskFormOf(saved);
  const [form, setForm] = useState<UpdateRiskConfigPayload>(savedForm);
  const [isSaving, setIsSaving] = useState(false);
  const set = (key: RiskKey) => (value: number) => setForm(current => ({ ...current, [key]: value }));
  const problem = riskFormProblem(form);
  const isChanged = isRiskFormChanged(form, savedForm);
  const totalWeight = totalWeightOf(form);

  const save = async () => {
    if (problem) return;
    setIsSaving(true);
    try {
      const updated = await adminService.updateRiskConfig(form);
      setSaved(updated);
      setForm(riskFormOf(updated));
      const count = updated.recalculatedStudents ?? 0;
      toast.success(count > 0 ? `Saved; risk recalculated for ${count} student${count === 1 ? '' : 's'}` : 'Risk formula saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save the risk formula');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <TopLine status={saved.updatedAt ? `Changed by ${saved.updatedBy || 'an admin'} on ${fmtShortDate(saved.updatedAt)}` : null}>Risk formula</TopLine>
      <RiskFormulaAnswer form={savedForm} />

      <Section
        title="Weights"
        className="mt-12"
        aside={<span className={cn(totalWeight !== 100 && 'text-risk-high font-medium')}>Total <span className="font-mono">{Number.isNaN(totalWeight) ? '—' : totalWeight}%</span></span>}
      >
        <Row title="Absences" hint="The worst course of the current term.">
          <NumberField label="Absences weight" value={form.absenceWeight} onChange={set('absenceWeight')} suffix="%" />
        </Row>
        <Row title="Current grade" hint="The average grade of the current term.">
          <NumberField label="Current grade weight" value={form.gradeWeight} onChange={set('gradeWeight')} suffix="%" />
        </Row>
        <Row title="GPA" hint="Cumulative, from the transcript.">
          <NumberField label="GPA weight" value={form.gpaWeight} onChange={set('gpaWeight')} suffix="%" />
        </Row>
      </Section>

      <Section title="Levels">
        <Row title="Medium risk" hint="From this score up.">
          <NumberField label="Medium risk from" value={form.mediumThreshold} onChange={set('mediumThreshold')} suffix="of 100" />
        </Row>
        <Row title="High risk" hint="From this score up.">
          <NumberField label="High risk from" value={form.highThreshold} onChange={set('highThreshold')} suffix="of 100" />
        </Row>
        <LevelLine medium={form.mediumThreshold} high={form.highThreshold} />
      </Section>

      <Section title="Cutoffs" aside="50 points at the warning, 100 at critical">
        <Row title="Absences" hint="Share of classes missed, from this much up.">
          <NumberField label="Absences warning" visibleLabel="Warning" value={form.absenceWarn} onChange={set('absenceWarn')} suffix="%" />
          <NumberField label="Absences critical" visibleLabel="Critical" value={form.absenceCrit} onChange={set('absenceCrit')} suffix="%" />
        </Row>
        <Row title="Current grade" hint="Out of 100, below this.">
          <NumberField label="Grade warning" visibleLabel="Warning" value={form.gradeWarn} onChange={set('gradeWarn')} suffix="/ 100" />
          <NumberField label="Grade critical" visibleLabel="Critical" value={form.gradeCrit} onChange={set('gradeCrit')} suffix="/ 100" />
        </Row>
        <Row title="GPA" hint="Out of 4, below this.">
          <NumberField label="GPA warning" visibleLabel="Warning" value={form.gpaWarn} onChange={set('gpaWarn')} step={0.05} suffix="/ 4" />
          <NumberField label="GPA critical" visibleLabel="Critical" value={form.gpaCrit} onChange={set('gpaCrit')} step={0.05} suffix="/ 4" />
        </Row>
        <p className="m-0 mt-4 text-sm text-fg-2 max-w-[720px]">
          Each part scores 0 when perfect, 50 at its warning and 100 at its critical cutoff; the score is the weighted sum.
          A part without SDU data is left out and the others share its weight.
        </p>
      </Section>

      {/* Stays in view while the admin scrolls the form, so the reason a save is blocked is never off screen; on phones it sits above the tab bar */}
      <div className="sticky bottom-[calc(57px+env(safe-area-inset-bottom))] lg:bottom-0 z-10 mt-12 py-4 bg-bg border-t-2 border-rule flex flex-wrap items-center justify-end gap-3">
        <p role="status" className={cn('m-0 mr-auto text-sm', problem && isChanged ? 'text-risk-high font-medium' : 'text-fg-2')}>
          {problem && isChanged ? problem : isChanged ? 'Saving rescores every student.' : 'No changes.'}
        </p>
        <Btn variant="secondary" onClick={() => setForm(savedForm)} disabled={!isChanged || isSaving}>Undo changes</Btn>
        <Btn variant="primary" onClick={save} disabled={!isChanged || Boolean(problem) || isSaving}>{isSaving ? 'Saving...' : 'Save formula'}</Btn>
      </div>
    </>
  );
}

function RiskFormulaSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading the risk formula...</span>
      <Skeleton className="h-11 w-[560px] max-w-full mb-3" />
      <Skeleton className="h-4 w-[480px] max-w-full" />
      {[3, 2, 3].map((rows, section) => (
        <div key={section} className="mt-14">
          <Skeleton className="h-6 w-32 mb-3" />
          <div className="border-t-2 border-rule">
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center justify-between py-4 border-b border-line">
                <div><Skeleton className="h-4 w-32 mb-2" /><Skeleton className="h-3 w-48" /></div>
                <Skeleton className="h-10 w-[92px]" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Risk formula (US6): weights, levels and cutoffs the backend scores every student with. */
export function RiskSettings() {
  const { data, error, loading, reload } = useLoad(() => adminService.getRiskConfig());
  if (loading && !data) return <><TopLine>Risk formula</TopLine><RiskFormulaSkeleton /></>;
  if (error || !data) return <><TopLine>Risk formula</TopLine><ErrorBox message={error ?? 'The risk formula could not be loaded'} onRetry={reload} /></>;
  return <RiskForm config={data} />;
}

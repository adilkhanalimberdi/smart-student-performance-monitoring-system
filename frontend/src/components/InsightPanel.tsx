import { useEffect, useState } from 'react';
import type { AdvisorInsightState } from '../types';
import { Sparkles } from 'lucide-react';
import { advisorService } from '../service/advisorService';
import { ApiError } from '../service/api';
import { useLoad } from '../utils/useLoad';
import { fmtDateTime, fmtNum } from '../utils/format';
import { toRiskLevel } from '../utils/role';
import { Btn, RiskIndicator } from './ui';
import { Skeleton } from './skeleton';

const POLL_MS = 4000;

function requestError(err: unknown): string {
  if (err instanceof ApiError && err.code === 'INSIGHT_COOLDOWN') {
    const seconds = Number(err.details?.retryAfterSeconds) || 60;
    return `A new insight was asked for a moment ago. Try again in ${Math.ceil(seconds / 60)} min.`;
  }
  if (err instanceof ApiError && err.code === 'AI_BUSY') {
    return 'The AI service is busy. Try again in a minute.';
  }
  return 'Could not start a new insight.';
}

/**
 * The advisor's AI insight about one student (US18), the one filled block of the page. Hidden when insights are off; a
 * failure only shows a line here and never affects the rest of the page.
 */
export function InsightPanel({ studentId }: { studentId: string }) {
  const load = useLoad(() => advisorService.getInsight(studentId), [studentId]);
  const { error, loading, reload } = load;
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // The answer of a request, shown until the next load replaces the data it was made from
  const [posted, setPosted] = useState<{ basis: AdvisorInsightState | null; state: AdvisorInsightState } | null>(null);
  const data = posted && posted.basis === load.data ? posted.state : load.data;
  const generating = Boolean(data?.isGenerating) || starting;

  // While the model writes, ask again every few seconds so the insight appears without a reload
  useEffect(() => {
    if (!data?.isGenerating) return;
    const timer = window.setInterval(reload, POLL_MS);
    return () => window.clearInterval(timer);
  }, [data?.isGenerating, reload]);

  if (loading && !data) {
    return (
      <section className="bg-accent-soft rounded-[4px] px-6 py-5" aria-busy="true" aria-label="Loading the AI insight">
        <Skeleton className="h-3 w-40 mb-4" />
        <Skeleton className="h-3.5 w-full mb-2.5" />
        <Skeleton className="h-3.5 w-full mb-2.5" />
        <Skeleton className="h-3.5 w-3/5" />
      </section>
    );
  }
  if (error && !data) {
    return (
      <p className="m-0 text-sm text-fg-2">
        Could not load the AI insight.{' '}
        <button type="button" onClick={reload} className="bg-transparent border-0 p-0 text-accent font-medium cursor-pointer font-inherit hover:underline rounded-[2px]">
          Try again
        </button>
      </p>
    );
  }
  if (!data?.isEnabled) return null;

  const start = async () => {
    setStarting(true);
    setStartError(null);
    try {
      const state = await advisorService.requestInsight(studentId);
      setPosted({ basis: load.data, state });
      reload();
    } catch (err) {
      setStartError(requestError(err));
    } finally {
      setStarting(false);
    }
  };

  const insight = data.insight;
  const action = (
    <Btn variant="secondary" size="sm" onClick={start} disabled={generating}>
      {generating ? 'Writing...' : insight ? 'Regenerate' : 'Generate'}
    </Btn>
  );

  return (
    <section className="bg-accent-soft rounded-[4px] px-6 py-5" aria-label="AI insight">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="m-0 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-fg-2">
          <Sparkles size={14} aria-hidden className="text-accent" /> AI insight
        </h2>
        {action}
      </div>

      {insight ? (
        <>
          <p className="m-0 text-[15px] text-fg leading-relaxed">{insight.summary}</p>
          <p className="mt-3 mb-0 text-[15px] text-fg leading-relaxed">
            <span className="font-semibold">Next step: </span>{insight.nextStep}
          </p>
          <p className="mt-3 mb-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fg-2">
            Written {fmtDateTime(insight.generatedAt)} from score {fmtNum(insight.sourceRiskScore)}
            {insight.sourceRiskLevel && <RiskIndicator level={toRiskLevel(insight.sourceRiskLevel)} className="text-[13px]" />}
            {data.isStale && <span className="font-medium text-risk-medium">· Outdated, the score has changed since</span>}
          </p>
        </>
      ) : (
        <p className="m-0 text-[15px] text-fg-2">
          {generating ? 'Writing an explanation of this risk score. This can take a minute.' : 'No insight yet.'}
        </p>
      )}

      {data.hasFailed && !generating && !startError && (
        <p className="mt-3 mb-0 text-sm text-risk-medium" role="status">
          The last attempt did not produce an insight. You can try again.
        </p>
      )}
      {startError && <p className="mt-3 mb-0 text-sm text-risk-high" role="alert">{startError}</p>}
      <p className="mt-3 mb-0 text-[13px] text-fg-2">
        Generated by AI from the computed indicators. It does not change the risk score.
      </p>
    </section>
  );
}

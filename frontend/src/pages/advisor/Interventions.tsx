import { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, Plus } from 'lucide-react';
import { Btn, EmptyState, ErrorBox, PageHeader, Pagination, Skeleton, CellLink } from '../../components';
import type { Intervention } from '../../types';
import { advisorService } from '../../service';
import { useListParams, useLoad, usePageInRange } from '../../utils';
import { cn } from '../../utils/cn';
import { fmtDateTime, fmtRelative } from '../../utils/format';
import { advisorStudentUrl } from '../../routes';

const MAX_LENGTH = 2000;

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading interventions">
      <Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" />
    </div>
  );
}

/** Closes an intervention with what came of it. */
function ResolveForm({ intervention, onResolved, onCancel }: { intervention: Intervention; onResolved: () => void; onCancel: () => void }) {
  const [outcome, setOutcome] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const id = `outcome-${intervention.id}`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!outcome.trim()) return;
    setIsSaving(true);
    try {
      await advisorService.resolveIntervention(intervention.id, outcome.trim());
      toast.success('Marked as resolved');
      onResolved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not resolve the intervention');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-medium text-fg-muted">Outcome</label>
      <textarea
        id={id}
        value={outcome}
        onChange={e => setOutcome(e.target.value)}
        rows={2}
        maxLength={MAX_LENGTH}
        placeholder="What came of it, e.g. attends again since 18 Nov"
        className="w-full resize-y px-2.5 py-1.5 border border-border rounded-[3px] bg-bg text-fg text-[13px] font-inherit outline-none focus:border-accent"
      />
      <div className="flex gap-2">
        <Btn type="submit" variant="primary" size="sm" disabled={isSaving || !outcome.trim()}>{isSaving ? 'Saving...' : 'Resolve'}</Btn>
        <Btn variant="secondary" size="sm" onClick={onCancel} disabled={isSaving}>Cancel</Btn>
      </div>
    </form>
  );
}

function InterventionItem({ intervention, showStudent, onChanged }: { intervention: Intervention; showStudent: boolean; onChanged: () => void }) {
  const [isResolving, setIsResolving] = useState(false);
  const isOpen = intervention.status === 'OPEN';
  return (
    <li className={cn('px-4 py-3 border-l-[3px]', isOpen ? 'border-l-risk-medium' : 'border-l-transparent')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-xs text-fg-muted">
          {showStudent && intervention.studentName && (
            <><CellLink to={advisorStudentUrl(intervention.studentId, 'interventions')}>{intervention.studentName}</CellLink>{' · '}</>
          )}
          <span title={fmtDateTime(intervention.createdAt)}>{fmtRelative(intervention.createdAt)}</span>
          {intervention.advisorName && ` · ${intervention.advisorName}`}
        </span>
        <span className={cn('text-[11px] font-medium', isOpen ? 'text-risk-medium' : 'text-risk-low')}>
          {isOpen ? 'Open' : `Resolved ${fmtRelative(intervention.resolvedAt)}`}
        </span>
      </div>
      <p className="m-0 mt-1 text-[13px] text-fg whitespace-pre-wrap">{intervention.note}</p>
      {intervention.outcome && (
        <p className="m-0 mt-1.5 text-xs text-fg-muted whitespace-pre-wrap"><span className="font-medium">Outcome:</span> {intervention.outcome}</p>
      )}
      {isOpen && !isResolving && (
        <button
          type="button"
          onClick={() => setIsResolving(true)}
          className="mt-2 inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs text-accent cursor-pointer font-inherit hover:underline"
        >
          <CheckCircle2 size={12} aria-hidden /> Resolve
        </button>
      )}
      {isResolving && <ResolveForm intervention={intervention} onResolved={onChanged} onCancel={() => setIsResolving(false)} />}
    </li>
  );
}

/** Logs what the advisor did for the student. */
function NewInterventionForm({ studentId, onCreated }: { studentId: string; onCreated: () => void }) {
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!note.trim()) return;
    setIsSaving(true);
    try {
      await advisorService.createIntervention(studentId, note.trim());
      setNote('');
      toast.success('Intervention logged');
      onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the intervention');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-6 flex flex-col gap-2 max-w-[640px]">
      <label htmlFor="intervention-note" className="text-xs font-medium text-fg-muted">Log a follow-up</label>
      <textarea
        id="intervention-note"
        value={note}
        onChange={e => setNote(e.target.value)}
        rows={3}
        maxLength={MAX_LENGTH}
        placeholder="What you did or agreed, e.g. met about Physics absences, agreed to attend every lab"
        className="w-full resize-y px-2.5 py-1.5 border border-border rounded-[3px] bg-bg text-fg text-[13px] font-inherit outline-none focus:border-accent"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-fg-subtle">Notes are visible to advisors, not the student, and used by the AI assistant in your chats about this student.</span>
        <Btn type="submit" variant="primary" size="sm" disabled={isSaving || !note.trim()}>
          <Plus size={13} aria-hidden /> {isSaving ? 'Saving...' : 'Add'}
        </Btn>
      </div>
    </form>
  );
}

function InterventionList({ items, showStudent, onChanged }: { items: Intervention[]; showStudent: boolean; onChanged: () => void }) {
  return (
    <ul className="m-0 p-0 list-none border border-border rounded-[3px] bg-surface divide-y divide-border">
      {items.map(item => <InterventionItem key={item.id} intervention={item} showStudent={showStudent} onChanged={onChanged} />)}
    </ul>
  );
}

/** The Interventions tab of a student (US19): add, list open first, resolve. */
export function StudentInterventions({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(0);
  const list = useLoad(() => advisorService.getInterventions(studentId, page), [studentId, page]);
  usePageInRange(list.data?.page, setPage);

  return (
    <div>
      <NewInterventionForm studentId={studentId} onCreated={() => { setPage(0); list.reload(); }} />
      {list.loading && !list.data ? <ListSkeleton />
        : list.error ? <ErrorBox message={list.error} onRetry={list.reload} />
          : !list.data?.content.length
            ? <EmptyState title="No follow-ups yet" description="Log meetings, calls and agreements here, then resolve them with the outcome." />
            : (
              <>
                <InterventionList items={list.data.content} showStudent={false} onChanged={list.reload} />
                <Pagination page={list.data.page} onPage={setPage} noun="follow-ups" />
              </>
            )}
    </div>
  );
}

/** Follow-ups: every open intervention the advisor logged, the longest waiting first. */
export function FollowUpsPage() {
  const params = useListParams();
  const list = useLoad(() => advisorService.getOpenInterventions(params.page), [params.page]);
  usePageInRange(list.data?.page, params.setPage);

  return (
    <div>
      <PageHeader title="Follow-ups" description="Open interventions across your students, the longest waiting first" />
      {list.loading && !list.data ? <ListSkeleton />
        : list.error ? <ErrorBox message={list.error} onRetry={list.reload} />
          : !list.data?.content.length
            ? <EmptyState title="Nothing open" description="Follow-ups you log on a student's page appear here until you resolve them." />
            : (
              <>
                <InterventionList items={list.data.content} showStudent onChanged={list.reload} />
                <Pagination page={list.data.page} onPage={params.setPage} noun="follow-ups" />
              </>
            )}
    </div>
  );
}

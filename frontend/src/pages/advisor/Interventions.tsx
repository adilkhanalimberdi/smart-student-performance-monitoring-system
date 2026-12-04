import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Plus } from 'lucide-react';
import { Btn, EmptyState, ErrorBox, ListSkeleton, Pagination, Skeleton, TopLine } from '../../components';
import type { Intervention } from '../../types';
import { advisorService } from '../../service';
import { useListParams, useLoad, usePageInRange, FROM_APP } from '../../utils';
import { cn } from '../../utils/cn';
import { fmtDateTime, fmtShortDate } from '../../utils/format';
import { advisorStudentUrl } from '../../routes';

const MAX_LENGTH = 2000;
const FIELD = 'w-full resize-y px-3 py-2 border-[1.5px] border-line rounded-[4px] bg-bg text-fg text-[15px] font-inherit outline-none focus:border-fg placeholder:text-fg-3';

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
    <form onSubmit={submit} className="mt-4 flex flex-col gap-2 max-w-[640px]">
      <label htmlFor={id} className="text-sm font-medium text-fg">Outcome</label>
      <textarea
        id={id}
        value={outcome}
        onChange={e => setOutcome(e.target.value)}
        rows={2}
        maxLength={MAX_LENGTH}
        placeholder="What came of it, e.g. attends again since 18 Nov"
        className={FIELD}
      />
      <div className="flex gap-2.5">
        <Btn type="submit" variant="primary" size="sm" disabled={isSaving || !outcome.trim()}>{isSaving ? 'Saving...' : 'Resolve'}</Btn>
        <Btn variant="secondary" size="sm" onClick={onCancel} disabled={isSaving}>Cancel</Btn>
      </div>
    </form>
  );
}

/** One follow-up as an entry: the date on the left, the note, its outcome and status on the right. */
function InterventionItem({ intervention, isStudentShown, onChanged }: { intervention: Intervention; isStudentShown: boolean; onChanged: () => void }) {
  const [isResolving, setIsResolving] = useState(false);
  const isOpen = intervention.status === 'OPEN';
  const status = isOpen ? 'Open' : `Resolved ${fmtShortDate(intervention.resolvedAt)}`;
  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)_auto] gap-x-4 py-5 border-b border-line">
      <span className="font-mono text-xs text-fg-3 pt-[5px]" title={fmtDateTime(intervention.createdAt)}>{fmtShortDate(intervention.createdAt)}</span>
      <div className="min-w-0">
        {isStudentShown && intervention.studentName && (
          <Link to={advisorStudentUrl(intervention.studentId, 'follow-ups')} state={FROM_APP} className="block w-fit mb-1 font-semibold text-fg no-underline hover:underline rounded-[2px]">
            {intervention.studentName}
          </Link>
        )}
        <p className="m-0 text-[15px] text-fg whitespace-pre-wrap leading-relaxed">{intervention.note}</p>
        {intervention.outcome && (
          <p className="m-0 mt-2 text-sm text-fg-2 whitespace-pre-wrap"><span className="font-medium text-fg">Outcome:</span> {intervention.outcome}</p>
        )}
        <p className="m-0 mt-1.5 text-[13px] text-fg-3">
          {/* On phones the status joins this line; wider, it has its own column */}
          <span className={cn('sm:hidden', isOpen && 'font-semibold text-fg')}>{status}{intervention.advisorName && ' · '}</span>
          {intervention.advisorName && `Logged by ${intervention.advisorName}`}
        </p>
        {isOpen && !isResolving && (
          <Btn variant="secondary" size="sm" className="mt-3" onClick={() => setIsResolving(true)}>
            <CheckCircle2 size={14} aria-hidden /> Resolve
          </Btn>
        )}
        {isResolving && <ResolveForm intervention={intervention} onResolved={onChanged} onCancel={() => setIsResolving(false)} />}
      </div>
      <span className={cn('hidden sm:block text-[13px] pt-[3px] whitespace-nowrap', isOpen ? 'font-semibold text-fg' : 'text-fg-3')}>{status}</span>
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
    <form onSubmit={submit} className="mb-10 flex flex-col gap-2 max-w-[720px]">
      <label htmlFor="intervention-note" className="font-display font-semibold text-xl tracking-[-0.01em] text-fg">Log a follow-up</label>
      <textarea
        id="intervention-note"
        value={note}
        onChange={e => setNote(e.target.value)}
        rows={3}
        maxLength={MAX_LENGTH}
        placeholder="What you did or agreed, e.g. met about Physics absences, agreed to attend every lab"
        className={FIELD}
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="text-[13px] text-fg-3 max-w-[520px]">Notes are visible to advisors, not the student, and used by the AI assistant in your chats about this student.</span>
        <Btn type="submit" variant="primary" size="sm" disabled={isSaving || !note.trim()}>
          <Plus size={14} aria-hidden /> {isSaving ? 'Saving...' : 'Add'}
        </Btn>
      </div>
    </form>
  );
}

function InterventionList({ items, isStudentShown, onChanged }: { items: Intervention[]; isStudentShown: boolean; onChanged: () => void }) {
  return (
    <ul className="m-0 p-0 list-none border-t border-line fade-in">
      {items.map(item => <InterventionItem key={item.id} intervention={item} isStudentShown={isStudentShown} onChanged={onChanged} />)}
    </ul>
  );
}

function FollowUpsSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading follow-ups...</span>
      <ListSkeleton rows={3} />
    </div>
  );
}

/** The Follow-ups tab of a student (US19): add, list open first, resolve. */
export function StudentInterventions({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(0);
  const list = useLoad(() => advisorService.getInterventions(studentId, page), [studentId, page]);
  usePageInRange(list.data?.page, setPage);

  return (
    <div>
      <NewInterventionForm studentId={studentId} onCreated={() => { setPage(0); list.reload(); }} />
      {list.loading && !list.data ? <FollowUpsSkeleton />
        : list.error ? <ErrorBox message={list.error} onRetry={list.reload} />
          : !list.data?.content.length
            ? <EmptyState title="No follow-ups yet" description="Log meetings, calls and agreements here, then resolve them with the outcome." />
            : (
              <>
                <InterventionList items={list.data.content} isStudentShown={false} onChanged={list.reload} />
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
  const total = list.data?.page.totalElements ?? 0;

  return (
    <div>
      <TopLine>Follow-ups</TopLine>
      {list.loading && !list.data
        ? <Skeleton className="h-11 w-80 max-w-full mb-3" />
        : (
          <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[44px] leading-[1.05] tracking-[-0.03em]">
            {list.error ? 'Follow-ups' : total === 0 ? 'Nothing open.' : <><span className="text-accent">{total}</span> {total === 1 ? 'follow-up is' : 'follow-ups are'} open.</>}
          </h1>
        )}
      <p className="m-0 mt-3 mb-10 text-[17px] text-fg-2 max-w-[640px]">
        Meetings, calls and agreements across your students, the longest waiting first. Resolve each with what came of it.
      </p>
      {list.loading && !list.data ? <FollowUpsSkeleton />
        : list.error ? <ErrorBox message={list.error} onRetry={list.reload} />
          : !list.data?.content.length
            // The headline already says nothing is open
            ? <p className="m-0 py-4 border-y border-line text-fg-2">Follow-ups you log on a student's page appear here until you resolve them.</p>
            : (
              <>
                <InterventionList items={list.data.content} isStudentShown onChanged={list.reload} />
                <Pagination page={list.data.page} onPage={params.setPage} noun="follow-ups" />
              </>
            )}
    </div>
  );
}

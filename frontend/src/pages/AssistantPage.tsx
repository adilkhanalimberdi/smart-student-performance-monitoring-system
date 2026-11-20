import { useSearchParams } from 'react-router-dom';
import { AssistantChat, AssistantUnavailable, PageHeader, Skeleton } from '../components';
import { aiService } from '../service/aiService';
import { useLoad } from '../utils/useLoad';

/** The student's assistant; ?ask= prefills a question (e.g. from the dashboard). */
export function StudentAssistantPage() {
  const [params] = useSearchParams();
  const status = useLoad(() => aiService.getStatus());

  return (
    <div>
      <PageHeader title="Assistant" description="Ask about your grades, absences, risk and study plan" />
      {status.loading && !status.data ? <Skeleton className="h-40 w-full" />
        : status.data?.isChatEnabled ? <AssistantChat initialQuestion={params.get('ask') || undefined} />
          : <AssistantUnavailable />}
    </div>
  );
}

export default StudentAssistantPage;

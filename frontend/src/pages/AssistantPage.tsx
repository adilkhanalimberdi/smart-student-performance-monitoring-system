import { useSearchParams } from 'react-router-dom';
import { AssistantChat, PageHeader } from '../components';

/** The student's assistant; ?ask= prefills a question (e.g. from the dashboard). */
export function StudentAssistantPage() {
  const [params] = useSearchParams();

  return (
    <div>
      <PageHeader title="Assistant" description="Ask about your grades, absences, risk and study plan" />
      <AssistantChat initialQuestion={params.get('ask') || undefined} />
    </div>
  );
}

export default StudentAssistantPage;

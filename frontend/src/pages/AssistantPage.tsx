import { useSearchParams } from 'react-router-dom';
import { AssistantChat, TopLine } from '../components';

/** The student's assistant; ?ask= prefills a question (e.g. from Home). */
export function StudentAssistantPage() {
  const [params] = useSearchParams();

  return (
    <div>
      <TopLine>Assistant</TopLine>
      <h1 className="m-0 mb-10 font-display font-semibold text-[30px] sm:text-[44px] leading-[1.05] tracking-[-0.03em] max-w-[860px] text-balance">
        Ask about your grades, absences, risk and study plan.
      </h1>
      <AssistantChat initialQuestion={params.get('ask') || undefined} />
    </div>
  );
}

export default StudentAssistantPage;

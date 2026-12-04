import { Link } from 'react-router-dom';
import { EmptyState, PageHeader } from '../components/ui';

export function NotFound() {
  return (
    <div>
      <PageHeader title="Page not found" />
      <EmptyState title="There is no page at this address" description="The link may be old or mistyped." />
      <Link to="/" className="inline-block mt-4 text-xs text-accent no-underline hover:underline">
        Go to your home page
      </Link>
    </div>
  );
}

export default NotFound;

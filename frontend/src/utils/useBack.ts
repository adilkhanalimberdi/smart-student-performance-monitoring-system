import { useLocation, useNavigate } from 'react-router-dom';

/** History state that in-app links to detail pages carry, so "Back" knows it came from inside the app. */
export const FROM_APP = { fromApp: true } as const;

export function cameFromApp(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { fromApp?: unknown }).fromApp === true;
}

/**
 * "Back" for detail pages: returns to wherever the page was opened from inside the app, and goes to `fallback`
 * when the page was opened from a link, a bookmark or after signing in (browser Back would leave the app).
 */
export function useBack(fallback: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => (cameFromApp(location.state) ? navigate(-1) : navigate(fallback));
}

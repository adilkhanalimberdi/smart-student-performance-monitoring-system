/**
 * The last answer of each request in this tab, kept in memory only: a page opened again shows it at once and is updated
 * from the server straight away. Nothing is written to storage, and signing in or out empties it, so one account never
 * sees another's data.
 */
const answers = new Map<string, unknown>();

export function hasRemembered(key: string): boolean {
  return answers.has(key);
}

export function recall<T>(key: string): T | null {
  return answers.has(key) ? (answers.get(key) as T) : null;
}

export function remember(key: string, value: unknown): void {
  answers.set(key, value);
}

export function forgetAllAnswers(): void {
  answers.clear();
}

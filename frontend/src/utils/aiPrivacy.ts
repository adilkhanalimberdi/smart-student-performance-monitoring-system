import type { AiStatus } from '../types';

/** Per user, so another account on the same computer still sees the note. */
export function aiPrivacySeenKey(username: string | undefined) {
  return `sspms.aiPrivacyNoteSeen.${username || 'anonymous'}`;
}

const providerNames: Record<string, string> = {
  GEMINI: "Google's Gemini AI service",
  OPENROUTER: 'an external AI service (OpenRouter)',
};

/**
 * What students are told before any of their data reaches an AI provider (decision D4): which service, for which
 * of the features that are on, and what it receives.
 */
export function aiPrivacyText(status: Pick<AiStatus, 'provider' | 'isInsightsEnabled' | 'isChatEnabled'>): string {
  const service = (status.provider && providerNames[status.provider]) || 'an external AI service';
  const uses = [
    status.isInsightsEnabled ? 'to explain risk scores to your advisor' : null,
    status.isChatEnabled ? 'to answer your questions if you use the assistant' : null,
  ].filter(Boolean).join(' and ');
  const received = 'It receives your synced grades, absences, timetable, transcript, study plan and risk factors'
    + (status.isChatEnabled ? ', and your first name in your own assistant chats' : '')
    // Advisors' follow-up notes go into the advisor's insight and chats about the student, never into the student's
    + (status.isInsightsEnabled || status.isChatEnabled ? '; for your advisor also their follow-up notes about you' : '')
    + ', not your email or SDU ID.';
  const freeTier = status.provider === 'GEMINI' ? ' On the free tier Google may use this content to improve its products.' : '';
  return `SSPMS uses ${service} ${uses || 'for its AI features'}. ${received}${freeTier}`;
}

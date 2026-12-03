import type { AiProvider, AiStatus } from '../types';

type Providers = Pick<AiStatus, 'provider' | 'fallbackProvider'>;

/** Per user and per services named, so another account still sees the note, and everyone does when a service is added. */
export function aiPrivacySeenKey(username: string | undefined, { provider, fallbackProvider }: Providers) {
  return `sspms.aiPrivacyNoteSeen.${[username || 'anonymous', provider, fallbackProvider].filter(Boolean).join('.')}`;
}

const providerNames: Record<AiProvider, string> = {
  CLAUDE: "Anthropic's Claude AI service",
  GEMINI: "Google's Gemini AI service",
  OPENROUTER: 'an external AI service (OpenRouter)',
  OTHER: 'another external AI service',
};

/** "Anthropic's Claude AI service (or Google's Gemini AI service when it is unavailable)". */
export function aiServiceName({ provider, fallbackProvider }: Providers): string {
  const service = provider ? providerNames[provider] : 'an external AI service';
  return fallbackProvider ? `${service} (or ${providerNames[fallbackProvider]} when it is unavailable)` : service;
}

/**
 * What students are told before any of their data reaches an AI provider (decision D4): which service, for which
 * of the features that are on, and what it receives.
 */
export function aiPrivacyText(status: Providers & Pick<AiStatus, 'isInsightsEnabled' | 'isChatEnabled'>): string {
  const uses = [
    status.isInsightsEnabled ? 'to explain risk scores to your advisor' : null,
    status.isChatEnabled ? 'to answer your questions if you use the assistant' : null,
  ].filter(Boolean).join(' and ');
  const received = 'It receives your synced grades, absences, timetable, transcript, study plan and risk factors'
    + (status.isChatEnabled ? ', and your first name in your own assistant chats' : '')
    // Advisors' follow-up notes go into the advisor's insight and chats about the student, never into the student's
    + (status.isInsightsEnabled || status.isChatEnabled ? '; for your advisor also their follow-up notes about you' : '')
    + ', not your email or SDU ID.';
  const freeTier = status.provider === 'GEMINI' || status.fallbackProvider === 'GEMINI' ? ' On Gemini\'s free tier Google may use this content to improve its products.' : '';
  return `SSPMS uses ${aiServiceName(status)} ${uses || 'for its AI features'}. ${received}${freeTier}`;
}

/** What students are told before any of their data reaches an AI provider (decision D4). */
export function aiPrivacyText(provider: string | null): string {
  if (provider === 'Google Gemini') {
    return "SSPMS uses Google's Gemini AI service to explain risk scores to your advisor and, if you use the assistant, "
      + 'to answer your questions. It receives your synced grades, absences and risk factors, not your email or SDU ID. '
      + 'On the free tier Google may use this content to improve its products.';
  }
  const service = provider ? `an external AI service (${provider})` : 'an external AI service';
  return `SSPMS uses ${service} to explain risk scores to your advisor and, if you use the assistant, to answer your `
    + 'questions. It receives your synced grades, absences and risk factors, not your email or SDU ID.';
}

/** Which AI features the server has on (GET /ai/status). */
export interface AiStatus {
  isEnabled: boolean;
  isInsightsEnabled: boolean;
  isChatEnabled: boolean;
  /** GEMINI or OPENROUTER; null while AI is off or for any other service. */
  provider: 'GEMINI' | 'OPENROUTER' | null;
}

/** Which AI features the server has on (GET /ai/status). */
export interface AiStatus {
  isEnabled: boolean;
  isInsightsEnabled: boolean;
  isChatEnabled: boolean;
  /** Name of the AI service for the privacy note; null while AI is off. */
  provider: string | null;
}

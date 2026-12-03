import type { ApiRiskLevel } from './student';

export type AiProvider = 'CLAUDE' | 'GEMINI' | 'OPENROUTER';

/** Which AI features the server has on (GET /ai/status). */
export interface AiStatus {
  isEnabled: boolean;
  isInsightsEnabled: boolean;
  isChatEnabled: boolean;
  /** The service that answers; null while AI is off or for a service without a code. */
  provider: AiProvider | null;
  /** The service asked when the first one fails; null when there is none. */
  fallbackProvider: AiProvider | null;
}

export interface AdvisorInsight {
  summary: string;
  nextStep: string;
  mainFactor: 'ABSENCE' | 'CURRENT_GRADE' | 'GPA' | null;
  sourceRiskScore: number;
  sourceRiskLevel: ApiRiskLevel | null;
  generatedAt: string;
}

/** The AI insight panel of an advisor's student page (US18). */
export interface AdvisorInsightState {
  /** Insights are on; when false the panel is hidden. */
  isEnabled: boolean;
  /** A new insight is being written right now. */
  isGenerating: boolean;
  /** The score or level is no longer the one the insight explains. */
  isStale: boolean;
  /** The last attempt produced no insight. */
  hasFailed: boolean;
  insight: AdvisorInsight | null;
}

export interface AssistantConversation {
  id: string;
  studentId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantMessage {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  /** PENDING while the assistant writes the answer. */
  status: 'PENDING' | 'COMPLETE' | 'FAILED';
  createdAt: string;
}

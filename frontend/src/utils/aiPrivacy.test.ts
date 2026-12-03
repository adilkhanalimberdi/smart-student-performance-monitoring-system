import { describe, expect, it } from 'vitest';
import { aiPrivacyText } from './aiPrivacy';

const both = { isInsightsEnabled: true, isChatEnabled: true, fallbackProvider: null };

describe('aiPrivacyText', () => {
  it('names Google, everything that is sent, and the free-tier data use for Gemini', () => {
    const text = aiPrivacyText({ provider: 'GEMINI', ...both });

    expect(text).toContain("Google's Gemini AI service");
    expect(text).toContain('timetable, transcript, study plan');
    expect(text).toContain('your first name in your own assistant chats');
    expect(text).toContain('for your advisor also their follow-up notes about you');
    expect(text).toContain('not your email or SDU ID');
    expect(text).toContain('Google may use this content');
  });

  it('names Claude and the fallback that may answer instead', () => {
    const text = aiPrivacyText({ provider: 'CLAUDE', isInsightsEnabled: true, isChatEnabled: true, fallbackProvider: 'GEMINI' });

    expect(text).toContain("Anthropic's Claude AI service (or Google's Gemini AI service when it is unavailable)");
    expect(text).toContain('Google may use this content');
    expect(aiPrivacyText({ provider: 'CLAUDE', ...both })).not.toContain('Google');
  });

  it('names other services without the Google sentence and never repeats itself', () => {
    expect(aiPrivacyText({ provider: 'OPENROUTER', ...both })).toContain('an external AI service (OpenRouter)');
    const unknown = aiPrivacyText({ provider: null, ...both });

    expect(unknown).toContain('SSPMS uses an external AI service to explain');
    expect(unknown).not.toContain('(an external AI service)');
    expect(unknown).not.toContain('Google');
  });

  it('describes only the features that are on', () => {
    const insightsOnly = aiPrivacyText({ provider: 'GEMINI', fallbackProvider: null, isInsightsEnabled: true, isChatEnabled: false });

    expect(insightsOnly).toContain('to explain risk scores to your advisor.');
    expect(insightsOnly).not.toContain('assistant');
  });
});

import { describe, expect, it } from 'vitest';
import { aiPrivacyText } from './aiPrivacy';

describe('aiPrivacyText', () => {
  it('names Google and its free-tier data use for Gemini', () => {
    const text = aiPrivacyText('Google Gemini');

    expect(text).toContain("Google's Gemini AI service");
    expect(text).toContain('not your email or SDU ID');
    expect(text).toContain('Google may use this content');
  });

  it('names any other provider without the Google free-tier sentence', () => {
    const text = aiPrivacyText('OpenRouter');

    expect(text).toContain('an external AI service (OpenRouter)');
    expect(text).not.toContain('Google');
  });
});

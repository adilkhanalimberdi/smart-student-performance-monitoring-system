import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { forgetAllAnswers } from '../utils/responseCache';

// Without globals Testing Library cannot register its own cleanup, so every test starts from an empty document and,
// like a fresh sign-in, without answers remembered by an earlier test
afterEach(() => {
  cleanup();
  forgetAllAnswers();
});

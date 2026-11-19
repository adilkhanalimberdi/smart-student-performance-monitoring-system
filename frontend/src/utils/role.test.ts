import { describe, expect, it } from 'vitest';
import { toDesignRole, toRiskLevel } from './role';

describe('toDesignRole', () => {
  it('maps API roles to UI roles', () => {
    expect(toDesignRole('ADMIN')).toBe('admin');
    expect(toDesignRole('ADVISOR')).toBe('advisor');
    expect(toDesignRole('STUDENT')).toBe('student');
  });

  it('falls back to the least privileged role', () => {
    expect(toDesignRole(null)).toBe('student');
    expect(toDesignRole('TEACHER')).toBe('student');
  });
});

describe('toRiskLevel', () => {
  it('maps API levels and treats a missing level as low', () => {
    expect(toRiskLevel('HIGH')).toBe('high');
    expect(toRiskLevel('MEDIUM')).toBe('medium');
    expect(toRiskLevel(null)).toBe('low');
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TranscriptRecord } from '../../types';
import { TranscriptTable } from './StudentRecord';

const record = (semester: number, courseCode: string, courseName: string): TranscriptRecord => ({
  semester, courseCode, courseName, credits: 3, ects: 5, grade: null, gradePercent: 90, letterGrade: 'A-', gradePoint: 3.67, traditionalGrade: null,
});

describe('TranscriptTable', () => {
  it('folds a semester away from its heading and opens it again, keeping its figures in view', () => {
    render(<TranscriptTable items={[record(1, 'CSS 101', 'Programming'), record(2, 'MAT 201', 'Calculus')]} />);
    const heading = screen.getByRole('button', { name: /Semester 1/ });
    expect(heading.getAttribute('aria-expanded')).toBe('true');
    const body = document.getElementById(heading.getAttribute('aria-controls')!)!;
    expect(body.hasAttribute('inert')).toBe(false);

    fireEvent.click(heading);

    expect(heading.getAttribute('aria-expanded')).toBe('false');
    expect(body.hasAttribute('inert')).toBe(true);
    expect(heading.textContent).toContain('GPA');
    // The other semester stays as it was
    expect(screen.getByRole('button', { name: /Semester 2/ }).getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(heading);
    expect(body.hasAttribute('inert')).toBe(false);
  });
});

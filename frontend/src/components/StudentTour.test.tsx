import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasSeenTour, markTourSeen, requestTour, STUDENT_TOUR } from '../utils/tour';
import { StudentTour } from './StudentTour';

function Address() {
  return <output data-testid="address">{useLocation().pathname}</output>;
}

function renderTour(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Address />
      <StudentTour username="student-1" />
    </MemoryRouter>
  );
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const address = () => screen.getByTestId('address').textContent;

describe('StudentTour', () => {
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn();
  });

  it('opens on the first visit to Home and opens the page of each step', () => {
    renderTour();
    expect(screen.getByRole('dialog', { name: 'Welcome to SPMS' })).toBeInTheDocument();

    press('Start');
    for (const step of STUDENT_TOUR.slice(1, -1)) {
      expect(screen.getByRole('dialog', { name: step.title })).toBeInTheDocument();
      expect(address()).toBe(step.path);
      press('Next');
    }
    press('Done');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(address()).toBe('/');
    expect(hasSeenTour('student-1')).toBe(true);
  });

  it('goes back to the page of the step before', () => {
    renderTour();
    press('Start');
    press('Next');
    press('Next');
    expect(address()).toBe('/courses');

    press('Back');
    expect(address()).toBe('/');
    expect(screen.getByRole('dialog', { name: 'How the score is made' })).toBeInTheDocument();
  });

  it('is remembered as seen when closed with the button or Escape', () => {
    const { unmount } = renderTour();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    renderTour();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('waits for Home when the student signed in to another page', () => {
    renderTour('/courses');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hasSeenTour('student-1')).toBe(false);
  });

  it('starts again from the menu, from any page', () => {
    markTourSeen('student-1');
    renderTour('/record');
    act(() => requestTour());

    expect(address()).toBe('/');
    expect(screen.getByRole('dialog', { name: 'Welcome to SPMS' })).toBeInTheDocument();
  });

  it('keeps the app out of reach while it is open', () => {
    const app = document.createElement('div');
    app.id = 'root';
    document.body.append(app);
    renderTour();
    expect(app).toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus();

    press('Close the guide');
    expect(app).not.toHaveAttribute('inert');
    app.remove();
  });
});

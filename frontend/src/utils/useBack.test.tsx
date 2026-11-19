import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { FROM_APP, useBack } from './useBack';

function Detail() {
  const back = useBack('/fallback');
  return <button onClick={back}>Back</button>;
}

function List() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/detail', { state: FROM_APP })}>Open</button>;
}

function renderApp(entries: string[]) {
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/list" element={<List />} />
        <Route path="/detail" element={<Detail />} />
        <Route path="/fallback" element={<div>fallback page</div>} />
        <Route path="/elsewhere" element={<div>outside page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('useBack', () => {
  it('returns to the page inside the app that opened the detail page', () => {
    renderApp(['/list']);
    fireEvent.click(screen.getByText('Open'));
    fireEvent.click(screen.getByText('Back'));

    expect(screen.getByText('Open')).toBeInTheDocument();
  });

  it('goes to the fallback when the page was opened from a link, not to whatever came before', () => {
    renderApp(['/elsewhere', '/detail']);
    fireEvent.click(screen.getByText('Back'));

    expect(screen.getByText('fallback page')).toBeInTheDocument();
  });
});

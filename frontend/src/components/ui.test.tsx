import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { FROM_APP } from '../utils/useBack';
import { LinkRow, RiskIndicator } from './ui';

describe('RiskIndicator', () => {
  it('names the level in words, not only by color', () => {
    render(<RiskIndicator level="high" />);

    expect(screen.getByText('High')).toBeInTheDocument();
  });
});

describe('LinkRow', () => {
  function renderRow() {
    render(
      <MemoryRouter initialEntries={['/list']}>
        <Routes>
          <Route path="/list" element={
            <table><tbody>
              <LinkRow to="/detail"><td><Link to="/detail" state={FROM_APP}>Algebra</Link></td><td>92</td></LinkRow>
            </tbody></table>
          } />
          <Route path="/detail" element={<Opened />} />
        </Routes>
      </MemoryRouter>
    );
  }

  function Opened() {
    const location = useLocation();
    return <div data-testid="opened">{JSON.stringify(location.state)}</div>;
  }

  it('opens the page when any cell of the row is clicked, marked as opened from the app', () => {
    renderRow();
    fireEvent.click(screen.getByText('92'));

    expect(screen.getByTestId('opened').textContent).toBe('{"fromApp":true}');
  });

  it('gives keyboard users a real link in the first cell', () => {
    renderRow();
    const link = screen.getByRole('link', { name: 'Algebra' });

    expect(link).toHaveAttribute('href', '/detail');
    fireEvent.click(link);
    expect(screen.getByTestId('opened').textContent).toBe('{"fromApp":true}');
  });

  it('leaves Ctrl/Cmd+click on the row to the browser', () => {
    renderRow();
    fireEvent.click(screen.getByText('92'), { ctrlKey: true });

    expect(screen.queryByTestId('opened')).not.toBeInTheDocument();
  });
});

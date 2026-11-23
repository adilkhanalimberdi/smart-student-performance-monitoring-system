import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CellLink, LinkRow, RiskDot, RiskIndicator, TD } from './ui';

describe('RiskIndicator', () => {
  it('names the level in words, not only by color', () => {
    render(<RiskIndicator level="high" />);

    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('shows only the colored dot in table cells', () => {
    const { container } = render(<RiskDot level="medium" />);

    expect(screen.queryByText('Medium')).not.toBeInTheDocument();
    expect(container.querySelector('.bg-risk-medium')).toBeInTheDocument();
  });
});

describe('LinkRow', () => {
  function renderRow() {
    render(
      <MemoryRouter initialEntries={['/list']}>
        <Routes>
          <Route path="/list" element={
            <table><tbody>
              <LinkRow to="/detail"><TD><CellLink to="/detail">Algebra</CellLink></TD><TD>92</TD></LinkRow>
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

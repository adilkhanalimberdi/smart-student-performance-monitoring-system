import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { FirstLoad } from '../App';
import { paths } from '../routes';
import { NotFound } from './NotFound';

describe('NotFound', () => {
  it('says the address is unknown and leads home', () => {
    render(<MemoryRouter><NotFound /></MemoryRouter>);

    expect(screen.getByRole('heading', { level: 1, name: 'There is no page at this address.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your home page' })).toHaveAttribute('href', paths.home);
  });
});

describe('FirstLoad', () => {
  it('draws the page skeleton inside the signed-in frame', () => {
    const { container } = render(<MemoryRouter initialEntries={['/courses']}><FirstLoad /></MemoryRouter>);

    expect(screen.getAllByText('Loading SPMS...').length).toBeGreaterThan(0);
    expect(container.querySelector('.skeleton')).toBeInTheDocument();
  });

  it('shows only the background on the sign-in page, which has no such frame', () => {
    const { container } = render(<MemoryRouter initialEntries={[paths.login]}><FirstLoad /></MemoryRouter>);

    expect(screen.getByRole('status')).toHaveTextContent('Loading SPMS...');
    expect(container.querySelector('.skeleton')).not.toBeInTheDocument();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Login } from './Login';

const login = vi.fn();
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ login }) }));
vi.mock('./Landing', () => ({ default: () => null }));
vi.mock('./landing/TrendField', () => ({ TrendField: () => null }));

describe('Login', () => {
  it('shows the username and password form at once, naming demo accounts, and signs in with it', async () => {
    login.mockResolvedValue({ username: 'demo.student', fullName: 'Demo Student' });
    render(<Login dark={false} onToggleDark={() => {}} />);

    expect(screen.getByRole('button', { name: 'Sign in with SDU' })).toBeTruthy();
    expect(screen.getByText(/including the demo student/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Username/), { target: { value: 'demo.student' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'test-only-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(login).toHaveBeenCalledWith({ username: 'demo.student', password: 'test-only-password' }));
  });
});

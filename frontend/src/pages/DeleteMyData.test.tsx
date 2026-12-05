import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DeleteMyData } from './DeleteMyData';

const deleteAccount = vi.fn<() => Promise<void>>();
const logout = vi.fn();
vi.mock('../service', () => ({ studentService: { deleteAccount: () => deleteAccount() } }));
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ logout }) }));

function openDialog() {
  render(<DeleteMyData />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete my data' }));
  return screen.getByRole('button', { name: 'Delete everything' });
}

describe('DeleteMyData', () => {
  beforeEach(() => {
    deleteAccount.mockReset();
    logout.mockReset();
  });

  it('deletes only after DELETE is typed, then signs out', async () => {
    deleteAccount.mockResolvedValue();
    const confirm = openDialog();
    expect((confirm as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'delete' } });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });
    fireEvent.click(confirm);
    // While it runs the dialog cannot be closed, so its outcome is never lost
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    await waitFor(() => expect(logout).toHaveBeenCalled());
    expect(deleteAccount).toHaveBeenCalledTimes(1);
  });

  it('shows the server refusal and stays signed in', async () => {
    deleteAccount.mockRejectedValue(new Error('The demo account is shared and cannot be deleted.'));
    const confirm = openDialog();
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });
    fireEvent.click(confirm);

    expect((await screen.findByRole('alert')).textContent).toBe('The demo account is shared and cannot be deleted.');
    expect(logout).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Delete everything' }) as HTMLButtonElement).disabled).toBe(false);
  });
});

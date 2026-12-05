import { useState } from 'react';
import toast from 'react-hot-toast';
import { Trash2 } from 'lucide-react';
import { Btn, Dialog, Divider, Input } from '../components';
import { studentService } from '../service';
import { useAuth } from '../context/useAuth';

// Typed, not clicked: the deletion cannot be undone
const CONFIRM_WORD = 'DELETE';

/** US4: a student deletes their SSPMS account and everything synced into it; signs out when done. */
export function DeleteMyData() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Divider label="Delete my data" />
      <p className="m-0 mt-4 mb-4 text-fg-2">
        Deletes your SSPMS account and everything in it: grades, absences, schedule and transcript synced from SDU, your
        risk history, notifications, assistant conversations, AI explanations and your advisor's follow-up notes about
        you. SSPMS's access to SDU is revoked; your SDU portal account is not affected. Signing in with SDU later starts a
        new, empty account.
      </p>
      <Btn variant="danger" size="sm" onClick={() => setIsOpen(true)}>
        <Trash2 size={14} aria-hidden /> Delete my data
      </Btn>
      {isOpen && <ConfirmDeletion onClose={() => setIsOpen(false)} />}
    </>
  );
}

function ConfirmDeletion({ onClose }: { onClose: () => void }) {
  const { logout } = useAuth();
  const [typed, setTyped] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isConfirmed = typed.trim() === CONFIRM_WORD;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isConfirmed) return;
    setIsDeleting(true);
    setError(null);
    try {
      await studentService.deleteAccount();
      toast.success('Your account and data were deleted');
      logout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your data');
      setIsDeleting(false);
    }
  };

  return (
    // While the deletion runs the dialog stays, so its outcome (signed out, or the error) is never missed
    <Dialog title="Delete your account and data?" description="This cannot be undone." onClose={isDeleting ? () => {} : onClose} isDismissible={!isDeleting}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input label={`Type ${CONFIRM_WORD} to confirm`} value={typed} onChange={setTyped} autoComplete="off" />
        {error && <p role="alert" className="m-0 text-sm text-risk-high">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <Btn variant="secondary" onClick={onClose} disabled={isDeleting}>Cancel</Btn>
          <Btn variant="danger" type="submit" disabled={!isConfirmed || isDeleting}>
            {isDeleting ? 'Deleting...' : 'Delete everything'}
          </Btn>
        </div>
      </form>
    </Dialog>
  );
}

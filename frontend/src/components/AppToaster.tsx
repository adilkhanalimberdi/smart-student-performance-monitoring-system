import React from 'react';
import toast, { Toaster, ToastBar } from 'react-hot-toast';
import { X } from 'lucide-react';

export const AppToaster: React.FC = () => {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        className:
          '!text-xs !font-medium !rounded-lg !border !border-zinc-200/90 dark:!border-zinc-800/90 !bg-white dark:!bg-zinc-900 !text-zinc-900 dark:!text-zinc-100 !shadow-sm !py-2.5 !px-3.5',
      }}
    >
      {(notification) => (
        <ToastBar toast={notification}>
          {({ icon, message }) => (
            <>
              {icon}
              {message}
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => toast.dismiss(notification.id)}
                className="ml-2 shrink-0 rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </>
          )}
        </ToastBar>
      )}
    </Toaster>
  );
};

export default AppToaster;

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
          '!text-[13px] !font-medium !rounded-[4px] !border !border-line !border-t-2 !border-t-rule !bg-panel !text-fg !shadow-none !py-2.5 !px-3.5',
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
                className="ml-2 shrink-0 rounded p-1 text-fg-2 hover:text-fg hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2"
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

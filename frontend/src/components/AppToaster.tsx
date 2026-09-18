import React from 'react';
import { Toaster } from 'react-hot-toast';

export const AppToaster: React.FC = () => {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        className:
          '!text-xs !font-medium !rounded-lg !border !border-zinc-200/90 dark:!border-zinc-800/90 !bg-white dark:!bg-zinc-900 !text-zinc-900 dark:!text-zinc-100 !shadow-sm !py-2.5 !px-3.5',
      }}
    />
  );
};

export default AppToaster;

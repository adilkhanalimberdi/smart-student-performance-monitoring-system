import { cn } from './cn';

const BUTTON_BASE = 'inline-flex items-center justify-center gap-2 rounded-[4px] font-medium leading-none whitespace-nowrap border-[1.5px] cursor-pointer font-inherit no-underline transition-[color,background-color,border-color,opacity,transform] duration-150 active:translate-y-px motion-reduce:active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50';
const BUTTON_SIZE = { sm: 'h-8 px-3 text-[13px]', md: 'h-10 px-4 text-sm' } as const;
const BUTTON_VARIANT = {
  primary: 'bg-fg text-bg border-fg hover:opacity-85',
  secondary: 'bg-transparent text-fg border-fg hover:bg-soft',
  ghost: 'bg-transparent text-fg-2 border-transparent hover:text-fg hover:bg-soft',
  danger: 'bg-transparent text-risk-high border-risk-high hover:bg-risk-high/10',
} as const;
export type ButtonVariant = keyof typeof BUTTON_VARIANT;

/** Classes of a button, for links that look like one. */
export function buttonClass(variant: ButtonVariant = 'primary', size: 'sm' | 'md' = 'md', className?: string) {
  return cn(BUTTON_BASE, BUTTON_SIZE[size], BUTTON_VARIANT[variant], className);
}

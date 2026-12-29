export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors active:opacity-80 disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ritual-accent text-black hover:bg-ritual-accentHover',
  secondary:
    'border border-zinc-700 text-zinc-300 hover:border-zinc-500 hover:text-white',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'text-zinc-400 hover:bg-zinc-900 hover:text-white',
}

/** Button look, also for links that behave as actions. */
export function buttonClass(
  variant: ButtonVariant = 'primary',
  className = '',
): string {
  return `${BASE} ${VARIANTS[variant]} ${className}`.trim()
}

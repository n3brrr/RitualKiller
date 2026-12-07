import type { ButtonHTMLAttributes } from 'react'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name: the button only shows an icon. */
  label: string
  tone?: 'neutral' | 'danger'
  ref?: React.Ref<HTMLButtonElement>
}

export function IconButton({
  label,
  tone = 'neutral',
  type = 'button',
  className = '',
  ...button
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50 ${
        tone === 'danger' ? 'hover:text-red-400' : 'hover:text-white'
      } ${className}`}
      {...button}
    />
  )
}

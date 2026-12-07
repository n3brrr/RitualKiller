import type { ReactNode } from 'react'

const TONES = {
  success: 'border-ritual-accent/30 bg-ritual-accent/5 text-ritual-accent',
  error: 'border-red-500/30 bg-red-500/5 text-red-300',
  info: 'border-zinc-800 bg-zinc-900/40 text-zinc-300',
} as const

/** Message that stays next to what caused it. Quick results use useToast(). */
export function Alert({
  tone,
  children,
}: {
  tone: keyof typeof TONES
  children: ReactNode
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border p-3 text-sm ${TONES[tone]}`}
    >
      {children}
    </div>
  )
}

export function ActionButton({
  label,
  icon,
  onClick,
  disabled = false,
  tone = 'neutral',
}: {
  label: string
  icon: React.ReactNode
  onClick: () => void
  disabled?: boolean
  tone?: 'neutral' | 'accent' | 'danger'
}) {
  const tones = {
    neutral: 'border-zinc-700 text-zinc-300',
    accent: 'border-zinc-600 text-white',
    danger: 'border-red-500/40 text-red-400',
  } as const
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 text-xs font-semibold disabled:opacity-40 ${tones[tone]}`}
    >
      {icon} {label}
    </button>
  )
}

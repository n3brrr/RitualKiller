import { useI18n } from '@/i18n'
import type { FeedScope } from '@/services/socialService'

export function FeedTabs({
  scope,
  onChange,
}: {
  scope: FeedScope
  onChange: (scope: FeedScope) => void
}) {
  const { t } = useI18n()
  return (
    <div
      role="tablist"
      aria-label={t('social.feedLabel')}
      className="flex gap-2"
    >
      {(['all', 'following'] as const).map((value) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={scope === value}
          onClick={() => onChange(value)}
          className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${
            scope === value
              ? 'border-ritual-accent bg-ritual-accent/10 text-ritual-accent'
              : 'border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {value === 'all' ? t('social.scopeAll') : t('social.scopeFollowing')}
        </button>
      ))}
    </div>
  )
}

import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useAdminAi } from '@/hooks/useAdminAi'
import { useToast } from '@/hooks/useToast'
import { useI18n, type TranslationKey } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import type { AiConfigValues } from '@/services/adminService'

type LimitKey = keyof Omit<AiConfigValues, 'enabled'>

const NUMBER_FIELDS: {
  key: LimitKey
  label: TranslationKey
}[] = [
  { key: 'globalDailyCalls', label: 'admin.ai.globalDaily' },
  { key: 'userHourly', label: 'admin.ai.userHourly' },
  { key: 'userDaily', label: 'admin.ai.userDaily' },
  { key: 'userMonthly', label: 'admin.ai.userMonthly' },
  { key: 'userDailyTokens', label: 'admin.ai.userTokens' },
]

/** Usage, limits and the emergency switch of the AI features (admins only). */
export function AdminAiPanel() {
  const { t } = useI18n()
  const toast = useToast()
  const { overview, isLoading, error, saveConfig, setBlock } = useAdminAi()
  const [draft, setDraft] = useState<Partial<Record<LimitKey, string>>>({})
  const [confirmSwitch, setConfirmSwitch] = useState<boolean | null>(null)

  if (isLoading) return null
  if (error || !overview) {
    return <Alert tone="error">{errorMessage(error, t)}</Alert>
  }

  // Only what changed is sent, so an old tab cannot undo other changes, such as
  // turning the AI off.
  const edited = Object.entries(draft) as [LimitKey, string][]
  const valid = edited.every(([, value]) => /^\d+$/.test(value))

  async function save(next: Partial<AiConfigValues>, message: string) {
    try {
      await saveConfig.mutateAsync(next)
      toast.success(message)
      return true
    } catch (saveError) {
      toast.error(errorMessage(saveError, t))
      return false
    }
  }

  async function saveLimits() {
    const limits = Object.fromEntries(
      edited.map(([key, value]) => [key, Number(value)]),
    )
    if (await save(limits, t('admin.ai.saved'))) setDraft({})
  }

  async function block(userId: string, blocked: boolean) {
    try {
      await setBlock.mutateAsync({ userId, blocked })
    } catch (blockError) {
      toast.error(errorMessage(blockError, t))
    }
  }

  const stats: [TranslationKey, number][] = [
    ['admin.ai.callsToday', overview.today.calls],
    ['admin.ai.failedToday', overview.today.failed],
    ['admin.ai.tokensToday', overview.today.tokens],
    ['admin.ai.callsMonth', overview.month.calls],
  ]
  const breakdown = [
    ...overview.byFeature.map((item) => `${item.feature}: ${item.calls}`),
    ...overview.byModel.map((item) => `${item.model}: ${item.calls}`),
  ]

  return (
    <Card as="section" className="space-y-4" aria-labelledby="admin-ai-title">
      <h2
        id="admin-ai-title"
        className="flex items-center gap-2 text-sm font-semibold text-zinc-300"
      >
        <Sparkles size={16} aria-hidden="true" />
        {t('admin.ai.title')}
      </h2>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 p-3">
        <p className="text-sm text-zinc-300">
          {overview.config.enabled ? t('admin.ai.on') : t('admin.ai.off')}
        </p>
        <Button
          variant={overview.config.enabled ? 'secondary' : 'primary'}
          onClick={() => setConfirmSwitch(!overview.config.enabled)}
        >
          {overview.config.enabled
            ? t('admin.ai.turnOff')
            : t('admin.ai.turnOn')}
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-zinc-400">{t(label)}</dt>
            <dd className="text-lg tabular-nums text-white">{value}</dd>
          </div>
        ))}
      </dl>

      {breakdown.length > 0 && (
        <p className="text-xs text-zinc-400">{breakdown.join(' · ')}</p>
      )}

      <form
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          void saveLimits()
        }}
      >
        {NUMBER_FIELDS.map(({ key, label }) => (
          <label key={key} className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-400">
              {t(label)}
            </span>
            <input
              type="number"
              min={0}
              required
              value={draft[key] ?? overview.config[key]}
              onChange={(event) =>
                setDraft({ ...draft, [key]: event.target.value })
              }
              className="min-h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white"
            />
          </label>
        ))}
        <div className="sm:col-span-2">
          <Button
            type="submit"
            disabled={edited.length === 0 || !valid || saveConfig.isPending}
          >
            {t('common.save')}
          </Button>
        </div>
      </form>

      <div>
        <h3 className="mb-2 text-xs font-semibold text-zinc-400">
          {t('admin.ai.topUsers')}
        </h3>
        {overview.topUsers.length === 0 ? (
          <p className="text-xs text-zinc-500">{t('admin.ai.noUsage')}</p>
        ) : (
          <ul className="space-y-1">
            {overview.topUsers.map((entry) => (
              <li
                key={entry.userId}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="min-w-0 truncate text-zinc-200">
                  {entry.username}{' '}
                  <span className="tabular-nums text-zinc-500">
                    {entry.calls}
                  </span>
                </span>
                <Button
                  variant="secondary"
                  aria-label={t(
                    entry.blocked
                      ? 'admin.ai.unblockUser'
                      : 'admin.ai.blockUser',
                    { name: entry.username },
                  )}
                  onClick={() => void block(entry.userId, !entry.blocked)}
                >
                  {entry.blocked ? t('admin.ai.unblock') : t('admin.ai.block')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmSwitch !== null}
        title={t(confirmSwitch ? 'admin.ai.turnOn' : 'admin.ai.turnOff')}
        description={t(
          confirmSwitch ? 'admin.ai.turnOnPrompt' : 'admin.ai.turnOffPrompt',
        )}
        confirmLabel={t(confirmSwitch ? 'admin.ai.turnOn' : 'admin.ai.turnOff')}
        destructive={confirmSwitch === false}
        busy={saveConfig.isPending}
        onClose={() => setConfirmSwitch(null)}
        onConfirm={() => {
          const next = confirmSwitch === true
          setConfirmSwitch(null)
          void save(
            { enabled: next },
            t(next ? 'admin.ai.turnedOn' : 'admin.ai.turnedOff'),
          )
        }}
      />
    </Card>
  )
}

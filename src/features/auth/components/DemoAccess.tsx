import { Button } from '@/components/ui/Button'
import { useI18n } from '@/i18n'
import { demoAccount } from '@/lib/demo'

/** Shows the demo credentials and signs in with them. */
export function DemoAccess({
  busy,
  onEnter,
}: {
  busy: boolean
  onEnter: () => void
}) {
  const { t } = useI18n()
  if (!demoAccount) return null

  return (
    <section
      aria-labelledby="demo-title"
      className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-400"
    >
      <h2 id="demo-title" className="font-semibold text-white">
        {t('demo.title')}
      </h2>
      <p className="mt-1">{t('demo.loginHint')}</p>
      <dl className="my-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt>{t('auth.emailLabel')}</dt>
        <dd className="break-all text-zinc-200">{demoAccount.email}</dd>
        <dt>{t('auth.passwordLabel')}</dt>
        <dd className="break-all text-zinc-200">{demoAccount.password}</dd>
      </dl>
      <Button
        variant="secondary"
        className="w-full"
        disabled={busy}
        onClick={onEnter}
      >
        {t('demo.enter')}
      </Button>
    </section>
  )
}

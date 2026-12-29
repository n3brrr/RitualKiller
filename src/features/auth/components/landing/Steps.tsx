import { useI18n, type TranslationKey } from '@/i18n'

const STEPS: Array<{ title: TranslationKey; detail: TranslationKey }> = [
  {
    title: 'landing.start.account',
    detail: 'landing.start.accountDetail',
  },
  { title: 'landing.start.habit', detail: 'landing.start.habitDetail' },
  { title: 'landing.start.mark', detail: 'landing.start.markDetail' },
]

/** Names the visitor's problem and how little it takes to start. */
export function Steps() {
  const { t } = useI18n()
  return (
    <section className="border-t border-zinc-900">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-balance font-display text-2xl font-semibold leading-tight text-white md:text-3xl md:leading-9">
          {t('landing.start.title')}
        </h2>
        <p className="mt-3 max-w-xl text-zinc-400">{t('landing.start.copy')}</p>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                aria-hidden="true"
                className="font-semibold tabular-nums text-ritual-accent"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="font-semibold text-white">{t(step.title)}</h3>
                <p className="mt-1 text-zinc-400">{t(step.detail)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

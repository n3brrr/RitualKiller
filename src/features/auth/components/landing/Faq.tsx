import { ChevronDown } from 'lucide-react'
import { useI18n, type TranslationKey } from '@/i18n'

/**
 * Every answer describes what the app does today. Deleting the account is left
 * out until it has been checked in production (docs/diagnostico-web.md, 25).
 */
const QUESTIONS: Array<{ question: TranslationKey; answer: TranslationKey }> = [
  { question: 'landing.faq.price', answer: 'landing.faq.priceAnswer' },
  { question: 'landing.faq.install', answer: 'landing.faq.installAnswer' },
  { question: 'landing.faq.miss', answer: 'landing.faq.missAnswer' },
  { question: 'landing.faq.privacy', answer: 'landing.faq.privacyAnswer' },
  { question: 'landing.faq.export', answer: 'landing.faq.exportAnswer' },
  { question: 'landing.faq.author', answer: 'landing.faq.authorAnswer' },
]

export function Faq() {
  const { t } = useI18n()
  return (
    <section className="border-t border-zinc-900">
      <div className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="font-display text-2xl font-semibold leading-tight text-white md:text-3xl md:leading-9">
          {t('landing.faq.title')}
        </h2>
        <div className="mt-6 divide-y divide-zinc-800">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-white [&::-webkit-details-marker]:hidden">
                {t(question)}
                <ChevronDown
                  size={18}
                  className="shrink-0 text-zinc-400 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="pb-5 text-zinc-400">{t(answer)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Flame,
  FlaskConical,
  Lock,
  Skull,
} from 'lucide-react'
import { useI18n, type TranslationKey } from '@/i18n'
import { buttonClass } from '@/components/ui/buttonClass'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { Faq } from '@/features/auth/components/landing/Faq'
import { Steps } from '@/features/auth/components/landing/Steps'

const SOURCE_URL = 'https://github.com/n3brrr/RitualKiller'

function CTA() {
  const { t } = useI18n()
  return (
    <Link
      to="/login?mode=signup"
      className={buttonClass('primary', 'min-h-12 px-6')}
    >
      {t('landing.cta')}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  )
}

/** Invented data, said out loud so it never passes for real activity. */
function Example({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  return (
    <div
      aria-hidden="true"
      className="rounded-xl border border-zinc-800 bg-zinc-950 p-4"
    >
      <p className="mb-3 text-xs text-zinc-400">{t('landing.example')}</p>
      {children}
    </div>
  )
}

/** One of the two things the product is about. */
function Feature({
  title,
  copy,
  children,
}: {
  title: string
  copy: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col">
      <h2 className="font-display text-2xl font-semibold leading-tight text-white md:text-3xl md:leading-9">
        {title}
      </h2>
      <p className="mb-6 mt-3 max-w-md flex-1 text-zinc-400">{copy}</p>
      <Example>{children}</Example>
    </section>
  )
}

function Extra({
  title,
  copy,
  children,
}: {
  title: string
  copy: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      <p className="mb-4 mt-2 flex-1 text-sm text-zinc-400">{copy}</p>
      <Example>{children}</Example>
    </section>
  )
}

/**
 * Rewards a daily ritual can really have: 10, 25 or 50 by difficulty, plus 10
 * for continuing a streak. The rule lives in SQL (`ritual_base_reward` and
 * `complete_ritual`), so change these numbers with it.
 */
const RITUALS: Array<{
  titleKey: TranslationKey
  reward: number
  done: boolean
}> = [
  { titleKey: 'landing.ritual.meditate', reward: 10, done: true },
  { titleKey: 'landing.ritual.read', reward: 10, done: true },
  { titleKey: 'landing.ritual.train', reward: 25, done: false },
]
const DONE = RITUALS.filter((ritual) => ritual.done)
const BASE = DONE.reduce((sum, ritual) => sum + ritual.reward, 0)
const BONUS = DONE.length * 10

/** Five rows of a made-up history, steadier towards the end. */
const HEATMAP = Array.from({ length: 70 }, (_, index) => {
  const roll = (index * 11 + 3) % 13
  // Early days are patchy; later ones rarely stay empty.
  if (roll < (index < 28 ? 7 : 2)) return 0
  return 1 + (roll % 3)
})

const HEATMAP_STYLES = [
  'bg-zinc-900',
  'bg-ritual-accent/20',
  'bg-ritual-accent/40',
  'bg-ritual-accent/70',
]

export default function LandingPage() {
  // Load the next screen early, so the button answers at once on slow networks.
  // If it fails, the route loads it again on the way in.
  useEffect(() => {
    import('./LoginPage').catch(() => undefined)
  }, [])

  const { t, locale } = useI18n()

  return (
    <div className="min-h-screen overflow-x-hidden bg-ritual-black text-zinc-100">
      <header className="safe-pt fixed inset-x-0 top-0 z-50 border-b border-zinc-900 bg-ritual-dark/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link
            to="/"
            className="flex items-center gap-2 font-display text-sm font-semibold text-white"
          >
            <Skull
              size={18}
              className="text-ritual-accent"
              aria-hidden="true"
            />
            RitualKiller
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link to="/login" className={buttonClass('secondary')}>
              {t('landing.enter')}
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl animate-fade-in px-5 pb-16 pt-28 md:pb-24 md:pt-32">
          <h1 className="max-w-4xl font-display text-4xl font-semibold leading-[1.05] text-white sm:text-5xl sm:leading-none md:text-6xl">
            {t('landing.headline')}
            <span className="mt-2 block text-ritual-accent">
              {t('landing.headlineAccent')}
            </span>
          </h1>
          <div className="mt-6 flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <p className="max-w-xl text-lg leading-relaxed text-zinc-400">
              {t('landing.intro')}
            </p>
            <div className="max-w-xs">
              <CTA />
              <p className="mt-3 text-sm text-zinc-400">
                {t('landing.ctaNote')}
              </p>
            </div>
          </div>

          <picture>
            <source
              media="(max-width: 767px)"
              srcSet={`/landing/altar-${locale}-mobile.jpg`}
              width={780}
              height={1200}
            />
            <img
              src={`/landing/altar-${locale}-desktop.jpg`}
              alt={t('landing.hero.alt')}
              width={1920}
              height={1245}
              className="mt-10 h-auto w-full rounded-xl border border-zinc-800"
            />
          </picture>
        </section>

        <Steps />

        <div className="border-t border-zinc-900">
          <div className="mx-auto grid max-w-6xl gap-16 px-5 py-16 md:grid-cols-2 md:gap-10 md:py-24">
            <Feature
              title={t('landing.rituals.title')}
              copy={t('landing.rituals.copy')}
            >
              <ul className="space-y-2">
                {RITUALS.map((ritual) => (
                  <li
                    key={ritual.titleKey}
                    className="flex items-center gap-3 rounded-lg border border-zinc-800 p-3"
                  >
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                        ritual.done
                          ? 'border-ritual-accent bg-ritual-accent text-black'
                          : 'border-zinc-700'
                      }`}
                    >
                      {ritual.done && <Check size={16} />}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate text-sm ${
                        ritual.done
                          ? 'text-zinc-400 line-through'
                          : 'text-white'
                      }`}
                    >
                      {t(ritual.titleKey)}
                    </span>
                    <span className="text-xs tabular-nums text-zinc-400">
                      +{ritual.reward}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-2 text-sm">
                <p className="flex items-center gap-2 text-orange-400">
                  <Flame size={16} /> {t('landing.bestStreak')}
                </p>
                <p className="text-xs tabular-nums text-zinc-400">
                  {t('landing.rituals.essenceToday', {
                    total: BASE + BONUS,
                    base: BASE,
                    bonus: BONUS,
                  })}
                </p>
              </div>
            </Feature>

            <Feature
              title={t('landing.analytics.title')}
              copy={t('landing.analytics.copy')}
            >
              <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1">
                {HEATMAP.map((level, index) => (
                  <span
                    key={index}
                    className={`aspect-square rounded-xs ${HEATMAP_STYLES[level]}`}
                  />
                ))}
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <div className="flex items-center gap-2 rounded-lg border border-zinc-800 p-3">
                  <Flame size={18} className="shrink-0 text-white" />
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {t('achievement.ach-streak-7.name')}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {t('notifications.achievementTitle')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-zinc-800 p-3">
                  <Lock size={18} className="shrink-0 text-zinc-500" />
                  <div>
                    <p className="text-xs font-semibold text-zinc-400">
                      {t('achievement.ach-streak-30.name')}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {t('landing.analytics.lockedDetail')}
                    </p>
                  </div>
                </div>
              </div>
            </Feature>
          </div>
        </div>

        <div className="border-t border-zinc-900">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-3 md:gap-6">
            <Extra
              title={t('landing.goals.title')}
              copy={t('landing.goals.copy')}
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-white">
                  {t('landing.goals.example')}
                </p>
                <span className="text-sm tabular-nums text-white">58%</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-900">
                <div className="h-full w-[58%] rounded-full bg-ritual-accent" />
              </div>
              <div className="mt-2 flex justify-between text-xs text-zinc-400">
                <span>{t('landing.goals.progress')}</span>
                <span>{t('landing.goals.due')}</span>
              </div>
            </Extra>

            <Extra
              title={t('landing.coven.title')}
              copy={t('landing.coven.copy')}
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 font-semibold text-zinc-200">
                  V
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-zinc-300">
                    <span className="block font-semibold text-white">Vex</span>
                    {t('landing.coven.post')}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {t('landing.coven.when')}
                  </p>
                </div>
              </div>
            </Extra>

            <Extra
              title={t('landing.market.title')}
              copy={t('landing.market.copy')}
            >
              <div className="flex items-start gap-3">
                <FlaskConical size={18} className="shrink-0 text-zinc-300" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">
                    {t('item.potion_oblivion.name')}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {t('landing.market.potion')}
                  </p>
                  <p className="mt-2 text-xs tabular-nums text-zinc-200">
                    {t('landing.market.price')}
                  </p>
                </div>
              </div>
            </Extra>
          </div>
        </div>

        <Faq />

        <section className="border-t border-zinc-900">
          <div className="mx-auto max-w-3xl px-5 py-20 text-center md:py-28">
            <Skull
              size={40}
              className="mx-auto text-ritual-accent"
              aria-hidden="true"
            />
            <h2 className="mt-5 font-display text-3xl font-semibold leading-tight text-white">
              {t('landing.close.title')}
            </h2>
            <p className="mx-auto mb-8 mt-3 max-w-xl text-zinc-400">
              {t('landing.final')}
            </p>
            <CTA />
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-900 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 text-xs text-zinc-400 sm:flex-row">
          <span>{t('landing.author')}</span>
          <a
            href={SOURCE_URL}
            className="inline-flex min-h-11 items-center hover:text-white"
          >
            {t('landing.source')}
          </a>
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center hover:text-white"
          >
            {t('landing.enter')}
          </Link>
        </div>
      </footer>
    </div>
  )
}

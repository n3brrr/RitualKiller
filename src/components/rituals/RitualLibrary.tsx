import { useMemo, useState } from 'react'
import { Plus, Search, Star } from 'lucide-react'
import {
  filterTemplates,
  RITUAL_LIBRARY,
  templateText,
  type RitualCategory,
  type RitualTemplate,
} from '@/data/ritualLibrary'
import { ritualReward } from '@/utils/rewards'
import { DIFFICULTY_STYLES } from '@/data/difficulty'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { INPUT_CLASS } from '@/components/ui/inputClass'
import type { Difficulty } from '@/types'
import {
  difficultyKeys,
  frequencyKeys,
  useI18n,
  type TranslationKey,
} from '@/i18n'

interface RitualLibraryProps {
  onImport: (template: RitualTemplate) => Promise<void> | void
  /** Lower-cased titles of the user's active rituals, to avoid duplicates. */
  existingTitles: Set<string>
}

const CATEGORIES: Array<{ value: RitualCategory; labelKey: TranslationKey }> = [
  { value: 'health', labelKey: 'library.category.health' },
  { value: 'productivity', labelKey: 'library.category.productivity' },
  { value: 'mental', labelKey: 'library.category.mental' },
  { value: 'physical', labelKey: 'library.category.physical' },
  { value: 'learning', labelKey: 'library.category.learning' },
  { value: 'creativity', labelKey: 'library.category.creativity' },
  { value: 'social', labelKey: 'library.category.social' },
  { value: 'spiritual', labelKey: 'library.category.spiritual' },
]

const DIFFICULTIES: Difficulty[] = ['novice', 'adept', 'master']

export function RitualLibrary({
  onImport,
  existingTitles,
}: RitualLibraryProps) {
  const { t } = useI18n()
  const [searchQuery, setSearchQuery] = useState('')
  const [category, setCategory] = useState<RitualCategory | 'all'>('all')
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all')
  const [popularOnly, setPopularOnly] = useState(false)
  const [importingId, setImportingId] = useState<string | null>(null)

  const filtered = useMemo(
    () =>
      filterTemplates(
        RITUAL_LIBRARY,
        { query: searchQuery, popularOnly, category, difficulty },
        t,
      ),
    [searchQuery, category, difficulty, popularOnly, t],
  )

  const handleImport = async (template: RitualTemplate) => {
    setImportingId(template.id)
    try {
      await onImport(template)
    } finally {
      setImportingId(null)
    }
  }

  return (
    <section className="space-y-4" aria-label={t('library.label')}>
      <div>
        <h2 className="text-xl font-semibold">{t('library.title')}</h2>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            size={18}
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t('library.searchPlaceholder')}
            aria-label={t('library.searchLabel')}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPopularOnly((value) => !value)}
            aria-pressed={popularOnly}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-xs ${
              popularOnly
                ? 'border-ritual-accent bg-ritual-accent/10 text-ritual-accent'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            <Star size={16} aria-hidden="true" /> {t('library.popular')}
          </button>

          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as RitualCategory | 'all')
            }
            aria-label={t('library.categoryLabel')}
            className={`${INPUT_CLASS} flex-1`}
          >
            <option value="all">{t('library.categoryAll')}</option>
            {CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>

          <select
            value={difficulty}
            onChange={(event) =>
              setDifficulty(event.target.value as Difficulty | 'all')
            }
            aria-label={t('library.difficultyLabel')}
            className={`${INPUT_CLASS} flex-1`}
          >
            <option value="all">{t('library.difficultyAll')}</option>
            {DIFFICULTIES.map((value) => (
              <option key={value} value={value}>
                {t(difficultyKeys[value])}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {filtered.map((template) => {
          const { title, description } = templateText(template, t)
          const added = existingTitles.has(title.toLowerCase())
          return (
            <Card as="article" key={template.id} className="flex flex-col">
              <div className="mb-2 flex items-start justify-between gap-2">
                <h3 className="font-semibold text-white">{title}</h3>
                {template.popular && (
                  <Star
                    className="shrink-0 text-zinc-400"
                    size={16}
                    aria-label={t('library.popularMark')}
                  />
                )}
              </div>
              <p className="mb-3 flex-1 text-sm text-zinc-400">{description}</p>

              <div className="mb-3 flex flex-wrap gap-3 text-xs text-zinc-400">
                <span className={DIFFICULTY_STYLES[template.difficulty]}>
                  {t(difficultyKeys[template.difficulty])}
                </span>
                <span>{t(frequencyKeys[template.frequency])}</span>
                <span className="tabular-nums">
                  +{ritualReward(template.difficulty, template.frequency)}{' '}
                  {t('dashboard.essenceUnit')}
                </span>
              </div>

              <Button
                variant="secondary"
                onClick={() => void handleImport(template)}
                disabled={added || importingId === template.id}
              >
                <Plus size={16} aria-hidden="true" />
                {added
                  ? t('library.alreadyAdded')
                  : importingId === template.id
                    ? t('library.adding')
                    : t('library.add')}
              </Button>
            </Card>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-zinc-400">
          {t('library.empty')}
        </p>
      )}
    </section>
  )
}

export default RitualLibrary

import { useState, useRef } from 'react'
import { Calendar, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useGoals } from '@/hooks/useGoals'
import { useRituals } from '@/hooks/useRituals'
import { useI18n } from '@/i18n'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { errorMessage } from '@/lib/errors'
import { addDays, daysUntil, toDateKey } from '@/utils/dates'
import Loading from '@/components/animations/Loading'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { AiGoalPlan } from '@/components/oracle/AiGoalPlan'
import type { GoalPlan } from '@/services/ai'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/Input'
import { INPUT_CLASS } from '@/components/ui/inputClass'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/hooks/useToast'

function emptyForm() {
  return {
    title: '',
    description: '',
    targetDate: toDateKey(addDays(new Date(), 30)),
    targetValue: 30,
    ritualIds: [] as string[],
  }
}

export default function GoalsPage() {
  const { goals, isLoading, error, refetch, saveGoal, isSaving, removeGoal } =
    useGoals()
  const { rituals, createRitual } = useRituals()
  const { user } = useAuth()
  const { t, tn, locale } = useI18n()
  const toast = useToast()

  const planRitualIds = useRef(new WeakMap<object, string>())
  // Changes every time the form is opened or closed.
  const formSession = useRef(0)
  const [showCreator, setShowCreator] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string
    title: string
  } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)

  if (isLoading) return <Loading />
  if (error) {
    return (
      <ErrorState
        title={t('goals.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  const openCreator = () => {
    formSession.current += 1
    setEditingId(null)
    setForm(emptyForm())
    setFormError(null)
    setShowCreator(true)
  }

  const openEditor = (goal: (typeof goals)[number]) => {
    formSession.current += 1
    setEditingId(goal.id)
    setForm({
      title: goal.title,
      description: goal.description,
      targetDate: goal.target_date,
      targetValue: goal.target_value,
      ritualIds: goal.ritual_ids,
    })
    setFormError(null)
    setShowCreator(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeForm = () => {
    formSession.current += 1
    setShowCreator(false)
    setEditingId(null)
    setForm(emptyForm())
  }

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    if (form.title.trim().length < 2) {
      setFormError(t('goals.titleRequired'))
      return
    }
    if (!form.targetDate) {
      setFormError(t('goals.dateRequired'))
      return
    }

    try {
      await saveGoal({
        id: editingId,
        input: {
          title: form.title,
          description: form.description,
          targetDate: form.targetDate,
          targetValue: Math.max(1, form.targetValue),
          ritualIds: form.ritualIds,
        },
      })
      closeForm()
    } catch (createError) {
      setFormError(errorMessage(createError, t))
    }
  }

  const canUseMaster =
    Boolean(user?.isAdmin) ||
    Boolean(user?.inventory.includes('binding_contract'))

  // Creates the proposed rituals (the user clicked "Apply plan") and fills in
  // the goal form. The goal itself is only saved when the user submits it.
  // Already created rituals are remembered, so retrying after a failure halfway
  // does not create them twice.
  const applyPlan = async (plan: GoalPlan) => {
    const session = formSession.current
    const ids: string[] = []
    for (const ritual of plan.rituals) {
      const existing = planRitualIds.current.get(ritual)
      if (existing) {
        ids.push(existing)
        continue
      }
      const created = await createRitual({
        title: ritual.title,
        description: ritual.description,
        difficulty: ritual.difficulty,
        frequency: 'daily',
      })
      planRitualIds.current.set(ritual, created.id)
      ids.push(created.id)
    }
    // Another goal may have been opened meanwhile: do not write over it.
    if (session !== formSession.current) {
      toast.success(tn('goals.planNotFilled', ids.length))
      return
    }
    setForm({
      title: plan.title,
      description: plan.description,
      targetDate: toDateKey(addDays(new Date(), plan.days)),
      targetValue: plan.targetValue,
      ritualIds: ids,
    })
    toast.success(tn('goals.planApplied', ids.length))
  }

  const toggleRitual = (id: string) => {
    setForm((current) => ({
      ...current,
      ritualIds: current.ritualIds.includes(id)
        ? current.ritualIds.filter((item) => item !== id)
        : [...current.ritualIds, id],
    }))
  }

  const handleDelete = (id: string, title: string) => {
    setDeleteTarget({ id, title })
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setFormError(null)
    setDeleting(true)
    try {
      await removeGoal(deleteTarget.id)
    } catch (deleteError) {
      toast.error(errorMessage(deleteError, t))
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('goals.title')}
        actions={
          <Button
            onClick={() => (showCreator ? closeForm() : openCreator())}
            aria-expanded={showCreator}
          >
            <Plus size={16} aria-hidden="true" />
            {showCreator ? t('common.close') : t('goals.new')}
          </Button>
        }
      />

      {showCreator && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
        >
          <h2 className="text-lg font-semibold text-white">
            {editingId ? t('goals.editTitle') : t('goals.new')}
          </h2>
          {formError && <Alert tone="error">{formError}</Alert>}
          {!editingId && (
            <AiGoalPlan
              existingTitles={rituals.map((ritual) => ritual.title)}
              allowMaster={canUseMaster}
              onApply={applyPlan}
            />
          )}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-400">
              {t('goals.titleLabel')}
            </span>
            <Input
              type="text"
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              maxLength={120}
              required
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-400">
              {t('goals.description')}
            </span>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              maxLength={500}
              rows={2}
              className={`${INPUT_CLASS} py-2`}
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-400">
                {t('goals.targetDate')}
              </span>
              <Input
                type="date"
                value={form.targetDate}
                min={editingId ? undefined : toDateKey()}
                onChange={(event) =>
                  setForm({ ...form, targetDate: event.target.value })
                }
                required
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-400">
                {t('goals.targetValue')}
              </span>
              <Input
                type="number"
                min={1}
                max={10000}
                value={form.targetValue}
                onChange={(event) =>
                  setForm({
                    ...form,
                    targetValue: Math.max(1, Number(event.target.value)),
                  })
                }
              />
            </label>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-zinc-400">
              {t('goals.linked')}
            </legend>
            <p className="mb-2 text-xs text-zinc-400">
              {t('goals.ritualsHint')}
            </p>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-zinc-800 p-2">
              {rituals.length === 0 && (
                <p className="p-2 text-sm text-zinc-400">
                  {t('goals.noRituals')}
                </p>
              )}
              {rituals.map((ritual) => (
                <label
                  key={ritual.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-zinc-900"
                >
                  <input
                    type="checkbox"
                    checked={form.ritualIds.includes(ritual.id)}
                    onChange={() => toggleRitual(ritual.id)}
                    className="h-4 w-4 accent-ritual-accent"
                  />
                  <span className="text-sm text-zinc-300">{ritual.title}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <Button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto"
          >
            {isSaving
              ? t('common.saving')
              : editingId
                ? t('common.save')
                : t('common.create')}
          </Button>
        </form>
      )}

      {goals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
          <Target
            className="mx-auto mb-3 text-zinc-500"
            size={40}
            aria-hidden="true"
          />
          <p>{t('goals.empty')}</p>
          {!showCreator && (
            <Button onClick={openCreator} className="mt-4">
              <Plus size={16} aria-hidden="true" /> {t('goals.new')}
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {goals.map((goal) => {
            const progress = Math.min(goal.progress, goal.target_value)
            const percent = Math.min(
              100,
              Math.round((progress / goal.target_value) * 100),
            )
            const remaining = daysUntil(goal.target_date)
            const targetDate = new Date(
              `${goal.target_date}T00:00:00`,
            ).toLocaleDateString(locale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })

            return (
              <Card as="article" key={goal.id}>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-white">
                      {goal.title}
                    </h2>
                    {goal.description && (
                      <p className="mt-1 text-sm text-zinc-400">
                        {goal.description}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0">
                    <IconButton
                      label={t('goals.editLabel', { name: goal.title })}
                      onClick={() => openEditor(goal)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={`${t('common.delete')} ${goal.title}`}
                      tone="danger"
                      onClick={() => handleDelete(goal.id, goal.title)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>

                <div className="mb-1 flex justify-between text-xs text-zinc-400">
                  <span>
                    {progress} / {goal.target_value}
                  </span>
                  <span>{percent}%</span>
                </div>
                <ProgressBar
                  label={t('goals.progressLabel', { name: goal.title })}
                  value={progress}
                  max={goal.target_value}
                  className="h-2"
                />

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar size={16} aria-hidden="true" /> {targetDate}
                  </span>
                  <span className={remaining < 0 ? 'text-red-400' : ''}>
                    {remaining >= 0
                      ? tn('goals.daysLeft', remaining)
                      : tn('goals.daysOverdue', Math.abs(remaining))}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Target size={16} aria-hidden="true" />{' '}
                    {goal.ritual_ids.length === 0
                      ? t('goals.ritualsHint')
                      : tn('goals.linkedRituals', goal.ritual_ids.length)}
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('goals.deleteTitle')}
        description={t('goals.deleteConfirm', {
          name: deleteTarget?.title ?? '',
        })}
        confirmLabel={t('common.delete')}
        destructive
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

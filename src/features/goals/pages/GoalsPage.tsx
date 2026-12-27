import { useState, useRef } from 'react'
import { Plus, Target } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useGoals } from '@/hooks/useGoals'
import { useRituals } from '@/hooks/useRituals'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { addDays, toDateKey } from '@/utils/dates'
import Loading from '@/components/animations/Loading'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { Button } from '@/components/ui/Button'
import type { GoalPlan } from '@/services/ai'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/hooks/useToast'
import type { Goal } from '@/types'
import { GoalCard } from '../components/GoalCard'
import { GoalFormPanel } from '../components/GoalFormPanel'
import { emptyForm } from '../goalForm'

export default function GoalsPage() {
  const { goals, isLoading, error, refetch, saveGoal, isSaving, removeGoal } =
    useGoals()
  const { rituals, createRitual } = useRituals()
  const { user } = useAuth()
  const { t, tn } = useI18n()
  const toast = useToast()

  const planRitualIds = useRef(new WeakMap<object, string>())
  // Changes every time the form is opened or closed.
  const formSession = useRef(0)
  const [showCreator, setShowCreator] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null)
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

  const openEditor = (goal: Goal) => {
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
        <GoalFormPanel
          form={form}
          setForm={setForm}
          editing={editingId !== null}
          error={formError}
          saving={isSaving}
          rituals={rituals}
          canUseMaster={canUseMaster}
          onApplyPlan={applyPlan}
          onSubmit={(event) => void handleCreate(event)}
        />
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
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={openEditor}
              onDelete={setDeleteTarget}
            />
          ))}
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

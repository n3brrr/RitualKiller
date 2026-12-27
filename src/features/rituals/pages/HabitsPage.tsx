import { useState } from 'react'
import { BookOpen, Plus, X } from 'lucide-react'
import RitualLibrary from '@/components/rituals/RitualLibrary'
import Loading from '@/components/animations/Loading'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/ErrorState'
import { useAuth } from '@/features/auth/useAuth'
import { useRituals } from '@/hooks/useRituals'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import type { Ritual } from '@/types'
import { isCompletedIn } from '@/utils/analytics'
import { addDays, toDateKey } from '@/utils/dates'
import { validateRitual } from '@/utils/validation'
import { ArchivedRituals } from '../components/ArchivedRituals'
import { RitualFormCard } from '../components/RitualFormCard'
import { RitualList } from '../components/RitualList'
import { EMPTY_FORM, type RitualForm } from '../ritualForm'
import { useRitualActions } from '../useRitualActions'

export default function HabitsPage() {
  const { user } = useAuth()
  const {
    rituals,
    archivedRituals,
    todayDate,
    completionIndex,
    isLoading,
    error,
    refetch,
    createRitual,
    isCreating,
    updateRitual,
    isUpdating,
    archiveRitual,
    restoreRitual,
    completeRitual,
    completeYesterday,
    undoRitual,
    isPending,
  } = useRituals()
  const { t, tn } = useI18n()
  const toast = useToast()

  const [showCreator, setShowCreator] = useState(false)
  const [showLibrary, setShowLibrary] = useState(false)
  const [editTarget, setEditTarget] = useState<Ritual | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Ritual | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<RitualForm>(EMPTY_FORM)

  const isDone = (ritual: Ritual) =>
    isCompletedIn(completionIndex, ritual, todayDate)
  const { handleImport, handleToggle, handleMarkYesterday, handleRestore } =
    useRitualActions(
      {
        createRitual,
        restoreRitual,
        completeRitual,
        completeYesterday,
        undoRitual,
      },
      isDone,
    )

  if (!user) return null
  if (isLoading) return <Loading />
  if (error) {
    return (
      <ErrorState
        title={t('habits.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  // Master rituals require the Binding Contract (enforced again by the database);
  // an existing master ritual can keep its difficulty while being edited.
  const canUseMaster =
    user.isAdmin ||
    user.inventory.includes('binding_contract') ||
    editTarget?.difficulty === 'master'
  const existingTitles = new Set(
    rituals.map((ritual) => ritual.title.toLowerCase()),
  )
  const yesterdayKey = toDateKey(addDays(todayDate, -1))
  // Only daily rituals that already existed yesterday and have no log for it.
  // The server validates the date again (today or yesterday only).
  const canMarkYesterday = (ritual: Ritual) =>
    ritual.frequency === 'daily' &&
    toDateKey(new Date(ritual.created_at)) <= yesterdayKey &&
    !completionIndex.get(ritual.id)?.has(yesterdayKey)
  const pending = rituals.filter((ritual) => !isDone(ritual))
  const completed = rituals.filter(isDone)

  const openCreator = () => {
    setEditTarget(null)
    setForm(EMPTY_FORM)
    setShowCreator(true)
    setShowLibrary(false)
  }

  const openEditor = (ritual: Ritual) => {
    setEditTarget(ritual)
    setForm({
      title: ritual.title,
      description: ritual.description,
      difficulty: ritual.difficulty,
      frequency: ritual.frequency,
    })
    setShowCreator(true)
    setShowLibrary(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeForm = () => {
    setShowCreator(false)
    setEditTarget(null)
    setForm(EMPTY_FORM)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setMessage(null)
    const validation = validateRitual(form)
    if (!validation.valid) {
      setMessage(t(validation.messageKey ?? 'habits.invalid'))
      return
    }

    try {
      if (editTarget) {
        await updateRitual({ id: editTarget.id, input: form })
        toast.success(t('habits.updated'))
      } else {
        await createRitual(form)
      }
      closeForm()
    } catch (saveError) {
      setMessage(errorMessage(saveError, t))
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await archiveRitual(deleteTarget.id)
    } catch (archiveError) {
      toast.error(errorMessage(archiveError, t))
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  const listProps = {
    isDone,
    isPending,
    onToggle: (ritual: Ritual) => void handleToggle(ritual),
    onEdit: openEditor,
    canMarkYesterday,
    onMarkYesterday: (ritual: Ritual) => void handleMarkYesterday(ritual),
    onDelete: (id: string) =>
      setDeleteTarget(rituals.find((ritual) => ritual.id === id) ?? null),
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('habits.title')}
        subtitle={t('habits.summary', {
          pending: tn('habits.pendingCount', pending.length),
          completed: tn('habits.completedCount', completed.length),
        })}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setShowLibrary((value) => !value)
                closeForm()
              }}
              aria-pressed={showLibrary}
              className="flex-1 sm:flex-none"
            >
              <BookOpen size={16} aria-hidden="true" /> {t('habits.library')}
            </Button>
            <Button
              onClick={() => (showCreator ? closeForm() : openCreator())}
              aria-expanded={showCreator}
              className="flex-1 sm:flex-none"
            >
              {showCreator ? (
                <X size={16} aria-hidden="true" />
              ) : (
                <Plus size={16} aria-hidden="true" />
              )}
              {showCreator ? t('common.close') : t('habits.new')}
            </Button>
          </>
        }
      />

      {showLibrary && (
        <RitualLibrary
          onImport={handleImport}
          existingTitles={existingTitles}
        />
      )}

      {showCreator && (
        <RitualFormCard
          form={form}
          editing={Boolean(editTarget)}
          error={message}
          saving={isCreating || isUpdating}
          canUseMaster={canUseMaster}
          onChange={setForm}
          onSubmit={(event) => void handleSubmit(event)}
        />
      )}

      <RitualList
        title={t('habits.pending')}
        empty={
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {rituals.length === 0
                ? t('habits.emptyGrimoire')
                : t('habits.empty')}
            </span>
            {rituals.length === 0 && !showCreator && (
              <Button onClick={openCreator}>
                <Plus size={16} aria-hidden="true" /> {t('habits.new')}
              </Button>
            )}
          </div>
        }
        rituals={pending}
        {...listProps}
      />

      {completed.length > 0 && (
        <RitualList
          title={t('habits.completed')}
          empty=""
          rituals={completed}
          {...listProps}
        />
      )}

      <ArchivedRituals
        rituals={archivedRituals}
        onRestore={(ritual) => void handleRestore(ritual)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('habits.deleteTitle')}
        description={t('habits.archivePrompt', {
          name: deleteTarget?.title ?? '',
        })}
        confirmLabel={t('habits.archive')}
        destructive
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

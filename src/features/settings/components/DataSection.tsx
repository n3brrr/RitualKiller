import { useRef } from 'react'
import { Download, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useRituals } from '@/hooks/useRituals'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { AppError, errorMessage } from '@/lib/errors'
import { ritualService } from '@/services/ritualService'
import type { User } from '@/types'
import { csvLabels } from '@/utils/csvLabels'
import { toDateKey } from '@/utils/dates'
import {
  downloadFile,
  exportData,
  exportToCSV,
  importData,
} from '@/utils/exportImport'
import { BACKUP_LIMITS } from '@/utils/validation'

/** Export and import of the ritual history. */
export function DataSection({
  user,
  busy,
  setBusy,
}: {
  user: User
  /** One operation at a time across the page. */
  busy: boolean
  setBusy: (busy: boolean) => void
}) {
  const { rituals, archivedRituals, importBackup } = useRituals()
  const { t } = useI18n()
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const fail = (error: unknown) => toast.error(errorMessage(error, t))

  // Exports read the full history page by page (the UI only keeps a window)
  // and include archived rituals so every log keeps its title.
  const handleExport = async (format: 'json' | 'csv') => {
    toast.show(t('settings.exporting'))
    setBusy(true)
    try {
      const allRituals = [...rituals, ...archivedRituals]
      const allLogs = await ritualService.listAllLogs(user.id)
      const stamp = toDateKey()
      if (format === 'json') {
        downloadFile(
          exportData(allRituals, allLogs),
          `ritualkiller-backup-${stamp}.json`,
          'application/json',
        )
      } else {
        downloadFile(
          exportToCSV(allRituals, allLogs, csvLabels(t)),
          `ritualkiller-backup-${stamp}.csv`,
          'text/csv;charset=utf-8',
        )
      }
    } catch (exportError) {
      fail(exportError)
    } finally {
      setBusy(false)
    }
  }

  const handleImport = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      if (file.size > BACKUP_LIMITS.bytes)
        throw new AppError('settings.backupTooLarge')
      const backup = importData(await file.text())
      if (!backup) throw new AppError('settings.invalidBackup')
      const result = await importBackup(backup)
      toast.show(
        t('settings.importSummary', {
          rituals: result.rituals,
          reused: result.reused,
          logs: result.logs,
          skipped: result.skipped,
        }),
        { tone: 'success', duration: 10000 },
      )
    } catch (importError) {
      fail(importError)
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <Card as="section">
      <h2 className="mb-4 text-sm font-semibold text-zinc-300">
        {t('settings.data')}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button
          variant="secondary"
          onClick={() => void handleExport('json')}
          disabled={busy}
        >
          <Download size={16} aria-hidden="true" /> {t('settings.exportJson')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void handleExport('csv')}
          disabled={busy}
        >
          <Download size={16} aria-hidden="true" /> {t('settings.exportCsv')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => fileInput.current?.click()}
          disabled={busy}
        >
          <Upload size={16} aria-hidden="true" /> {t('settings.importJson')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label={t('settings.importJson')}
          onChange={(event) => void handleImport(event.target.files?.[0])}
          className="sr-only"
          tabIndex={-1}
        />
      </div>
    </Card>
  )
}

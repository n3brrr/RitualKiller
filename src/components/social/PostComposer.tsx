import { Send } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { INPUT_CLASS } from '@/components/ui/inputClass'
import { useI18n } from '@/i18n'

/** Form to write a new post. The parent keeps the draft while the feed reloads. */
export function PostComposer({
  content,
  error,
  posting,
  onChange,
  onSubmit,
}: {
  content: string
  error: string | null
  posting: boolean
  onChange: (content: string) => void
  onSubmit: (event: React.FormEvent) => void
}) {
  const { t } = useI18n()
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-zinc-800 bg-zinc-950 p-4"
    >
      {error && (
        <div className="mb-3">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <label htmlFor="post-content" className="sr-only">
        {t('social.placeholder')}
      </label>
      <textarea
        id="post-content"
        value={content}
        onChange={(event) => onChange(event.target.value)}
        maxLength={500}
        rows={3}
        placeholder={t('social.placeholder')}
        aria-describedby="post-content-count"
        className={`${INPUT_CLASS} resize-none py-2`}
      />
      <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
        <span id="post-content-count">{content.length}/500</span>
        <Button type="submit" disabled={posting || content.trim().length === 0}>
          <Send size={16} aria-hidden="true" />
          {posting ? t('common.saving') : t('social.post')}
        </Button>
      </div>
    </form>
  )
}

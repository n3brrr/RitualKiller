import { Link } from 'react-router-dom'
import { Send, Trash2 } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/Input'
import { useI18n } from '@/i18n'
import type { Comment, SocialPost, User } from '@/types'

/** Comments of a post and, unless suspended, the form to add one. */
export function PostComments({
  post,
  user,
  suspended,
  draft,
  onDraft,
  onSubmit,
  onDelete,
}: {
  post: SocialPost
  user: User
  suspended: boolean
  draft: string
  onDraft: (draft: string) => void
  onSubmit: () => void
  onDelete: (comment: Comment) => void
}) {
  const { t } = useI18n()
  return (
    <div
      id={`comments-${post.id}`}
      className="mt-2 space-y-2 border-t border-zinc-900 pt-2"
    >
      {post.comments.length === 0 && (
        <p className="text-xs text-zinc-400">{t('social.noComments')}</p>
      )}
      {post.comments.map((comment) => (
        <div
          key={comment.id}
          className="flex items-start justify-between gap-2 rounded-lg bg-zinc-900/60 p-2 text-sm"
        >
          <p className="min-w-0 break-words">
            <Link
              to={`/app/profile/${encodeURIComponent(comment.author)}`}
              className="font-semibold text-zinc-300 hover:underline"
            >
              {comment.author}
            </Link>
            <span className="ml-2 text-zinc-400">{comment.content}</span>
          </p>
          {(comment.authorId === user.id || user.isAdmin) && (
            <IconButton
              label={t('social.deleteComment')}
              tone="danger"
              onClick={() => onDelete(comment)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </IconButton>
          )}
        </div>
      ))}

      {!suspended && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
          className="flex gap-2"
        >
          <Input
            type="text"
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            maxLength={500}
            placeholder={t('social.comment')}
            aria-label={t('social.comment')}
            className="flex-1"
          />
          <IconButton
            type="submit"
            label={t('social.sendComment')}
            className="border border-zinc-700"
          >
            <Send size={16} aria-hidden="true" />
          </IconButton>
        </form>
      )}
    </div>
  )
}

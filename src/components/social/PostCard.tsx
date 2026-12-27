import { Link } from 'react-router-dom'
import {
  Flag,
  Heart,
  MessageCircle,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { useI18n } from '@/i18n'
import type { SocialPost } from '@/types'
import { formatDateTime } from '@/utils/dates'

/** A post with its actions; `children` are the comments, when open. */
export function PostCard({
  post,
  userId,
  suspended,
  isFollowing,
  followBusy,
  likeBusy,
  commentsOpen,
  onFollow,
  onLike,
  onToggleComments,
  onShare,
  onReport,
  onDelete,
  children,
}: {
  post: SocialPost
  userId: string
  suspended: boolean
  isFollowing: boolean
  followBusy: boolean
  likeBusy: boolean
  commentsOpen: boolean
  onFollow: () => void
  onLike: () => void
  onToggleComments: () => void
  onShare: () => void
  onReport: () => void
  onDelete: () => void
  children: React.ReactNode
}) {
  const { t, tn, locale } = useI18n()
  const isOwn = post.authorId === userId
  const profileUrl = `/app/profile/${encodeURIComponent(post.author)}`

  return (
    <li
      id={`post-${post.id}`}
      className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={profileUrl}
          className="flex min-w-0 items-center gap-2 rounded-lg"
        >
          <Avatar
            name={post.author}
            url={post.authorAvatar ?? null}
            size="sm"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white hover:underline">
              {post.author}
              {post.isSystem && (
                <span className="ml-2 text-xs text-zinc-400">
                  {t('social.system')}
                </span>
              )}
            </span>
            <span className="block text-xs text-zinc-400">
              {formatDateTime(post.createdAt, locale)}
            </span>
          </span>
        </Link>

        {!isOwn && !suspended && (
          <Button
            variant="secondary"
            onClick={onFollow}
            disabled={followBusy}
            aria-pressed={isFollowing}
            className="shrink-0"
          >
            {isFollowing ? (
              <UserCheck size={16} aria-hidden="true" />
            ) : (
              <UserPlus size={16} aria-hidden="true" />
            )}
            {isFollowing ? t('social.following') : t('social.follow')}
          </Button>
        )}
      </div>

      <p className="mt-3 whitespace-pre-wrap break-words text-sm text-zinc-200">
        {post.content}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-zinc-900 pt-2">
        <button
          type="button"
          onClick={onLike}
          disabled={likeBusy}
          aria-pressed={post.likedByMe}
          aria-label={tn('social.likesLabel', post.likes)}
          className={`inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-xs disabled:opacity-50 ${
            post.likedByMe
              ? 'text-red-400'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Heart
            size={16}
            fill={post.likedByMe ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          {post.likes}
        </button>

        <button
          type="button"
          onClick={onToggleComments}
          aria-expanded={commentsOpen}
          aria-controls={`comments-${post.id}`}
          aria-label={tn('social.commentsLabel', post.comments.length)}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-xs text-zinc-400 hover:text-zinc-200"
        >
          <MessageCircle size={16} aria-hidden="true" />
          {post.comments.length}
        </button>

        <IconButton label={t('social.copyLink')} onClick={onShare}>
          <Share2 size={16} aria-hidden="true" />
        </IconButton>

        {!isOwn && !suspended && (
          <IconButton label={t('social.report')} onClick={onReport}>
            <Flag size={16} aria-hidden="true" />
          </IconButton>
        )}

        {isOwn && (
          <IconButton
            label={t('social.delete')}
            tone="danger"
            onClick={onDelete}
          >
            <Trash2 size={16} aria-hidden="true" />
          </IconButton>
        )}
      </div>

      {children}
    </li>
  )
}

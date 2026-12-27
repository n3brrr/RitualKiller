import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Ban, Users } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useSocial } from '@/hooks/useSocial'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { adminService } from '@/services/adminService'
import type { FeedScope } from '@/services/socialService'
import Loading from '@/components/animations/Loading'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Alert } from '@/components/ui/Alert'
import { ErrorState } from '@/components/ui/ErrorState'
import { ReportDialog } from '@/components/ui/ReportDialog'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/hooks/useToast'
import type { Comment, SocialPost } from '@/types'
import { FeedTabs } from './FeedTabs'
import { PostCard } from './PostCard'
import { PostComments } from './PostComments'
import { PostComposer } from './PostComposer'

export function EnhancedSocial() {
  const { user } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  const toast = useToast()
  const [scope, setScope] = useState<FeedScope>('all')
  const {
    posts,
    following,
    isLoading,
    error,
    refetch,
    hasMore,
    loadMore,
    isLoadingMore,
    createPost,
    isPosting,
    toggleLike,
    addComment,
    deleteComment,
    toggleFollow,
    reportPost,
    deletePost,
  } = useSocial(scope)

  const [content, setContent] = useState('')
  const [postError, setPostError] = useState<string | null>(null)
  const [openComments, setOpenComments] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [reportTarget, setReportTarget] = useState<SocialPost | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<SocialPost | null>(null)
  const [commentTarget, setCommentTarget] = useState<Comment | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [pendingAction, setPendingAction] = useState<string | null>(null)

  // Shared links point to /app/social#post-<id>: scroll to the post once loaded.
  useEffect(() => {
    if (!location.hash.startsWith('#post-') || posts.length === 0) return
    document
      .getElementById(location.hash.slice(1))
      ?.scrollIntoView({ block: 'center' })
  }, [location.hash, posts.length])

  if (!user) return null
  if (isLoading) return <Loading />
  if (error) {
    return (
      <ErrorState
        title={t('social.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  const suspended = Boolean(
    user.suspendedUntil && new Date(user.suspendedUntil).getTime() > Date.now(),
  )
  const readOnly = suspended || Boolean(user.isDemo)

  const fail = (actionError: unknown) =>
    toast.error(errorMessage(actionError, t))

  /** Runs a quick action (like, follow) with per-item busy state and errors. */
  const quick = async (key: string, action: () => Promise<unknown>) => {
    setPendingAction(key)
    try {
      await action()
    } catch (actionError) {
      fail(actionError)
    } finally {
      setPendingAction(null)
    }
  }

  const handlePublish = async (event: React.FormEvent) => {
    event.preventDefault()
    setPostError(null)
    try {
      await createPost(content)
      setContent('')
    } catch (publishError) {
      setPostError(errorMessage(publishError, t))
    }
  }

  const handleComment = async (post: SocialPost) => {
    const draft = drafts[post.id]?.trim()
    if (!draft) return
    try {
      await addComment({ postId: post.id, content: draft })
      setDrafts((current) => ({ ...current, [post.id]: '' }))
    } catch (commentError) {
      fail(commentError)
    }
  }

  const handleReport = async (reason: string) => {
    if (!reportTarget) return
    await reportPost({ postId: reportTarget.id, reason })
    setReportTarget(null)
    toast.success(t('social.reportSent'))
  }

  const sharePost = (post: SocialPost) => {
    const url = `${window.location.origin}/app/social#post-${post.id}`
    void navigator.clipboard
      ?.writeText(url)
      .then(() => toast.success(t('social.copied')))
      .catch(() => toast.error(t('social.copyError')))
  }

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      if (deleteTarget) await deletePost(deleteTarget.id)
      if (commentTarget) {
        // Own comments are deleted directly; moderators use the audited RPC.
        if (commentTarget.authorId === user.id) {
          await deleteComment(commentTarget.id)
        } else {
          await adminService.deleteComment(commentTarget.id)
          await refetch()
        }
      }
    } catch (deleteError) {
      fail(deleteError)
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
      setCommentTarget(null)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t('social.title')} subtitle={t('social.subtitle')} />

      {suspended && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
        >
          <Ban size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t('errors.suspended')}
        </p>
      )}

      {user.isDemo && <Alert tone="info">{t('demo.social')}</Alert>}

      {!readOnly && (
        <PostComposer
          content={content}
          error={postError}
          posting={isPosting}
          onChange={setContent}
          onSubmit={(event) => void handlePublish(event)}
        />
      )}

      <FeedTabs scope={scope} onChange={setScope} />

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
          <Users
            className="mx-auto mb-3 text-zinc-500"
            size={40}
            aria-hidden="true"
          />
          <p>
            {scope === 'following'
              ? t('social.emptyFollowing')
              : t('social.empty')}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {posts.map((post) => {
            const isFollowing = following.includes(post.authorId)
            const commentsOpen = openComments === post.id
            return (
              <PostCard
                key={post.id}
                post={post}
                userId={user.id}
                suspended={readOnly}
                isFollowing={isFollowing}
                followBusy={pendingAction === `follow-${post.authorId}`}
                likeBusy={
                  pendingAction === `like-${post.id}` || Boolean(user.isDemo)
                }
                commentsOpen={commentsOpen}
                onFollow={() =>
                  void quick(`follow-${post.authorId}`, () =>
                    toggleFollow({
                      targetId: post.authorId,
                      following: isFollowing,
                    }),
                  )
                }
                onLike={() =>
                  void quick(`like-${post.id}`, () =>
                    toggleLike({ postId: post.id, liked: post.likedByMe }),
                  )
                }
                onToggleComments={() =>
                  setOpenComments(commentsOpen ? null : post.id)
                }
                onShare={() => sharePost(post)}
                onReport={() => setReportTarget(post)}
                onDelete={() => setDeleteTarget(post)}
              >
                {commentsOpen && (
                  <PostComments
                    post={post}
                    user={user}
                    suspended={readOnly}
                    draft={drafts[post.id] ?? ''}
                    onDraft={(draft) =>
                      setDrafts((current) => ({ ...current, [post.id]: draft }))
                    }
                    onSubmit={() => void handleComment(post)}
                    onDelete={setCommentTarget}
                  />
                )}
              </PostCard>
            )
          })}
        </ul>
      )}

      {hasMore && (
        <Button
          variant="secondary"
          onClick={() => void loadMore()}
          disabled={isLoadingMore}
          className="w-full"
        >
          {isLoadingMore ? t('common.loading') : t('social.loadMore')}
        </Button>
      )}

      <ReportDialog
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        onSubmit={handleReport}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget) || Boolean(commentTarget)}
        title={
          commentTarget
            ? t('social.deleteCommentTitle')
            : t('social.deleteTitle')
        }
        description={
          commentTarget
            ? t('social.deleteCommentDescription')
            : t('social.deleteDescription')
        }
        confirmLabel={t('common.delete')}
        destructive
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          setDeleteTarget(null)
          setCommentTarget(null)
        }}
      />
    </div>
  )
}

export default EnhancedSocial

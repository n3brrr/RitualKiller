import type { TranslationKey } from '@/i18n'
import type { AdminUser, Report } from '@/types'

/** Every sensitive action goes through a confirmation dialog. */
export type PendingAction =
  | { kind: 'grant' | 'revoke'; user: AdminUser }
  | { kind: 'deletePost'; report: Report }
  | {
      kind: 'suspend' | 'unsuspend'
      userId: string
      name: string
      reportId: string | null
    }

export const isSuspended = (until: string | null) =>
  Boolean(until && new Date(until).getTime() > Date.now())

interface ActionDialog {
  title: TranslationKey
  prompt: TranslationKey
  label: TranslationKey
  name: string
}

export function describeAction(action: PendingAction): ActionDialog {
  switch (action.kind) {
    case 'grant':
      return {
        title: 'admin.grantTitle',
        prompt: 'admin.grantPrompt',
        label: 'admin.grant',
        name: action.user.username,
      }
    case 'revoke':
      return {
        title: 'admin.revokeTitle',
        prompt: 'admin.revokePrompt',
        label: 'admin.revokeLabel',
        name: action.user.username,
      }
    case 'deletePost':
      return {
        title: 'admin.deletePostTitle',
        prompt: 'admin.deletePostPrompt',
        label: 'common.delete',
        name: action.report.reportedUserName ?? '—',
      }
    case 'suspend':
      return {
        title: 'admin.suspendTitle',
        prompt: 'admin.suspendPrompt',
        label: 'admin.suspend',
        name: action.name,
      }
    case 'unsuspend':
      return {
        title: 'admin.unsuspendTitle',
        prompt: 'admin.unsuspendPrompt',
        label: 'admin.unsuspend',
        name: action.name,
      }
  }
}

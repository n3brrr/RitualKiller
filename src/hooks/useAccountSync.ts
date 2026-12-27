import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/useAuth'
import { useSettings } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import { notificationService } from '@/services/notificationService'
import { settingsService } from '@/services/settingsService'

/** Applies the account language here and this device's time zone to the account. */
export function useAccountSync(): void {
  const { user } = useAuth()
  const { locale, setLocale } = useI18n()
  const { settings } = useSettings()
  const queryClient = useQueryClient()
  const userId = user?.id
  const timezone = settings?.timezone

  useEffect(() => {
    if (user && user.locale !== locale) setLocale(user.locale)
  }, [user, user?.locale, locale, setLocale])

  // Align the stored time zone with the device first, so the reminder and the
  // server's notion of "today" use the user's local day.
  useEffect(() => {
    if (!userId || !timezone) return
    let cancelled = false
    void (async () => {
      try {
        const changed = await settingsService.syncTimezone(userId, timezone)
        if (changed && !cancelled) {
          void queryClient.invalidateQueries({ queryKey: ['settings', userId] })
          void queryClient.invalidateQueries({ queryKey: ['rituals', userId] })
        }
      } catch {
        // Non-blocking: the server keeps using the previous time zone.
      }
      await notificationService.ensureReminder().catch(() => undefined)
      if (!cancelled) {
        void queryClient.invalidateQueries({
          queryKey: ['notifications', userId],
        })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, timezone, queryClient])
}

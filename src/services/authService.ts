import { demoAccount } from '@/lib/demo'
import { supabase } from '@/lib/supabase'
import { browserTimeZone } from '@/services/settingsService'
import type { Locale } from '@/types'

function confirmationUrl(): string {
  return `${window.location.origin}/auth/callback`
}

export async function signUpWithEmail(
  email: string,
  password: string,
  username: string,
) {
  return supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: confirmationUrl(),
      data: { username, timezone: browserTimeZone() },
    },
  })
}

/** Also succeeds when the address has no account waiting to be confirmed. */
export async function resendConfirmation(email: string) {
  return supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: confirmationUrl() },
  })
}

export async function signInWithEmail(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
}

/**
 * Signs in to the shared demo account and asks for clean sample data. The
 * server skips the reset when another visitor has just had one; if it fails,
 * the account still works with the data it has.
 */
export async function signInToDemo(locale: Locale): Promise<void> {
  if (!demoAccount) return
  const { error } = await signInWithEmail(
    demoAccount.email,
    demoAccount.password,
  )
  if (error) throw error
  const { error: resetError } = await supabase.rpc('reset_demo_account', {
    p_timezone: browserTimeZone(),
    p_locale: locale,
  })
  if (resetError) console.error('Demo reset failed:', resetError.message)
}

export async function requestPasswordReset(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
}

export async function updatePassword(newPassword: string) {
  return supabase.auth.updateUser({ password: newPassword })
}

/**
 * Changing the password from a signed-in session requires the current one,
 * so a hijacked session cannot take over the account. ("Secure password
 * change" must also be enabled in Supabase Auth.)
 */
export async function changePassword(
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ error: Error | null; wrongCurrent: boolean }> {
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  })
  if (verifyError) return { error: verifyError, wrongCurrent: true }
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  return { error, wrongCurrent: false }
}

export async function signOut() {
  return supabase.auth.signOut()
}

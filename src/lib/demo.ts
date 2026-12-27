const email = import.meta.env.VITE_DEMO_EMAIL as string | undefined
const password = import.meta.env.VITE_DEMO_PASSWORD as string | undefined

/**
 * Shared demo account, or null when there is none. Its password is public on
 * purpose: the limits are in 20261227000200_demo_account.sql.
 */
export const demoAccount = email && password ? { email, password } : null

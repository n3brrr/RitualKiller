import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig
const nginx = readFileSync('docker/security-headers.conf', 'utf8')

const vercelHeaders = Object.fromEntries(
  vercel.headers
    .find((rule) => rule.source === '/(.*)')!
    .headers.filter((header) => header.key !== 'Cache-Control')
    .map((header) => [header.key, header.value]),
)
const nginxHeaders = Object.fromEntries(
  [...nginx.matchAll(/^add_header (\S+) "([^"]*)" always;$/gm)].map(
    ([, key, value]) => [key, value],
  ),
)

describe('security headers', () => {
  it('are the same in Vercel and Docker', () => {
    expect(nginxHeaders).toEqual(vercelHeaders)
  })

  it('let the browser reach Supabase, or nobody could sign in', () => {
    const connect = vercelHeaders['Content-Security-Policy']
      ?.split(';')
      .map((directive) => directive.trim().split(' '))
      .find(([name]) => name === 'connect-src')
    expect(connect).toEqual(
      expect.arrayContaining(['https://*.supabase.co', 'wss://*.supabase.co']),
    )
  })

  it('do not allow scripts from other origins or inline', () => {
    expect(vercelHeaders['Content-Security-Policy']).toContain(
      "script-src 'self';",
    )
  })
})

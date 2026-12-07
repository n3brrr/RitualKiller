import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useI18n } from '@/i18n'
import { isChunkLoadError } from '@/lib/lazyWithRetry'
import { Button } from './Button'
import { buttonClass } from './buttonClass'

/**
 * Router-level error screen. Technical messages are not shown to users (they
 * are logged by observability); an outdated deployment offers a reload.
 */
export function RouteError() {
  const { t } = useI18n()
  const error = useRouteError()
  const outdated = isChunkLoadError(error)
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : outdated
      ? t('route.newVersion')
      : t('route.unknown')

  return (
    <div className="flex min-h-screen items-center justify-center bg-ritual-black p-4">
      <div className="w-full max-w-md rounded-xl border border-red-500/30 bg-zinc-950 p-6 text-center">
        <AlertCircle
          className="mx-auto mb-3 text-red-500"
          size={40}
          aria-hidden="true"
        />
        <h1 className="mb-2 text-xl font-semibold text-white">
          {t('route.title')}
        </h1>
        <p className="mb-6 break-words text-sm text-zinc-400">{message}</p>
        {outdated ? (
          <Button onClick={() => window.location.reload()}>
            <RefreshCw size={16} aria-hidden="true" /> {t('error.reload')}
          </Button>
        ) : (
          <Link to="/" className={buttonClass('primary')}>
            {t('route.home')}
          </Link>
        )}
      </div>
    </div>
  )
}

/**
 * AnalyticsPage.tsx
 *
 * Página principal para mostrar análisis avanzados.
 * Renderiza el componente de analíticas avanzadas bajo carga diferida (lazy loading),
 * mostrando un indicador mientras se obtiene el módulo.
 */

import { Suspense } from 'react'
import { lazyWithRetry } from '@/lib/lazyWithRetry'
import Loading from '@/components/animations/Loading'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/ui/PageHeader'

// Carga diferida del componente avanzado de analíticas
const AdvancedAnalytics = lazyWithRetry(
  () => import('@/components/analytics/AdvancedAnalytics'),
)

const AnalyticsPage = () => {
  const { t } = useI18n()
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={t('analytics.title')}
        subtitle={t('analytics.subtitle')}
      />

      {/* Renderiza el componente avanzado con fallback de carga */}
      <Suspense fallback={<Loading />}>
        <AdvancedAnalytics />
      </Suspense>
    </div>
  )
}

export default AnalyticsPage

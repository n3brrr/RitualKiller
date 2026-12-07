/**
 * AchievementsPage.tsx
 *
 * Página principal de logros (Sala de Trofeos).
 * Renderiza la lista de logros obtenidos usando carga diferida (lazy loading)
 * y muestra un indicador de carga mientras el módulo se obtiene.
 */

import { Suspense } from 'react'
import { lazyWithRetry } from '@/lib/lazyWithRetry'
import Loading from '@/components/animations/Loading'
import { useI18n } from '@/i18n'
import { PageHeader } from '@/components/ui/PageHeader'

// Carga diferida del componente de la lista de logros.
const AchievementsList = lazyWithRetry(
  () => import('@/components/achievements/AchievementsList'),
)

const AchievementsPage = () => {
  const { t } = useI18n()

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title={t('achievements.title')} />
      {/* Renderiza la lista de logros con indicador de carga mientras se obtiene el componente */}
      <Suspense fallback={<Loading />}>
        <AchievementsList />
      </Suspense>
    </div>
  )
}

export default AchievementsPage

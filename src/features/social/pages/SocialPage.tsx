import { Suspense } from 'react'
import { lazyWithRetry } from '@/lib/lazyWithRetry'
import Loading from '@/components/animations/Loading'

const EnhancedSocial = lazyWithRetry(
  () => import('@/components/social/EnhancedSocial'),
)

const SocialPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <EnhancedSocial />
    </Suspense>
  )
}

export default SocialPage

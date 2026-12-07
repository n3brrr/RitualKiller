import { formatNumber } from '@/utils/format'
import { useState } from 'react'
import { Check, Zap } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useShop } from '@/hooks/useShop'
import { rarityKeys, shopItemKey, useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { shopItemIcon } from '@/data/items'
import Loading from '@/components/animations/Loading'
import { ErrorState } from '@/components/ui/ErrorState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/hooks/useToast'

export default function ShopPage() {
  const { user } = useAuth()
  const {
    items,
    quantities,
    purchase,
    isPurchasing,
    isLoading,
    error,
    refetch,
  } = useShop()
  const { t, locale } = useI18n()
  const toast = useToast()
  const [selected, setSelected] = useState<string | null>(null)
  // Purchases spend hundreds or thousands of essence: always confirm first.
  const [confirmItem, setConfirmItem] = useState<{
    id: string
    name: string
    cost: number
  } | null>(null)

  if (!user) return null
  if (isLoading) return <Loading label={t('shop.loading')} />
  if (error) {
    return (
      <ErrorState
        title={t('shop.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  const handlePurchase = async (itemId: string, name: string, cost: number) => {
    if (user.essence < cost) {
      toast.error(t('shop.insufficient'))
      return
    }
    setSelected(itemId)
    try {
      const result = await purchase(itemId)
      if (!result.success) {
        toast.error(
          result.reason === 'insufficient_essence'
            ? t('shop.insufficient')
            : result.reason === 'already_owned'
              ? t('shop.alreadyOwned')
              : t('shop.purchaseError'),
        )
      } else {
        toast.success(t('shop.acquired', { name }))
      }
    } catch (purchaseError) {
      toast.error(errorMessage(purchaseError, t))
    } finally {
      setSelected(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.shop')}
        subtitle={t('shop.subtitle')}
        actions={
          <p className="inline-flex min-h-11 items-center gap-2 text-lg tabular-nums text-white">
            <Zap size={18} className="text-zinc-400" aria-hidden="true" />
            {formatNumber(user.essence, locale)}
          </p>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((item) => {
          const owned = quantities[item.id] ?? 0
          const cantAfford = user.essence < item.cost
          const ownedForever = !item.consumable && owned > 0
          const name = t(shopItemKey(item.id, 'name'))

          return (
            <Card as="article" key={item.id}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="text-3xl" aria-hidden="true">
                  {shopItemIcon(item.id)}
                </div>
                <div className="flex flex-wrap justify-end gap-3 text-xs text-zinc-400">
                  {!item.consumable && <span>{t('shop.permanent')}</span>}
                  <span>{t(rarityKeys[item.rarity])}</span>
                </div>
              </div>
              <h2 className="font-semibold text-white">{name}</h2>
              <p className="mt-1 min-h-10 text-sm text-zinc-400">
                {t(shopItemKey(item.id, 'description'))}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="text-xs text-zinc-400">
                  <span className="tabular-nums text-zinc-200">
                    {formatNumber(item.cost, locale)}
                  </span>{' '}
                  {t('dashboard.essenceUnit')}
                  {owned > 0 && !ownedForever && (
                    <span className="ml-2 text-zinc-400">
                      · {t('shop.ownedCount', { count: owned })}
                    </span>
                  )}
                </div>
                {ownedForever ? (
                  <p className="inline-flex min-h-11 items-center gap-2 text-sm text-zinc-300">
                    <Check size={16} aria-hidden="true" /> {t('shop.owned')}
                  </p>
                ) : (
                  <Button
                    onClick={() =>
                      setConfirmItem({ id: item.id, name, cost: item.cost })
                    }
                    disabled={
                      cantAfford || isPurchasing || selected === item.id
                    }
                  >
                    {selected === item.id ? t('shop.buying') : t('shop.buy')}
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </div>
      <ConfirmDialog
        open={Boolean(confirmItem)}
        title={t('shop.confirmTitle')}
        description={
          confirmItem
            ? t('shop.confirmPrompt', {
                name: confirmItem.name,
                cost: formatNumber(confirmItem.cost, locale),
                remaining: formatNumber(
                  user.essence - confirmItem.cost,
                  locale,
                ),
              })
            : ''
        }
        confirmLabel={t('shop.buy')}
        busy={isPurchasing}
        onConfirm={() => {
          if (!confirmItem) return
          const item = confirmItem
          setConfirmItem(null)
          void handlePurchase(item.id, item.name, item.cost)
        }}
        onClose={() => setConfirmItem(null)}
      />
    </div>
  )
}

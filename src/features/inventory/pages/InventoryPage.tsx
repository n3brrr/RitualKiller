import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Package, ShoppingBag, Zap } from 'lucide-react'
import { useShop } from '@/hooks/useShop'
import { shopItemKey, useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { shopItemIcon } from '@/data/items'
import { formatDateTime } from '@/utils/dates'
import Loading from '@/components/animations/Loading'
import { ErrorState } from '@/components/ui/ErrorState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { buttonClass } from '@/components/ui/buttonClass'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/hooks/useToast'

export default function InventoryPage() {
  const { items, quantities, buffs, isLoading, consume, error, refetch } =
    useShop()
  const { t, locale } = useI18n()
  const toast = useToast()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [confirmUse, setConfirmUse] = useState<{
    id: string
    name: string
  } | null>(null)

  if (isLoading) return <Loading />
  if (error) {
    return (
      <ErrorState
        title={t('inventory.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  const handleConsume = async (itemId: string, name: string) => {
    setPendingId(itemId)
    try {
      const result = await consume(itemId)
      if (!result.success) {
        toast.error(
          result.reason === 'not_owned'
            ? t('inventory.notOwned')
            : result.reason === 'nothing_to_restore'
              ? t('inventory.nothingToRestore')
              : result.reason === 'passive_item'
                ? t('inventory.passive')
                : t('inventory.useError'),
        )
      } else {
        toast.success(
          result.restored
            ? t('inventory.usedWithRestored', { name, count: result.restored })
            : t('inventory.usedItem', { name }),
        )
      }
    } catch (consumeError) {
      toast.error(errorMessage(consumeError, t))
    } finally {
      setPendingId(null)
    }
  }

  const owned = items.filter((item) => (quantities[item.id] ?? 0) > 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.inventory')}
        subtitle={t('inventory.subtitle')}
      />

      {buffs.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-semibold text-zinc-400">
            {t('inventory.buffs')}
          </h2>
          <ul className="space-y-2">
            {buffs.map((buff) => {
              const item = items.find((shopItem) => shopItem.id === buff.itemId)
              return (
                <li
                  key={buff.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-ritual-accent/30 bg-ritual-accent/5 p-3"
                >
                  <span className="text-sm text-zinc-200">
                    {item ? t(shopItemKey(item.id, 'name')) : buff.itemId}
                  </span>
                  <span className="text-xs text-ritual-accent">
                    {t('inventory.buffUntil', {
                      multiplier: buff.multiplier,
                      date: formatDateTime(buff.expiresAt, locale),
                    })}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {owned.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
          <Package
            className="mx-auto mb-3 text-zinc-500"
            size={40}
            aria-hidden="true"
          />
          <p>{t('inventory.empty')}</p>
          <Link to="/app/shop" className={buttonClass('primary', 'mt-4')}>
            <ShoppingBag size={16} aria-hidden="true" />{' '}
            {t('inventory.visitMarket')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {owned.map((item) => (
            <Card as="article" key={item.id}>
              <div className="flex items-start gap-3">
                <div className="text-3xl" aria-hidden="true">
                  {shopItemIcon(item.id)}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-white">
                    {t(shopItemKey(item.id, 'name'))}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {t(shopItemKey(item.id, 'description'))}
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    {t('inventory.quantity')}:{' '}
                    <strong className="text-zinc-200">
                      {quantities[item.id]}
                    </strong>
                  </p>
                </div>
              </div>
              {item.consumable ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    setConfirmUse({
                      id: item.id,
                      name: t(shopItemKey(item.id, 'name')),
                    })
                  }
                  disabled={pendingId === item.id}
                  className="mt-3 w-full"
                >
                  <Zap size={16} aria-hidden="true" />{' '}
                  {pendingId === item.id
                    ? t('inventory.using')
                    : t('inventory.use')}
                </Button>
              ) : (
                <p className="mt-3 text-center text-xs text-zinc-400">
                  {t('inventory.passive')}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmUse)}
        title={t('inventory.confirmTitle')}
        description={
          confirmUse
            ? t('inventory.confirmPrompt', { name: confirmUse.name })
            : ''
        }
        confirmLabel={t('inventory.use')}
        busy={Boolean(pendingId)}
        onConfirm={() => {
          if (!confirmUse) return
          const item = confirmUse
          setConfirmUse(null)
          void handleConsume(item.id, item.name)
        }}
        onClose={() => setConfirmUse(null)}
      />
    </div>
  )
}

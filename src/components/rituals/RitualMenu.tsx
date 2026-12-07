import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'

export interface RitualMenuAction {
  label: string
  icon: ReactNode
  onSelect: () => void
  disabled?: boolean
}

/**
 * Disclosure with the secondary actions of a card. Closes with Escape (focus
 * goes back to the trigger), on outside clicks and after choosing an action.
 */
export function RitualMenu({
  label,
  actions,
}: {
  label: string
  actions: RitualMenuAction[]
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!open) return undefined
    // A touch scroll would close the menu, so it must open fully visible. At
    // the end of the page it cannot scroll further: z-50 sits over the bar.
    listRef.current?.scrollIntoView?.({ block: 'nearest' })
    const onPointerDown = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <IconButton
        ref={triggerRef}
        label={label}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </IconButton>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          className="absolute right-0 top-full z-50 mt-1 w-48 scroll-mb-24 rounded-lg border border-zinc-800 bg-zinc-900 p-1 shadow-xl"
        >
          {actions.map((action) => (
            <li key={action.label}>
              <button
                type="button"
                disabled={action.disabled}
                onClick={() => {
                  setOpen(false)
                  // The trigger keeps the focus if the action opens a dialog.
                  triggerRef.current?.focus()
                  action.onSelect()
                }}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
              >
                {action.icon}
                {action.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

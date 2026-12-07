import type { HTMLAttributes } from 'react'

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'li'
}

export function Card({ as: Tag = 'div', className = '', ...props }: CardProps) {
  return (
    <Tag
      className={`rounded-xl border border-zinc-800 bg-zinc-950 p-4 ${className}`}
      {...props}
    />
  )
}

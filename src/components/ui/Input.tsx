import type { InputHTMLAttributes } from 'react'
import { INPUT_CLASS } from './inputClass'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: React.Ref<HTMLInputElement>
}

export function Input({ className = '', ...input }: InputProps) {
  return <input className={`${INPUT_CLASS} ${className}`} {...input} />
}

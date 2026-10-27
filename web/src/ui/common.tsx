import { useEffect, useState } from 'react'

export function Num({ value, onChange, placeholder, step, width = 70, disabled }: {
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
  step?: number
  width?: number
  disabled?: boolean
}) {
  // Keep the raw text locally so partial input such as "-" or "12." is not clobbered while typing.
  const [text, setText] = useState(value == null ? '' : String(value))
  useEffect(() => {
    if (Number(text) !== value || (value == null && text !== '')) setText(value == null ? '' : String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <input
      type="text"
      inputMode="decimal"
      style={{ width }}
      value={text}
      placeholder={placeholder}
      step={step}
      disabled={disabled}
      onChange={e => {
        const t = e.target.value
        setText(t)
        if (t.trim() === '') onChange(null)
        else if (/^-?\d*\.?\d*$/.test(t) && !Number.isNaN(Number(t)) && t !== '-' && t !== '.') onChange(Number(t))
      }}
    />
  )
}

export function Check({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /> {label}
    </label>
  )
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

/** Swap an item with its neighbour in a list ordered by `orderId`. */
export function moveOrder<T extends { id: number; orderId: number }>(rows: T[], id: number, dir: -1 | 1) {
  const sorted = [...rows].sort((a, b) => a.orderId - b.orderId)
  const i = sorted.findIndex(r => r.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= sorted.length) return
  const a = rows.find(r => r.id === sorted[i].id)!
  const b = rows.find(r => r.id === sorted[j].id)!
  const tmp = a.orderId
  a.orderId = b.orderId
  b.orderId = tmp
  if (a.orderId === b.orderId) b.orderId += dir // ids with equal order (legacy data): force a distinct order
}

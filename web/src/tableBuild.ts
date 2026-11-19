import type { Db, DisplayTable, DisplayTableItem, Person } from './model'
import { ST_NO_SCORE } from './model'
import { scoreCells, scoreFor } from './scoring'

/** Table note without a leading Note: prefix (the layout adds its own). */
export const noteText = (note: string) => note.replace(/^\s*note\s*:?\s*/i, '')

export interface ResolvedRow {
  item: DisplayTableItem
  label: string
  score: string
  percentile: string
  range: string
  /** True when the person has a score for this row (headings never do). */
  scored: boolean
  /** True for "No Score" scale types: pure headings, kept even when unscored rows are omitted. */
  heading: boolean
}

export interface ResolvedTable {
  table: DisplayTable
  rows: ResolvedRow[]
  markers: { symbol: string; meaning: string }[]
}

/** Row label: scale name (optionally ALL CAPS and/or with battery abbreviation) followed by marker symbols. */
export function itemLabel(db: Db, item: DisplayTableItem): string {
  const scale = db.scales.find(s => s.id === item.scaleId)
  if (!scale) return ''
  let text = item.allCaps ? scale.name.toUpperCase() : scale.name
  if (item.abbreviation) {
    const battery = db.batteries.find(b => b.id === scale.batteryId)
    if (battery) text += ` (${battery.abbreviation || battery.name})`
  }
  const symbols = db.displayTableItemMarkers
    .filter(m => m.displayTableItemId === item.id)
    .sort((a, b) => a.id - b.id)
    .map(m => db.displayTableMarkers.find(k => k.id === m.displayTableMarkerId)?.symbol ?? '')
  return text + symbols.join('')
}

export function resolveTable(db: Db, tableId: number, person: Person | null): ResolvedTable | null {
  const table = db.displayTables.find(t => t.id === tableId)
  if (!table) return null
  const items = db.displayTableItems.filter(i => i.displayTableId === tableId).sort((a, b) => a.orderId - b.orderId)
  const rows = items.map<ResolvedRow>(item => {
    const scale = db.scales.find(s => s.id === item.scaleId)
    const st = scale && db.scoreTypes.find(t => t.id === scale.scoreTypeId)
    const score = scale && person ? scoreFor(db, person.id, scale) : null
    const cells = scoreCells(db, table, st, score)
    return { item, label: itemLabel(db, item), ...cells, scored: score != null, heading: st?.id === ST_NO_SCORE }
  })
  const markers = db.displayTableMarkers
    .filter(m => m.displayTableId === tableId && m.symbol && m.meaning)
    .map(m => ({ symbol: m.symbol, meaning: m.meaning }))
  return { table, rows, markers }
}

/** Rows to print: when `omitUnscored`, rows without a score are dropped unless they are headings. */
export function printableRows(t: ResolvedTable, omitUnscored: boolean): ResolvedRow[] {
  return omitUnscored ? t.rows.filter(r => r.scored || r.heading) : t.rows
}

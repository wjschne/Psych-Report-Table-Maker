import type { Db, DisplayTable, Person, Scale, ScoreType } from './model'
import { ST_CUMULATIVE_PERCENTILE, ST_PERCENTILE } from './model'

/** Complementary error function (Numerical Recipes erfcc; fractional error < 1.2e-7 everywhere, tails included). */
function erfc(x: number): number {
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const r = t * Math.exp(
    -z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
      t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
  )
  return x >= 0 ? r : 2 - r
}

/** P(Z <= z) for a standard normal. */
export function normalCdf(z: number): number {
  return 0.5 * erfc(-z / Math.SQRT2)
}

const clean = (x: number) => parseFloat(x.toPrecision(12)) // strip binary floating-point noise

/**
 * Percentile text for a cumulative probability. Whole percentiles in the middle of the
 * distribution; extra decimals in the extreme tails so that e.g. 0.03 is not shown as 0.
 */
export function percentRounder(d: number): string {
  let f = 0
  if (d > 0.9905) f = 1 - d
  if (d < 0.0095) f = d
  if (f <= 0) return String(clean(Math.round(d * 100)))
  const maxDigits = 14
  let digits = 1
  do digits++
  while (f * 10 ** digits < 1 && digits <= maxDigits)
  digits = Math.min(digits, maxDigits)
  return String(clean(Number(d.toFixed(digits)) * 100))
}

/** Descriptor for a score within a range set, or '' when none applies. */
export function rangeLabelFor(db: Db, rangeId: number | null, scoreTypeId: number, score: number): string {
  if (rangeId == null) return ''
  const rows = db.rangeLabels.filter(r => r.rangeId === rangeId && r.scoreTypeId === scoreTypeId)
  const bounded = rows.filter(r => r.lowerBound != null).sort((a, b) => b.lowerBound! - a.lowerBound!)
  const hit = bounded.find(r => score >= r.lowerBound!)
  if (hit) return hit.label
  return rows.find(r => r.lowerBound == null)?.label ?? ''
}

/** The score recorded for a person on a scale, using the person's chosen administration of that battery. */
export function scoreFor(db: Db, personId: number, scale: Scale): number | null {
  const admin = db.administrations.find(a => a.personId === personId && a.batteryId === scale.batteryId)
  if (!admin) return null
  const row = db.personBatteryScales.find(s => s.personBatteryId === admin.personBatteryId && s.scaleId === scale.id)
  return row?.score ?? null
}

export interface ScoredCells { score: string; percentile: string; range: string }

export function scoreCells(db: Db, table: DisplayTable, st: ScoreType | undefined, score: number | null): ScoredCells {
  const cells: ScoredCells = { score: '', percentile: '', range: '' }
  if (score == null || !st) return cells
  cells.score = String(clean(score))
  cells.range = rangeLabelFor(db, table.rangeId, st.id, score)
  if (st.standardScore && st.mean != null && st.sd) cells.percentile = percentRounder(normalCdf((score - st.mean) / st.sd))
  if (st.id === ST_PERCENTILE || st.id === ST_CUMULATIVE_PERCENTILE) {
    cells.percentile = cells.score
    cells.score = ''
  }
  return cells
}

/** True when the person has any positive score on any scale of the table (drives which tables are pre-selected for export). */
export function tableHasScores(db: Db, table: DisplayTable, person: Person): boolean {
  return db.displayTableItems.some(i => {
    if (i.displayTableId !== table.id) return false
    const scale = db.scales.find(s => s.id === i.scaleId)
    const score = scale ? scoreFor(db, person.id, scale) : null
    return score != null && score > 0
  })
}

// Data model. Mirrors the tables of the original VB.NET program (tmDataSet),
// so that exports from the old program can be imported unchanged.

export interface Battery { id: number; name: string; abbreviation: string; hidden: boolean }
export interface ScoreType { id: number; name: string; mean: number | null; sd: number | null; standardScore: boolean }
export interface Scale { id: number; name: string; batteryId: number; level: number; orderId: number; scoreTypeId: number }
export interface Range { id: number; name: string }
export interface RangeLabel { id: number; label: string; rangeId: number; scoreTypeId: number; lowerBound: number | null; upperBound: number | null }
export interface Person { id: number; firstName: string; lastName: string; clientId: string; birthdate: string; sex: number }
export interface PersonBattery { id: number; batteryId: number; personId: number; administrationDate: string }
/** Which administration of a battery is used when building tables (one per person + battery). */
export interface PersonBatteryAdministration { id: number; personId: number; batteryId: number; personBatteryId: number }
export interface PersonBatteryScale { id: number; personBatteryId: number; scaleId: number; score: number | null }
export interface DisplayTable {
  id: number; name: string; firstColumnHeader: string; score: boolean; percentile: boolean; range: boolean
  title: string; note: string; rangeId: number | null; orderId: number; hide: boolean
}
export interface DisplayTableItem {
  id: number; displayTableId: number; scaleId: number; orderId: number
  size: number; italic: boolean; bold: boolean; allCaps: boolean; level: number
  abbreviation: boolean; borderAbove: boolean; borderBelow: boolean
}
export interface DisplayTableMarker { id: number; displayTableId: number; symbol: string; meaning: string }
export interface DisplayTableItemMarker { id: number; displayTableItemId: number; displayTableMarkerId: number }

export type PaperSize = 'letter' | 'a4'
export const PAPER_SIZES: { id: PaperSize; label: string }[] = [
  { id: 'letter', label: 'US Letter (8.5 × 11 in)' },
  { id: 'a4', label: 'A4 (210 × 297 mm)' },
]

export interface Settings { font: string; omitUnscored: boolean; documentTitle: string; paperSize: PaperSize }

export interface Db {
  version: 1
  settings: Settings
  batteries: Battery[]
  scoreTypes: ScoreType[]
  scales: Scale[]
  ranges: Range[]
  rangeLabels: RangeLabel[]
  persons: Person[]
  personBatteries: PersonBattery[]
  administrations: PersonBatteryAdministration[]
  personBatteryScales: PersonBatteryScale[]
  displayTables: DisplayTable[]
  displayTableItems: DisplayTableItem[]
  displayTableMarkers: DisplayTableMarker[]
  displayTableItemMarkers: DisplayTableItemMarker[]
}

/** Built-in score types have ids below this; user-defined ones start here (as in the old program). */
export const FIRST_CUSTOM_SCORE_TYPE = 11
export const ST_PERCENTILE = 7
export const ST_NO_SCORE = 9
export const ST_CUMULATIVE_PERCENTILE = 10

export const SEX_LABELS = ['Male', 'Female', 'Non-binary']
export const LEVEL_LABELS = ['Scale', 'Subscale']

export const COMMON_FONTS = [
  'Times New Roman', 'Arial', 'Calibri', 'Cambria', 'Georgia', 'Garamond', 'Verdana', 'Tahoma', 'Helvetica', 'Courier New',
]

/** Next free integer id for any array of records with an `id`. */
export function nextId(rows: { id: number }[]): number {
  return rows.reduce((m, r) => Math.max(m, r.id), 0) + 1
}

const labels = (rangeId: number, scoreTypeId: number, cuts: [string, number | null][]): RangeLabel[] =>
  cuts.map(([label, lowerBound], i) => ({
    id: 0, label, rangeId, scoreTypeId, lowerBound,
    upperBound: i + 1 < cuts.length ? cuts[i + 1][1] : null,
  }))

/** Fresh database holding only the built-in score types and one default range set. */
export function emptyDb(): Db {
  // Same built-in ids and metrics as the original program, so its exports line up.
  const scoreTypes: ScoreType[] = [
    { id: 1, name: 'Stanine', mean: 5, sd: 2, standardScore: true },
    { id: 2, name: 'Sten', mean: 5.5, sd: 2, standardScore: true },
    { id: 3, name: 'Scaled Score', mean: 10, sd: 3, standardScore: true },
    { id: 4, name: 'T Score', mean: 50, sd: 10, standardScore: true },
    { id: 5, name: 'Index Score', mean: 100, sd: 15, standardScore: true },
    { id: 6, name: 'z Score', mean: 0, sd: 1, standardScore: true },
    { id: ST_PERCENTILE, name: 'Percentile', mean: null, sd: null, standardScore: false },
    { id: 8, name: 'Raw Score', mean: null, sd: null, standardScore: false },
    { id: ST_NO_SCORE, name: 'Title (No Score)', mean: null, sd: null, standardScore: false },
    { id: ST_CUMULATIVE_PERCENTILE, name: 'Cumulative Percentage', mean: null, sd: null, standardScore: false },
  ]
  const pct: [string, number | null][] = [
    ['Extremely Low', null], ['Very Low', 2], ['Low Average', 9], ['Average', 25], ['High Average', 75], ['Superior', 91], ['Very Superior', 98],
  ]
  const rangeLabels = [
    ...labels(1, 5, [['Extremely Low', null], ['Very Low', 70], ['Low Average', 80], ['Average', 90], ['High Average', 110], ['Superior', 120], ['Very Superior', 130]]),
    ...labels(1, 3, [['Extremely Low', null], ['Very Low', 4], ['Low Average', 6], ['Average', 8], ['High Average', 13], ['Superior', 15], ['Very Superior', 17]]),
    ...labels(1, 4, [['Extremely Low', null], ['Very Low', 30], ['Low Average', 37], ['Average', 43], ['High Average', 57], ['Superior', 63], ['Very Superior', 70]]),
    ...labels(1, ST_PERCENTILE, pct),
    ...labels(1, ST_CUMULATIVE_PERCENTILE, pct),
  ].map((r, i) => ({ ...r, id: i + 1 }))
  return {
    version: 1,
    settings: { font: 'Times New Roman', omitUnscored: true, documentTitle: 'Appendix: Test Scores', paperSize: 'letter' },
    batteries: [], scoreTypes, scales: [], ranges: [{ id: 1, name: 'Default descriptors' }], rangeLabels,
    persons: [], personBatteries: [], administrations: [], personBatteryScales: [],
    displayTables: [], displayTableItems: [], displayTableMarkers: [], displayTableItemMarkers: [],
  }
}

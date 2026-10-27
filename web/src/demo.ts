import type { Db } from './model'
import { emptyDb } from './model'

/** A small hypothetical case (no real people or real test norms) so new users can try the whole workflow. */
export function demoDb(): Db {
  const db = emptyDb()
  db.batteries = [{ id: 1, name: 'Sample Cognitive Battery', abbreviation: 'SCB', hidden: false }]
  const scale = (id: number, name: string, level: number, scoreTypeId: number) =>
    ({ id, name, batteryId: 1, level, orderId: id, scoreTypeId })
  db.scales = [
    scale(1, 'Full Scale IQ', 0, 1),
    scale(2, 'Verbal Comprehension', 0, 1),
    scale(3, 'Similarities', 1, 2),
    scale(4, 'Vocabulary', 1, 2),
    scale(5, 'Working Memory', 0, 1),
    scale(6, 'Digit Span', 1, 2),
    scale(7, 'Reading Fluency (percentile)', 0, 7),
  ]
  db.persons = [{ id: 1, firstName: 'Alex', lastName: 'Example', clientId: 'DEMO-001', birthdate: '', sex: 2 }]
  db.personBatteries = [{ id: 1, batteryId: 1, personId: 1, administrationDate: '2025-01-15' }]
  db.administrations = [{ id: 1, personId: 1, batteryId: 1, personBatteryId: 1 }]
  const scores: [number, number][] = [[1, 104], [2, 112], [3, 12], [4, 13], [5, 88], [6, 7], [7, 2.5]]
  db.personBatteryScales = scores.map(([scaleId, score], i) => ({ id: i + 1, personBatteryId: 1, scaleId, score }))
  db.displayTables = [{
    id: 1, name: 'Cognitive scores', firstColumnHeader: 'Composite / Subtest', score: true, percentile: true, range: true,
    title: 'Table 1. Cognitive Scores', note: 'Composite scores have a mean of 100 (SD = 15); subtest scaled scores have a mean of 10 (SD = 3).',
    rangeId: 1, orderId: 1, hide: false,
  }]
  const item = (id: number, scaleId: number, level: number, extra: Partial<Db['displayTableItems'][number]> = {}) => ({
    id, displayTableId: 1, scaleId, orderId: id, size: 12, italic: level > 0, bold: level === 0, allCaps: false, level,
    abbreviation: false, borderAbove: false, borderBelow: false, ...extra,
  })
  db.displayTableItems = [
    item(1, 1, 0, { borderBelow: true }), item(2, 2, 0), item(3, 3, 1), item(4, 4, 1), item(5, 5, 0), item(6, 6, 1),
  ]
  db.displayTableMarkers = [{ id: 1, displayTableId: 1, symbol: '*', meaning: 'Interpret with caution (hypothetical example).' }]
  db.displayTableItemMarkers = [{ id: 1, displayTableItemId: 6, displayTableMarkerId: 1 }]
  return db
}

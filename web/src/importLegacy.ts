import type { Db } from './model'
import { emptyDb } from './model'

// Reads the "TableMaker Data.xml" files written by the original VB.NET program (a serialized .NET DataSet).

type Row = Record<string, string>

function readTables(xml: string): Record<string, Row[]> {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('That file is not valid XML.')
  const tables: Record<string, Row[]> = {}
  for (const rowEl of Array.from(doc.documentElement.children)) {
    const row: Row = {}
    for (const f of Array.from(rowEl.children)) row[f.localName] = f.textContent ?? ''
    ;(tables[rowEl.localName] ??= []).push(row)
  }
  return tables
}

const str = (r: Row, k: string) => r[k] ?? ''
const int = (r: Row, k: string, d = 0) => (r[k] === undefined || r[k] === '' ? d : parseInt(r[k], 10))
const num = (r: Row, k: string): number | null => (r[k] === undefined || r[k] === '' ? null : Number(r[k]))
const bool = (r: Row, k: string, d = false) => (r[k] === undefined ? d : r[k].toLowerCase() === 'true')
const day = (r: Row, k: string) => str(r, k).slice(0, 10) // 2012-05-01T00:00:00-04:00 -> 2012-05-01

/** Convert legacy XML into a Db. With `includePeople` false, all evaluee records are left out. */
export function importLegacyXml(xml: string, includePeople = true): Db {
  const t = readTables(xml)
  if (!t.Battery && !t.Scale && !t.DisplayTable && !t.Person) throw new Error('No TableMaker data was found in that file.')
  const db = emptyDb()
  const rows = (name: string) => t[name] ?? []

  if (t.ScoreType) {
    db.scoreTypes = rows('ScoreType').map(r => ({
      id: int(r, 'ScoreTypeID'), name: str(r, 'ScoreTypeName'), mean: num(r, 'Mean'), sd: num(r, 'SD'), standardScore: bool(r, 'StandardScore'),
    }))
  }
  if (t.Range) db.ranges = rows('Range').map(r => ({ id: int(r, 'RangeID'), name: str(r, 'RangeName') }))
  if (t.RangeLabel) {
    db.rangeLabels = rows('RangeLabel').map(r => ({
      id: int(r, 'RangeLabelID'), label: str(r, 'RangeLabel'), rangeId: int(r, 'RangeID'), scoreTypeId: int(r, 'ScoreTypeID'),
      lowerBound: num(r, 'LowerBound'), upperBound: num(r, 'Upperbound'),
    }))
  }
  db.batteries = rows('Battery').map(r => ({
    id: int(r, 'BatteryID'), name: str(r, 'BatteryName'), abbreviation: str(r, 'Abbreviation'), hidden: bool(r, 'HideBattery'),
  }))
  db.scales = rows('Scale').map(r => ({
    id: int(r, 'ScaleID'), name: str(r, 'ScaleName'), batteryId: int(r, 'BatteryID'), level: int(r, 'Level'),
    orderId: int(r, 'OrderID', int(r, 'ScaleID')), scoreTypeId: int(r, 'ScoreTypeID', 1),
  }))
  db.displayTables = rows('DisplayTable').map(r => ({
    id: int(r, 'DisplayTableID'), name: str(r, 'DisplayTableName'), firstColumnHeader: str(r, 'FirstColumnHeader'),
    score: bool(r, 'Score', true), percentile: bool(r, 'Percentile', true), range: bool(r, 'Range', true),
    title: str(r, 'DisplayTableTitle'), note: str(r, 'Note'), rangeId: r.RangeID ? int(r, 'RangeID') : null,
    orderId: int(r, 'OrderID', int(r, 'DisplayTableID')), hide: bool(r, 'Hide'),
  }))
  db.displayTableItems = rows('DisplayTableItem').map(r => ({
    id: int(r, 'DisplayTableItemID'), displayTableId: int(r, 'DisplayTableID'), scaleId: int(r, 'ScaleID'),
    orderId: int(r, 'OrderID', int(r, 'DisplayTableItemID')), size: int(r, 'Size', 12), italic: bool(r, 'Italic'), bold: bool(r, 'Bold'),
    allCaps: bool(r, 'AllCaps'), level: int(r, 'Level'), abbreviation: bool(r, 'Abbreviation'),
    borderAbove: bool(r, 'BorderAbove'), borderBelow: bool(r, 'BorderBelow'),
  }))
  db.displayTableMarkers = rows('DisplayTableMarker').map(r => ({
    id: int(r, 'DisplayTableMarkerID'), displayTableId: int(r, 'DisplayTableID'), symbol: str(r, 'MarkerSymbol'), meaning: str(r, 'MarkerMeaning'),
  }))
  db.displayTableItemMarkers = rows('DisplayTableItemMarker').map(r => ({
    id: int(r, 'DisplayTableItemMarkerID'), displayTableItemId: int(r, 'DisplayTableItemID'), displayTableMarkerId: int(r, 'DisplayTableMarkerID'),
  }))

  if (includePeople) {
    db.persons = rows('Person').map(r => ({
      id: int(r, 'PersonID'), firstName: str(r, 'FirstName'), lastName: str(r, 'LastName'), clientId: str(r, 'ClientID'),
      birthdate: day(r, 'Birthdate'), sex: int(r, 'Sex'),
    }))
    db.personBatteries = rows('PersonBattery').map(r => ({
      id: int(r, 'PersonBatteryID'), batteryId: int(r, 'BatteryID'), personId: int(r, 'PersonID'), administrationDate: day(r, 'AdministrationDate'),
    }))
    db.administrations = rows('PersonBatteryAdministration').map(r => ({
      id: int(r, 'PersonBatteryAdministrationID'), personId: int(r, 'PersonID'), batteryId: int(r, 'BatteryID'), personBatteryId: int(r, 'PersonBatteryID'),
    }))
    db.personBatteryScales = rows('PersonBatteryScale').map(r => ({
      id: int(r, 'PersonBatteryScaleID'), personBatteryId: int(r, 'PersonBatteryID'), scaleId: int(r, 'ScaleID'), score: num(r, 'Score'),
    }))
  }
  return db
}

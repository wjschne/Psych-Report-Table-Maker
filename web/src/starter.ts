import type { Db } from './model'
import { importLegacyXml } from './importLegacy'

/**
 * The author's library from the original program: tests, scales, score types, descriptor ranges and
 * display tables, with no case data. Loaded lazily so it only costs bytes when it is needed.
 */
export async function loadStarterLibrary(): Promise<Db> {
  const { default: xml } = await import('./starter/TableMakerData.xml?raw')
  return importLegacyXml(xml, false)
}

import { useRef, useState } from 'react'
import { demoDb } from '../demo'
import { importLegacyXml } from '../importLegacy'
import type { Db } from '../model'
import { emptyDb } from '../model'
import { replaceDb, storageError, useDb, wipeStorage } from '../store'
import { downloadBlob } from '../wordExport'
import { Check } from './common'

export function DataTab({ onReset }: { onReset: () => void }) {
  const db = useDb()
  const jsonInput = useRef<HTMLInputElement>(null)
  const xmlInput = useRef<HTMLInputElement>(null)
  const [includePeople, setIncludePeople] = useState(true)
  const [backupWithCases, setBackupWithCases] = useState(true)
  const [message, setMessage] = useState('')

  const guard = (replace: boolean) => !replace || window.confirm('This replaces everything currently stored in this browser (cases, tests, tables). Continue?')

  const saveBackup = () => {
    const out: Db = backupWithCases ? db : { ...db, persons: [], personBatteries: [], administrations: [], personBatteryScales: [] }
    const stamp = new Date().toISOString().slice(0, 10)
    downloadBlob(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }), `TableMaker_${backupWithCases ? 'backup' : 'definitions'}_${stamp}.json`)
    setMessage(backupWithCases ? 'Backup saved to your downloads. It contains case data, so store it somewhere secure.' : 'Definitions-only file saved (no cases).')
  }

  const readFile = (file: File | undefined, handler: (text: string) => void) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try { handler(String(reader.result)) } catch (e) { setMessage(`Could not import: ${e instanceof Error ? e.message : e}`) }
    }
    reader.readAsText(file)
  }

  const restoreJson = (file?: File) => readFile(file, text => {
    const data = JSON.parse(text) as Db
    if (!data || data.version !== 1 || !Array.isArray(data.batteries)) throw new Error('This is not a Table Maker backup file.')
    if (!guard(true)) return
    replaceDb(data)
    onReset()
    setMessage('Backup restored.')
  })

  const importXml = (file?: File) => readFile(file, text => {
    const data = importLegacyXml(text, includePeople)
    if (!guard(true)) return
    replaceDb(data)
    onReset()
    setMessage(`Imported ${data.batteries.length} tests, ${data.scales.length} scales, ${data.displayTables.length} display tables and ${data.persons.length} cases from the old program.`)
  })

  const clearAll = async () => {
    if (!window.confirm('Erase ALL data stored in this browser? Make a backup first if you need it. This cannot be undone.')) return
    await wipeStorage()
    replaceDb(emptyDb())
    onReset()
    setMessage('All data erased.')
  }

  return (
    <div className="main narrow">
      <h2>Your data stays on this computer</h2>
      <p>Everything you enter is stored in this browser on this device. The page makes no network requests and has no server, so nothing is uploaded anywhere. Word files are generated locally.</p>
      <ul>
        <li>Clearing site data or using a different browser or computer means the data will not be there. Save backups.</li>
        <li>Backup files contain whatever you entered, including any names. Store them as you would any confidential record.</li>
        <li>On a shared or public computer, erase the data when you are finished.</li>
      </ul>
      {storageError && <p className="error">{storageError}</p>}
      {message && <p className="notice">{message}</p>}

      <h2>Backup and restore</h2>
      <div className="toolbar">
        <button onClick={saveBackup}>Save backup (.json)</button>
        <Check checked={backupWithCases} onChange={setBackupWithCases} label="Include cases and scores" />
      </div>
      <p className="muted small">Untick the box to share just your tests, scales, score types, ranges and display tables with a colleague, without any case data.</p>
      <div className="toolbar">
        <button onClick={() => jsonInput.current?.click()}>Restore from backup…</button>
        <input ref={jsonInput} type="file" accept=".json,application/json" hidden onChange={e => { restoreJson(e.target.files?.[0]); e.target.value = '' }} />
      </div>

      <h2>Import from the old Windows program</h2>
      <p className="muted small">Use the old program's "Save All Data" to write an .xml file, then open it here.</p>
      <div className="toolbar">
        <button onClick={() => xmlInput.current?.click()}>Import old .xml export…</button>
        <input ref={xmlInput} type="file" accept=".xml,text/xml" hidden onChange={e => { importXml(e.target.files?.[0]); e.target.value = '' }} />
        <Check checked={includePeople} onChange={setIncludePeople} label="Include cases and scores" />
      </div>

      <h2>Try it out</h2>
      <div className="toolbar">
        <button onClick={() => { if (guard(db.persons.length + db.batteries.length > 0)) { replaceDb(demoDb()); onReset(); setMessage('Demo loaded: one hypothetical case, one test, one table.') } }}>Load demo data</button>
        <button onClick={clearAll}>Erase all data…</button>
      </div>
    </div>
  )
}

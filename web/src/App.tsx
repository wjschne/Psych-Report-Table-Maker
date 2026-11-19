import { useState } from 'react'
import { useDb } from './store'
import { CasesTab } from './ui/CasesTab'
import { DataTab } from './ui/DataTab'
import { ExportTab } from './ui/ExportTab'
import { ScoringTab } from './ui/ScoringTab'
import { TablesTab } from './ui/TablesTab'
import { TestsTab } from './ui/TestsTab'

const TABS = ['Cases', 'Tests', 'Scoring', 'Tables', 'Export', 'Data'] as const
type Tab = (typeof TABS)[number]

export function App() {
  const db = useDb()
  const [tab, setTab] = useState<Tab>('Cases')
  const [personId, setPersonId] = useState<number | null>(null)
  const empty = db.persons.length === 0 && db.batteries.length === 0 && db.displayTables.length === 0

  return (
    <>
      <header>
        <h1>Psych Report Table Maker</h1>
        <nav>
          {TABS.map(t => <button key={t} className={t === tab ? 'tab active' : 'tab'} onClick={() => setTab(t)}>{t}</button>)}
        </nav>
        <span className="badge" title="No data leaves this browser">Local only</span>
      </header>
      {empty && tab !== 'Data' && (
        <div className="notice banner">Nothing here yet. Open the <button className="link" onClick={() => setTab('Data')}>Data tab</button> to load the demo or import your old program's export, or start with <button className="link" onClick={() => setTab('Tests')}>Tests</button>.</div>
      )}
      {tab === 'Cases' && <CasesTab personId={personId} setPersonId={setPersonId} />}
      {tab === 'Tests' && <TestsTab />}
      {tab === 'Scoring' && <ScoringTab />}
      {tab === 'Tables' && <TablesTab personId={personId} />}
      {tab === 'Export' && <ExportTab personId={personId} setPersonId={setPersonId} />}
      {tab === 'Data' && <DataTab onReset={() => setPersonId(null)} onSelectPerson={setPersonId} />}
      <footer>Drafts only: review every table for accuracy before it goes into a report. Percentiles assume normally distributed standard scores.</footer>
    </>
  )
}

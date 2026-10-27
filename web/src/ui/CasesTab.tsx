import { useState } from 'react'
import { SEX_LABELS, nextId } from '../model'
import type { Person } from '../model'
import { update, useDb } from '../store'
import { Field, Num } from './common'

const personName = (p: Person) => [p.firstName, p.lastName].filter(Boolean).join(' ') || p.clientId || `Case ${p.id}`
const today = () => new Date().toISOString().slice(0, 10)

export function CasesTab({ personId, setPersonId }: { personId: number | null; setPersonId: (id: number | null) => void }) {
  const db = useDb()
  const person = db.persons.find(p => p.id === personId) ?? null
  const [pbId, setPbId] = useState<number | null>(null)
  const [newBattery, setNewBattery] = useState<number | ''>('')

  const visibleBatteries = db.batteries.filter(b => !b.hidden)
  const given = person ? db.personBatteries.filter(pb => pb.personId === person.id) : []
  const pb = given.find(g => g.id === pbId) ?? null
  const battery = pb ? db.batteries.find(b => b.id === pb.batteryId) : undefined

  const patchPerson = (patch: Partial<Person>) => update(d => { Object.assign(d.persons.find(p => p.id === personId)!, patch) })

  const addPerson = () => {
    const id = nextId(db.persons)
    update(d => { d.persons.push({ id, firstName: '', lastName: '', clientId: '', birthdate: '', sex: 0 }) })
    setPersonId(id)
    setPbId(null)
  }

  const deletePerson = () => {
    if (!person || !window.confirm(`Delete all data for ${personName(person)}? This cannot be undone.`)) return
    update(d => {
      const pbIds = new Set(d.personBatteries.filter(x => x.personId === person.id).map(x => x.id))
      d.personBatteryScales = d.personBatteryScales.filter(s => !pbIds.has(s.personBatteryId))
      d.administrations = d.administrations.filter(a => a.personId !== person.id)
      d.personBatteries = d.personBatteries.filter(x => x.personId !== person.id)
      d.persons = d.persons.filter(p => p.id !== person.id)
    })
    setPersonId(null)
    setPbId(null)
  }

  const addAdministration = () => {
    if (!person || newBattery === '') return
    const id = nextId(db.personBatteries)
    update(d => {
      d.personBatteries.push({ id, batteryId: newBattery, personId: person.id, administrationDate: today() })
      // The first administration of a battery is the one used in tables until the user picks another.
      if (!d.administrations.some(a => a.personId === person.id && a.batteryId === newBattery)) {
        d.administrations.push({ id: nextId(d.administrations), personId: person.id, batteryId: newBattery, personBatteryId: id })
      }
    })
    setPbId(id)
  }

  const deleteAdministration = (target: number) => {
    if (!window.confirm('Delete this administration and its scores?')) return
    update(d => {
      const victim = d.personBatteries.find(x => x.id === target)!
      d.personBatteryScales = d.personBatteryScales.filter(s => s.personBatteryId !== target)
      d.personBatteries = d.personBatteries.filter(x => x.id !== target)
      const admin = d.administrations.find(a => a.personId === victim.personId && a.batteryId === victim.batteryId)
      if (admin?.personBatteryId === target) {
        const other = d.personBatteries.find(x => x.personId === victim.personId && x.batteryId === victim.batteryId)
        if (other) admin.personBatteryId = other.id
        else d.administrations = d.administrations.filter(a => a !== admin)
      }
    })
    if (pbId === target) setPbId(null)
  }

  const setScore = (scaleId: number, score: number | null) => update(d => {
    const row = d.personBatteryScales.find(s => s.personBatteryId === pbId && s.scaleId === scaleId)
    if (row) row.score = score
    else d.personBatteryScales.push({ id: nextId(d.personBatteryScales), personBatteryId: pbId!, scaleId, score })
  })

  return (
    <div className="split">
      <aside className="sidebar">
        <div className="toolbar"><button onClick={addPerson}>+ Add case</button><button onClick={deletePerson} disabled={!person}>Delete</button></div>
        <ul className="list">
          {db.persons.map(p => (
            <li key={p.id} className={p.id === personId ? 'active' : ''} onClick={() => { setPersonId(p.id); setPbId(null) }}>
              {personName(p)}{p.clientId && (p.firstName || p.lastName) ? <small> · {p.clientId}</small> : null}
            </li>
          ))}
          {db.persons.length === 0 && <li className="muted">No cases yet. Add one, or load the demo on the Data tab.</li>}
        </ul>
      </aside>

      <section className="main">
        {!person && <p className="muted">Select or add a case.</p>}
        {person && (
          <>
            <h2>Case information</h2>
            <p className="muted small">Only a case label is needed for report tables. Names and dates of birth are optional; leave them blank to keep identifying data off this device.</p>
            <div className="grid">
              <Field label="First name"><input value={person.firstName} onChange={e => patchPerson({ firstName: e.target.value })} /></Field>
              <Field label="Last name"><input value={person.lastName} onChange={e => patchPerson({ lastName: e.target.value })} /></Field>
              <Field label="Client / case ID"><input value={person.clientId} onChange={e => patchPerson({ clientId: e.target.value })} /></Field>
              <Field label="Birthdate (optional)"><input type="date" value={person.birthdate} onChange={e => patchPerson({ birthdate: e.target.value })} /></Field>
              <Field label="Sex">
                <select value={person.sex} onChange={e => patchPerson({ sex: Number(e.target.value) })}>
                  {SEX_LABELS.map((s, i) => <option key={s} value={i}>{s}</option>)}
                </select>
              </Field>
            </div>

            <h2>Tests given</h2>
            <div className="toolbar">
              <select value={newBattery} onChange={e => setNewBattery(e.target.value === '' ? '' : Number(e.target.value))}>
                <option value="">Select a test…</option>
                {visibleBatteries.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <button onClick={addAdministration} disabled={newBattery === ''}>Add test given</button>
              {visibleBatteries.length === 0 && <span className="muted small">Define tests on the Tests tab first.</span>}
            </div>

            {given.length > 0 && (
              <table className="data">
                <thead><tr><th>Test</th><th>Date given</th><th>Used in tables</th><th /></tr></thead>
                <tbody>
                  {given.map(g => {
                    const b = db.batteries.find(x => x.id === g.batteryId)
                    const admin = db.administrations.find(a => a.personId === g.personId && a.batteryId === g.batteryId)
                    const repeats = given.filter(x => x.batteryId === g.batteryId).length > 1
                    return (
                      <tr key={g.id} className={g.id === pbId ? 'active' : ''} onClick={() => setPbId(g.id)}>
                        <td>{b?.name ?? '(deleted test)'}</td>
                        <td><input type="date" value={g.administrationDate} onChange={e => update(d => { d.personBatteries.find(x => x.id === g.id)!.administrationDate = e.target.value })} /></td>
                        <td>
                          {repeats
                            ? <input type="radio" name={`admin-${g.batteryId}`} checked={admin?.personBatteryId === g.id}
                                onChange={() => update(d => { d.administrations.find(a => a.personId === g.personId && a.batteryId === g.batteryId)!.personBatteryId = g.id })} />
                            : <span className="muted">✓</span>}
                        </td>
                        <td><button onClick={e => { e.stopPropagation(); deleteAdministration(g.id) }}>Delete</button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}

            {pb && battery && (
              <>
                <h2>Scores: {battery.name}</h2>
                <table className="data">
                  <thead><tr><th>Scale</th><th>Score type</th><th>Score</th></tr></thead>
                  <tbody>
                    {db.scales.filter(s => s.batteryId === battery.id).sort((a, b) => a.orderId - b.orderId).map(s => {
                      const st = db.scoreTypes.find(t => t.id === s.scoreTypeId)
                      const row = db.personBatteryScales.find(r => r.personBatteryId === pb.id && r.scaleId === s.id)
                      const heading = st?.id === 9
                      return (
                        <tr key={s.id}>
                          <td style={{ paddingLeft: 8 + 18 * s.level, fontWeight: s.level === 0 ? 600 : 400 }}>{s.name}</td>
                          <td className="muted small">{st?.name}</td>
                          <td className={heading ? 'blocked' : ''}>{heading ? '' : <Num value={row?.score ?? null} onChange={v => setScore(s.id, v)} width={80} />}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}

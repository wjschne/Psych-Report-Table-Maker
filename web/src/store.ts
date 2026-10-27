import { useSyncExternalStore } from 'react'
import { del, get, set } from 'idb-keyval'
import type { Db } from './model'
import { emptyDb } from './model'

// All data lives in this browser only (IndexedDB, with localStorage as a fallback).
// Nothing is ever sent over the network; the page's Content-Security-Policy forbids it.
const KEY = 'psych-report-table-maker-db'

let db: Db = emptyDb()
let loaded = false
const listeners = new Set<() => void>()
let saveTimer: ReturnType<typeof setTimeout> | undefined
export let storageError: string | null = null

const emit = () => listeners.forEach(l => l())

async function persist() {
  try {
    await set(KEY, db)
    storageError = null
  } catch (e) {
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
      storageError = null
    } catch {
      storageError = 'Browser storage is unavailable (private browsing?). Use Data > Save backup so you do not lose your work.'
    }
  }
  emit()
}

function scheduleSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(persist, 300)
}

/** Fill in anything an older saved database lacks so newer code can rely on it. */
function normalize(raw: Partial<Db>): Db {
  const base = emptyDb()
  return { ...base, ...raw, settings: { ...base.settings, ...raw.settings } } as Db
}

export async function loadStore(): Promise<void> {
  try {
    const saved = (await get<Db>(KEY)) ?? JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved) db = normalize(saved)
  } catch {
    /* start empty */
  }
  loaded = true
  emit()
}

export const isLoaded = () => loaded
export const getDb = () => db

/** Replace the whole database (used by import and reset). */
export function replaceDb(next: Db) {
  db = normalize(next)
  scheduleSave()
  emit()
}

/** Change the database. The recipe mutates a deep copy; subscribers are notified and the result is saved. */
export function update(recipe: (draft: Db) => void) {
  const draft = structuredClone(db)
  recipe(draft)
  db = draft
  scheduleSave()
  emit()
}

export async function wipeStorage() {
  clearTimeout(saveTimer)
  await del(KEY).catch(() => undefined)
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
}

export function useDb(): Db {
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => db,
  )
}

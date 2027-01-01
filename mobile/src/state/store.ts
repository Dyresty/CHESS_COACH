import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSyncExternalStore } from 'react'
import { initialState } from '../../../core/state'
import { reviveCard } from '../../../core/srs'
import type { State } from '../../../core/types'

const OLD_KEY = 'chess-coach:v1'
const META = 'chess-coach:v2:parts'
const part = (i: number) => `chess-coach:v2:${i}`
/** Android can't read back a stored value over about 2 MB, so the saved state is split into smaller ones. */
const PART_SIZE = 400_000

async function read(): Promise<string | null> {
  const parts = Number(await AsyncStorage.getItem(META))
  if (!parts) return AsyncStorage.getItem(OLD_KEY)
  const chunks: string[] = []
  for (let i = 0; i < parts; i++) chunks.push((await AsyncStorage.getItem(part(i))) ?? '')
  return chunks.join('')
}

/** One transaction, so a crash never leaves half a save. */
async function write(text: string) {
  const parts = Math.ceil(text.length / PART_SIZE)
  await AsyncStorage.multiSet([[META, String(parts)], ...Array.from({ length: parts }, (_, i): [string, string] => [part(i), text.slice(i * PART_SIZE, (i + 1) * PART_SIZE)])])
  void AsyncStorage.removeItem(OLD_KEY).catch(() => undefined)
}

let state: State = initialState
const listeners = new Set<() => void>()
let saveTimer: ReturnType<typeof setTimeout> | null = null

export async function hydrate() {
  try {
    const raw = await read()
    if (raw) {
      const parsed = JSON.parse(raw) as State
      for (const m of Object.values(parsed.mistakes)) m.card = reviveCard(m.card)
      state = { ...initialState, ...parsed, settings: { ...initialState.settings, ...parsed.settings } }
    }
  } catch {
    state = initialState
  }
  listeners.forEach((l) => l())
}

export function getState(): State {
  return state
}

export function setState(update: (s: State) => State) {
  state = update(state)
  listeners.forEach((l) => l())
  // Batch writes: a drill session updates state on every answer.
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void write(JSON.stringify(state)).catch(() => undefined), 300)
}

/** Subscribe to a slice of state. The selector must return a stable reference (a slice, not a new object). */
export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => select(state),
  )
}

export function resetAll() {
  setState(() => initialState)
}

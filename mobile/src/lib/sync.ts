import { useSyncExternalStore } from 'react'
import { analyseGame } from '../../../core/analyse'
import { ChessComError, fetchRecentGames } from '../../../core/chesscom'
import { engine } from '../engine/engine'
import { getState, setState } from '../state/store'

export interface SyncStatus {
  phase: 'idle' | 'fetching' | 'checking'
  /** While checking: which game, out of how many, and how far into it. */
  game: number
  games: number
  fraction: number
  /** What the last run ended with. */
  result?: { added: number } | { error: string }
}

const AUTO_EVERY = 10 * 60 * 1000
const CHECK_LATEST = 10

let status: SyncStatus = { phase: 'idle', game: 0, games: 0, fraction: 0 }
const listeners = new Set<() => void>()
const set = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch }
  listeners.forEach((l) => l())
}

export const useSync = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )

/**
 * Gets new games from chess.com and checks the latest ones with Stockfish, in the background.
 * Runs by itself when the app opens or comes back to the front; `force` is for the refresh button.
 */
export async function sync(force = false) {
  const { settings, lastSync } = getState()
  if (!settings.username || status.phase !== 'idle') return
  if (!force && lastSync && Date.now() - lastSync < AUTO_EVERY) return
  set({ phase: 'fetching', result: undefined })
  let added = 0
  try {
    const games = await fetchRecentGames(settings.username, { limit: 20, timeClass: settings.timeClass === 'all' ? undefined : settings.timeClass })
    // The username may have changed while the download ran.
    if (getState().settings.username !== settings.username) return
    setState((s) => {
      const library = { ...(s.library ?? {}) }
      for (const g of games) if (!s.games[g.id]?.review) library[g.id] = g
      return { ...s, library, lastSync: Date.now() }
    })
    const fresh = games.slice(0, CHECK_LATEST).filter((g) => !getState().games[g.id])
    for (let i = 0; i < fresh.length; i++) {
      set({ phase: 'checking', game: i + 1, games: fresh.length, fraction: 0 })
      try {
        const { summary, mistakes } = await analyseGame(fresh[i], engine.evaluate, { onProgress: (done, total) => set({ fraction: done / total }) })
        if (getState().settings.username !== settings.username) return
        saveAnalysis(summary, mistakes)
        added++
      } catch (e) {
        // One unreadable game shouldn't stop the rest.
        console.warn('Skipped game', fresh[i].url, e)
      }
    }
    set({ result: { added } })
  } catch (e) {
    set({ result: { error: e instanceof ChessComError ? e.message : 'Something went wrong while getting your games. Try again.' } })
  } finally {
    set({ phase: 'idle' })
  }
}

type Analysis = Awaited<ReturnType<typeof analyseGame>>

/** Stores a checked game and its mistakes. The downloaded copy is dropped, since the checked one includes the moves. */
export function saveAnalysis(summary: Analysis['summary'], mistakes: Analysis['mistakes']) {
  setState((s) => {
    const merged = { ...s.mistakes }
    for (const m of mistakes) merged[m.id] ??= m
    const library = { ...(s.library ?? {}) }
    delete library[summary.id]
    return { ...s, library, games: { ...s.games, [summary.id]: summary }, mistakes: merged }
  })
}

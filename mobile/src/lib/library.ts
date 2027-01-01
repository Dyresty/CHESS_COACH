import { analyseGame } from '../../../core/analyse'
import { fetchRecentGames } from '../../../core/chesscom'
import type { ImportedGame, State } from '../../../core/types'
import { engine } from '../engine/engine'
import { getState, setState } from '../state/store'
import { saveAnalysis } from './sync'

/** Downloads more of your game list from chess.com (no checking yet). Returns how many games chess.com had, up to `limit`. */
export async function loadHistory(limit: number): Promise<number> {
  const { username, timeClass } = getState().settings
  const games = await fetchRecentGames(username, { limit, timeClass: timeClass === 'all' ? undefined : timeClass, months: 36 })
  setState((s) => {
    const library = { ...(s.library ?? {}) }
    for (const g of games) if (!s.games[g.id]?.review) library[g.id] = g
    return { ...s, library }
  })
  return games.length
}

/** Every game we know about, newest first. */
export function allGames(games: State['games'], library: State['library']): ImportedGame[] {
  const map = new Map<string, ImportedGame>()
  for (const g of Object.values(games)) {
    if (g.pgn) map.set(g.id, { id: g.id, url: g.url, pgn: g.pgn, endTime: g.endTime, timeClass: '', userColor: g.userColor, opponent: g.opponent, result: g.result, userRating: g.userRating })
  }
  for (const g of Object.values(library ?? {})) map.set(g.id, g)
  return [...map.values()].sort((a, b) => b.endTime - a.endTime)
}

/** Checks one game (or an old one without move labels) and saves it, mistakes included. */
export async function reviewOne(game: ImportedGame, onProgress: (fraction: number) => void) {
  const { summary, mistakes } = await analyseGame(game, engine.evaluate, { onProgress: (done, total) => onProgress(done / total) })
  saveAnalysis(summary, mistakes)
}

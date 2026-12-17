import { analyseGame } from '../../../core/analyse'
import { fetchRecentGames } from '../../../core/chesscom'
import type { ImportedGame, State } from '../../../core/types'
import { engine } from '../engine/engine'
import { getState, setState } from '../state/store'

/** Downloads your game list from chess.com (no analysis yet). Returns how many games are in it. */
export async function refreshLibrary(limit: number): Promise<number> {
  const { username, timeClass } = getState().settings
  const games = await fetchRecentGames(username, { limit, timeClass: timeClass === 'all' ? undefined : timeClass, months: 36 })
  setState((s) => {
    const library = { ...(s.library ?? {}) }
    for (const g of games) library[g.id] = g
    return { ...s, library }
  })
  return games.length
}

/** Every game we know about: downloaded ones plus any analysed before the history list existed. */
export function allGames(games: State['games'], library: State['library']): ImportedGame[] {
  const map = new Map<string, ImportedGame>()
  for (const g of Object.values(games)) {
    if (g.pgn) map.set(g.id, { id: g.id, url: g.url, pgn: g.pgn, endTime: g.endTime, timeClass: '', userColor: g.userColor, opponent: g.opponent, result: g.result, userRating: g.userRating })
  }
  for (const g of Object.values(library ?? {})) map.set(g.id, g)
  return [...map.values()].sort((a, b) => b.endTime - a.endTime)
}

/** Analyses one game (or re-analyses an old one without move labels) and saves it, mistakes included. */
export async function reviewOne(game: ImportedGame, onProgress: (fraction: number) => void) {
  const { summary, mistakes } = await analyseGame(game, engine.evaluate, { depth: 11, onProgress: (done, total) => onProgress(done / total) })
  setState((s) => {
    const merged = { ...s.mistakes }
    for (const m of mistakes) merged[m.id] ??= m
    return { ...s, games: { ...s.games, [summary.id]: summary }, mistakes: merged }
  })
}

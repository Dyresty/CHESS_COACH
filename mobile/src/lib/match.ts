import { Chess } from 'chess.js'
import { router } from 'expo-router'
import { BOT_LEVELS, type BotLevel } from '../../../core/bot'
import type { BotGame, Color, ImportedGame } from '../../../core/types'
import { getState, setState } from '../state/store'

export type Slot = 'botGame' | 'practice'

/** Play on from a position in one of your games. */
export function startPractice(game: Omit<BotGame, 'moves' | 'startedAt'>) {
  setState((s) => ({ ...s, practice: { ...game, moves: [], startedAt: Date.now() } }))
  router.push({ pathname: '/match', params: { slot: 'practice' } })
}

export function startFullGame(userColor: Color) {
  setState((s) => ({ ...s, botGame: { startFen: new Chess().fen(), moves: [], userColor, startedAt: Date.now() } }))
  resumeFullGame()
}

export const resumeFullGame = () => router.push({ pathname: '/match', params: { slot: 'botGame' } })

export const botLevel = (): BotLevel => getState().settings.botLevel ?? 'gentle'

/** Files a finished bot game next to your chess.com games, ready for review. Returns its id. */
export function fileGame(game: BotGame, result: ImportedGame['result']): string {
  const c = new Chess()
  for (const u of game.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  const id = `bot:${game.startedAt}`
  const filed: ImportedGame = { id, url: '', pgn: c.pgn(), endTime: Date.now(), timeClass: 'bot', userColor: game.userColor, opponent: `${BOT_LEVELS[botLevel()].label} bot`, result }
  setState((s) => ({ ...s, botGame: undefined, library: { ...s.library, [id]: filed } }))
  return id
}

import { Chess } from 'chess.js'
import { PUZZLES, THREAT_POSITIONS } from './puzzles.generated'
import { buildSafetyQuiz, buildSession, type SafetyQuestion } from './session'
import { isBotGame, today } from './state'
import { threatsAgainst, type Threat } from './threats'
import type { Color, Mistake, PuzzleTheme, State } from './types'

export type Exercise =
  | { kind: 'fix'; id: string; mistake: Mistake }
  | { kind: 'threat'; id: string; fen: string; color: Color; last: string; lastSan: string; threats: Threat[]; own: boolean }
  | { kind: 'safe'; id: string; q: SafetyQuestion }
  | { kind: 'puzzle'; id: string; theme: PuzzleTheme; fen: string; line: string[] }

export type ExerciseKind = Exercise['kind']

export const DAILY_SIZES = [6, 12, 20] as const
export const LEVEL_SIZE = 10

const sample = <T,>(list: T[], n: number, random: () => number): T[] => {
  const pool = [...list]
  const out: T[] = []
  while (pool.length && out.length < n) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
  return out
}

function threatExercise(fen: string, last: string, lastSan: string, own: boolean): Exercise | null {
  const color = fen.split(' ')[1] as Color
  const all = threatsAgainst(fen, color)
  if (!all) return null
  const big = all.filter((t) => t.gain >= 2)
  // A lone pawn under attack makes "nothing is in danger" a trick answer, so leave those out.
  if (!big.length && all.length) return null
  return { kind: 'threat', id: `t:${fen}`, fen, color, last, lastSan, threats: big, own }
}

/** Positions where you have to name what the last move attacks: from your own games first, then the built-in set. */
export function buildThreats(state: State, n: number, random = Math.random): Exercise[] {
  const out: Exercise[] = []
  const games = Object.values(state.games).filter((g) => g.pgn).sort((a, b) => b.endTime - a.endTime).slice(0, 20)
  // Most of your own positions show a real threat, so the built-in set supplies the quiet ones.
  const fromOwn = Math.ceil(n * 0.6)
  for (const g of sample(games, fromOwn, random)) {
    const c = new Chess()
    try {
      c.loadPgn(g.pgn!)
    } catch {
      continue
    }
    const spots = c.history({ verbose: true }).filter((m, i) => m.color !== g.userColor && i > 7)
    for (const m of sample(spots, 12, random)) {
      const ex = threatExercise(m.after, m.lan, m.san, true)
      if (ex?.kind === 'threat' && ex.threats.length) {
        out.push(ex)
        break
      }
    }
  }
  for (const t of sample(THREAT_POSITIONS, n * 2, random)) {
    if (out.length >= n) break
    const ex = threatExercise(t.fen, t.last, '', false)
    if (ex) out.push(ex)
  }
  return sample(out, n, random)
}

/** The next puzzles on a ladder, easiest first. Starts over after the last one. */
export function buildPuzzles(state: State, theme: PuzzleTheme, n: number): Exercise[] {
  const list = PUZZLES[theme]
  const start = state.ladder?.[theme] ?? 0
  return Array.from({ length: Math.min(n, list.length) }, (_, i) => {
    const at = (start + i) % list.length
    return { kind: 'puzzle', id: `p:${theme}:${at}`, theme, ...list[at] }
  })
}

export function buildSafe(state: State, n: number): Exercise[] {
  return buildSafetyQuiz(state, n).map((q) => ({ kind: 'safe', id: q.id, q }))
}

export const asFixes = (list: Mistake[]): Exercise[] => list.map((mistake) => ({ kind: 'fix', id: mistake.id, mistake }))

export function ladderLevel(state: State, theme: PuzzleTheme) {
  const done = state.ladder?.[theme] ?? 0
  const total = PUZZLES[theme].length
  return { level: Math.floor((done % total) / LEVEL_SIZE) + 1, levels: Math.ceil(total / LEVEL_SIZE), done: Math.min(done, total), total }
}

export interface DailyPlan {
  size: number
  done: number
  left: number
  parts: { threat: number; fix: number; mate: number; free: number }
}

/** What's left of today's training. Your own mistakes come first; puzzles fill the rest. */
export function dailyPlan(state: State, now = new Date()): DailyPlan {
  const size = state.settings.dailySize ?? 12
  const done = state.daily?.day === today(now) ? state.daily.done : 0
  const left = Math.max(0, size - done)
  const fix = Math.min(Math.round(left * 0.5), buildSession(state, now).length)
  const threat = Math.min(left - fix, Math.ceil(left * 0.25))
  const rest = left - fix - threat
  const mate = rest > 3 ? Math.ceil(rest / 2) : rest
  return { size, done, left, parts: { threat, fix, mate, free: rest - mate } }
}

export function buildDaily(state: State, now = new Date(), random = Math.random): Exercise[] {
  const { parts } = dailyPlan(state, now)
  return [
    ...buildThreats(state, parts.threat, random),
    ...asFixes(buildSession(state, now).slice(0, parts.fix)),
    ...buildPuzzles(state, 'free', parts.free),
    ...buildPuzzles(state, 'mate1', parts.mate),
  ]
}

/** Two minutes before a real game: look for threats, then a few of your own mistakes of the kind you make most. */
export function buildWarmup(state: State, now = new Date(), random = Math.random): Exercise[] {
  const fixes = asFixes(buildSession(state, now).slice(0, 2))
  return [...buildThreats(state, 3, random), ...fixes, ...buildPuzzles(state, 'mate1', 5 - fixes.length - 2)]
}

/** chess.com games only, newest first. */
export const ratedGames = (state: State) =>
  Object.values(state.games)
    .filter((g) => !isBotGame(g.id))
    .sort((a, b) => b.endTime - a.endTime)

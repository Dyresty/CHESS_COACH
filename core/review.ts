import { Chess, type Move, type Square } from 'chess.js'
import type { Color, EvalResult } from './types'
import { negate, winChance } from './winprob'

/** Move labels in the spirit of chess.com's Game Review, worked out from our own engine. */
export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'forced'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'

export const MOVE_CLASSES: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder']

export const CLASS_INFO: Record<MoveClass, { label: string; glyph: string; meaning: string }> = {
  brilliant: { label: 'Brilliant', glyph: '!!', meaning: 'A top move that gives up material on purpose, and it works.' },
  great: { label: 'Great', glyph: '!', meaning: 'Found the move that punishes the other player’s mistake.' },
  best: { label: 'Best', glyph: '★', meaning: 'The engine’s first choice.' },
  excellent: { label: 'Excellent', glyph: '✓', meaning: 'Almost as good as the best move.' },
  good: { label: 'Good', glyph: '✓', meaning: 'A fine move. A slightly better one existed.' },
  book: { label: 'Book', glyph: '≡', meaning: 'A normal opening move.' },
  forced: { label: 'Forced', glyph: '→', meaning: 'The only legal move.' },
  inaccuracy: { label: 'Inaccuracy', glyph: '?!', meaning: 'Not a disaster, but it gave away some of the advantage.' },
  mistake: { label: 'Mistake', glyph: '?', meaning: 'Made the position clearly worse.' },
  miss: { label: 'Miss', glyph: '✕', meaning: 'The other player just made a mistake, and this move let it go.' },
  blunder: { label: 'Blunder', glyph: '??', meaning: 'Threw away a lot, often a piece or the game.' },
}

/** Drops in the mover's winning chances (0 to 1). Mistake and blunder match the drill thresholds. */
const EXCELLENT = 0.02
const GOOD = 0.05
const INACCURACY = 0.12
const MISTAKE = 0.2
const BOOK_PLIES = 10
/** The other side's previous move gave away at least this much. */
const GIFT = 0.12

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

export interface MoveReview {
  cls: MoveClass
  /** The engine's best move in SAN, when the played move wasn't it. */
  best?: string
  bestUci?: string
}

export interface GameReview {
  moves: MoveReview[]
  accuracy: Record<Color, number>
}

/** Per-move accuracy from the drop in winning chances, using lichess's formula. */
function moveAccuracy(drop: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * drop * 100) - 3.1669
  return Math.max(0, Math.min(100, a))
}

/** Squares of our knights or bigger that the side to move can win: loose, or attacked by something cheaper. */
function enPrise(chess: Chess, us: Color, ignoreBelow = 0): Set<string> {
  const out = new Set<string>()
  for (const capture of chess.moves({ verbose: true })) {
    if (!capture.captured) continue
    const value = VALUE[capture.captured]
    if (value < 3 || value <= ignoreBelow) continue
    if (VALUE[capture.piece] < value || !chess.isAttacked(capture.to as Square, us)) out.add(capture.to)
  }
  return out
}

/** Did `move` put a piece where the opponent can win it, which wasn't already the case before? That's a sacrifice. */
function isSacrifice(move: Move): boolean {
  const us = move.color
  const after = enPrise(new Chess(move.after), us, VALUE[move.captured ?? ''] ?? 0)
  if (!after.size) return false
  // The same position with the opponent to move, to see what was already hanging.
  const parts = move.before.split(' ')
  parts[1] = us === 'w' ? 'b' : 'w'
  parts[3] = '-'
  let before = new Set<string>()
  try {
    const flipped = new Chess(parts.join(' '))
    if (!flipped.inCheck()) before = enPrise(flipped, us)
  } catch {
    // A position that can't be flipped (their king in check) just counts as nothing hanging.
  }
  for (const square of after) if (square === move.to || !before.has(square)) return true
  return false
}

/**
 * Labels every move of a game, for both players. `evals[i]` is the engine's view of the position
 * before ply i, from the side to move; there is one more eval than there are moves.
 */
export function reviewGame(history: Move[], evals: EvalResult[]): GameReview {
  const drops: number[] = []
  const moves: MoveReview[] = history.map((move, i) => {
    const before = evals[i]
    const after = evals[i + 1]
    const mover = winChance(before.score)
    const moverAfter = winChance(negate(after.score))
    const isBest = before.bestmove === move.lan
    const drop = isBest ? 0 : Math.max(0, mover - moverAfter)
    drops.push(drop)
    const gift = i > 0 && drops[i - 1] >= GIFT

    let cls: MoveClass
    if (new Chess(move.before).moves().length === 1) cls = 'forced'
    else if (drop >= MISTAKE) cls = 'blunder'
    else if (drop >= GOOD && gift) cls = 'miss'
    else if (drop >= INACCURACY) cls = 'mistake'
    else if (drop >= GOOD) cls = 'inaccuracy'
    else if (drop < EXCELLENT && moverAfter >= 0.5 && mover < 0.95 && isSacrifice(move)) cls = 'brilliant'
    else if (drop < EXCELLENT && gift && moverAfter >= 0.6) cls = 'great'
    else if (i < BOOK_PLIES && drop < EXCELLENT && Math.abs(moverAfter - 0.5) < 0.15) cls = 'book'
    else if (isBest || drop < 0.005) cls = 'best'
    else if (drop < EXCELLENT) cls = 'excellent'
    else cls = 'good'

    const review: MoveReview = { cls }
    if (!isBest && before.bestmove && before.bestmove !== '(none)' && drop >= EXCELLENT) {
      try {
        review.best = new Chess(move.before).move({ from: before.bestmove.slice(0, 2), to: before.bestmove.slice(2, 4), promotion: before.bestmove[4] }).san
        review.bestUci = before.bestmove
      } catch {
        // An engine move that doesn't fit the position is simply not shown.
      }
    }
    return review
  })

  const accuracy = { w: 0, b: 0 }
  for (const color of ['w', 'b'] as const) {
    const mine = drops.filter((_, i) => history[i].color === color)
    accuracy[color] = mine.length ? Math.round((mine.reduce((sum, d) => sum + moveAccuracy(d), 0) / mine.length) * 10) / 10 : 0
  }
  return { moves, accuracy }
}

/** How many of each label a player got. */
export function classCounts(history: { color: Color }[], moves: MoveReview[], color: Color): Partial<Record<MoveClass, number>> {
  const counts: Partial<Record<MoveClass, number>> = {}
  moves.forEach((m, i) => {
    if (history[i]?.color === color) counts[m.cls] = (counts[m.cls] ?? 0) + 1
  })
  return counts
}

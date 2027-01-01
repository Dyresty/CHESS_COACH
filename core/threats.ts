import { Chess, type Move, type Square } from 'chess.js'
import type { Color } from './types'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
export const PIECE_NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

const winnings = (m: Move) => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0)

/** The cheapest legal way for the side to move to capture on `square`. */
function cheapestCapture(chess: Chess, square: string): Move | undefined {
  return chess
    .moves({ verbose: true })
    .filter((m) => m.to === square && m.captured)
    .sort((a, b) => VALUE[a.piece] - VALUE[b.piece])[0]
}

/** Material the side to move wins by starting a trade on `square`, with both sides free to stop. */
function exchange(chess: Chess, square: string): number {
  const m = cheapestCapture(chess, square)
  if (!m) return 0
  chess.move(m)
  const gain = winnings(m) - exchange(chess, square)
  chess.undo()
  return Math.max(0, gain)
}

/** Material won (or lost, if negative) by playing this capture and letting the trade on that square run its course. */
export function captureGain(fen: string, uci: string): number {
  const chess = new Chess(fen)
  const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return winnings(m) - exchange(chess, m.to)
}

export interface Threat {
  square: Square
  piece: string
  /** The attacking move. */
  by: { from: string; to: string; san: string }
  gain: number
}

/**
 * Pieces of `owner` that the other side could win material on if it were their turn now, biggest first.
 * Returns null when the question makes no sense (someone is in check).
 */
export function threatsAgainst(fen: string, owner: Color): Threat[] | null {
  const parts = fen.split(' ')
  if (new Chess(fen).inCheck()) return null
  if (parts[1] === owner) {
    parts[1] = other(owner)
    parts[3] = '-'
  }
  let chess: Chess
  try {
    chess = new Chess(parts.join(' '))
  } catch {
    return null
  }
  const squares = new Set(chess.moves({ verbose: true }).filter((m) => m.captured).map((m) => m.to))
  const out: Threat[] = []
  for (const square of squares) {
    const gain = exchange(chess, square)
    if (gain < 1) continue
    const m = cheapestCapture(chess, square)!
    out.push({ square, piece: m.captured!, by: { from: m.from, to: m.to, san: m.san }, gain })
  }
  return out.sort((a, b) => b.gain - a.gain)
}

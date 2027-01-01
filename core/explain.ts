import { Chess, type Move } from 'chess.js'
import { PIECE_NAMES, captureGain, other, threatsAgainst } from './threats'
import type { Color } from './types'

const parse = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

function play(fen: string, uci: string): Move | null {
  try {
    return new Chess(fen).move(parse(uci))
  } catch {
    return null
  }
}

/** Where the captured piece stood (differs from the target square only for en passant). */
const capturedOn = (m: Move) => (m.isEnPassant() ? m.to[0] + m.from[1] : m.to)

/**
 * Says in one or two plain sentences what a bad move allowed, given the opponent's best reply.
 * `you` switches between talking to the player about their own move and about the opponent's.
 */
export function explainBad(fen: string, uci: string, reply: string | undefined, you = true): string {
  const played = play(fen, uci)
  const answer = played && reply ? play(played.after, reply) : null
  const [your, they] = you ? ['your', 'They'] : ['their', 'You']
  if (!played || !answer) return 'A clearly stronger move was there.'
  if (answer.san.endsWith('#')) return `It allows checkmate right away with ${answer.san}.`
  if (answer.captured) {
    const gain = captureGain(played.after, reply!)
    const name = PIECE_NAMES[answer.captured]
    const square = capturedOn(answer)
    if (gain >= 1) {
      const free = gain >= ({ p: 1, n: 3, b: 3, r: 5, q: 9 } as Record<string, number>)[answer.captured]
      const taken = free ? `${they} take it for free with ${answer.san}.` : `${they} take it with ${answer.san} and come out ahead in the trade.`
      if (square === played.to) return `${cap(your)} ${name} isn’t safe on ${square}. ${taken}`
      const before = threatsAgainst(fen, played.color as Color)
      if (before?.some((t) => t.square === square)) return `${cap(your)} ${name} on ${square} was already under attack, and this left it there. ${taken}`
      return `It leaves ${your} ${name} on ${square} unprotected. ${taken}`
    }
  }
  if (answer.san.endsWith('+')) return `It allows ${answer.san}, a check that leads to trouble.`
  const next = threatsAgainst(answer.after, played.color as Color)
  // After a quiet reply, name the biggest thing it attacks.
  const big = next?.find((t) => t.gain >= 2)
  if (big) return `It allows ${answer.san}, which attacks ${your} ${PIECE_NAMES[big.piece]} on ${big.square}.`
  return `It allows ${answer.san}, and the position gets much harder to hold.`
}

/** Says what the best move achieves, or null when there is nothing simple to say. */
export function explainBest(fen: string, uci: string, line: string[] = []): string | null {
  const m = play(fen, uci)
  if (!m) return null
  if (m.san.endsWith('#')) return `${m.san} is checkmate.`
  if (line.some((san) => san.endsWith('#'))) return `${m.san} starts a forced checkmate.`
  if (m.captured && captureGain(fen, uci) >= 1) return `${m.san} wins the ${PIECE_NAMES[m.captured]} on ${capturedOn(m)}.`
  if (new Chess(fen).inCheck()) return `${m.san} gets your king out of check.`
  const me = m.color as Color
  const danger = threatsAgainst(fen, me)?.find((t) => t.gain >= 2)
  if (danger) {
    const still = threatsAgainst(m.after, me)?.some((t) => t.gain >= 2)
    if (still === false) {
      return danger.square === m.from
        ? `${m.san} moves your ${PIECE_NAMES[danger.piece]} out of danger.`
        : `${m.san} protects your ${PIECE_NAMES[danger.piece]} on ${danger.square}.`
    }
  }
  // Only threats the move creates, not ones that were there already.
  const had = new Set(threatsAgainst(fen, other(me))?.map((t) => t.square))
  const target = threatsAgainst(m.after, other(me))?.find((t) => t.gain >= 2 && !had.has(t.square))
  if (target) return `${m.san} attacks the ${PIECE_NAMES[target.piece]} on ${target.square}.`
  return null
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

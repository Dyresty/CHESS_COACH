import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { chooseBotMove } from '../core/bot'
import { explainBad, explainBest } from '../core/explain'
import { buildDaily, buildThreats, dailyPlan } from '../core/plan'
import { PUZZLES, THREAT_POSITIONS } from '../core/puzzles.generated'
import { initialState, today } from '../core/state'
import { captureGain, threatsAgainst } from '../core/threats'
import type { Color } from '../core/types'

const after = (...moves: string[]) => {
  const c = new Chess()
  for (const m of moves) c.move(m)
  return c.fen()
}
const play = (c: Chess, uci: string) => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

describe('threatsAgainst', () => {
  it('finds a knight attacked by a pawn', () => {
    const fen = after('e4', 'Nc6', 'd4', 'Nf6', 'd5')
    expect(threatsAgainst(fen, 'b')?.[0]).toMatchObject({ square: 'c6', piece: 'n', by: { from: 'd5' } })
  })

  it('ignores a piece that is attacked but protected', () => {
    // Bb5 attacks the knight on c6, which two pawns protect.
    expect(threatsAgainst(after('e4', 'e5', 'Nf3', 'Nc6', 'Bb5'), 'b')).toEqual([])
  })

  it('has no answer while someone is in check', () => {
    expect(threatsAgainst(after('e4', 'f5', 'Qh5'), 'b')).toBeNull()
  })

  it('counts a whole trade, not just the first capture', () => {
    const fen = after('e4', 'e5', 'Nf3', 'Nc6')
    expect(captureGain(fen, 'f3e5')).toBe(1 - 3)
  })
})

describe('explanations', () => {
  it('says a piece was put on an unsafe square', () => {
    expect(explainBad(after('e4', 'e5', 'Nf3'), 'd8h4', 'f3h4')).toBe('Your queen isn’t safe on h4. They take it for free with Nxh4.')
  })
  it('says a threat was ignored', () => {
    expect(explainBad(after('e4', 'Nc6', 'd4', 'Nf6', 'd5'), 'a7a6', 'd5c6')).toContain('Your knight on c6 was already under attack')
  })
  it('says a move allows checkmate', () => {
    expect(explainBad(after('e4', 'e5', 'Qh5', 'Nc6', 'Bc4'), 'g8f6', 'h5f7')).toContain('checkmate right away with Qxf7#')
  })
  it('says a move answers a check', () => {
    expect(explainBest(after('e4', 'f5', 'Qh5'), 'g7g6')).toBe('g6 gets your king out of check.')
  })
  it('names what the best move wins', () => {
    expect(explainBest(after('e4', 'e5', 'Nf3', 'Qh4'), 'f3h4')).toBe('Nxh4 wins the queen on h4.')
  })
})

describe('built-in positions', () => {
  it('has puzzles that do what they say', () => {
    for (const [theme, n] of [['mate1', 1], ['mate2', 3]] as const) {
      expect(PUZZLES[theme].length).toBeGreaterThanOrEqual(60)
      for (const z of PUZZLES[theme]) {
        const c = new Chess(z.fen)
        for (const u of z.line) play(c, u)
        expect(z.line).toHaveLength(n)
        expect(c.isCheckmate()).toBe(true)
      }
    }
    for (const z of PUZZLES.free) expect(captureGain(z.fen, z.line[0])).toBeGreaterThanOrEqual(3)
  })

  it('has threat positions with and without a threat', () => {
    const answers = THREAT_POSITIONS.map((t) => threatsAgainst(t.fen, t.fen.split(' ')[1] as Color)!.length > 0)
    expect(answers.filter(Boolean).length).toBeGreaterThan(50)
    expect(answers.filter((a) => !a).length).toBeGreaterThan(20)
  })
})

describe('daily training', () => {
  it('fills a new player’s day with built-in exercises', () => {
    const list = buildDaily(initialState)
    expect(list).toHaveLength(12)
    expect(new Set(list.map((e) => e.kind))).toEqual(new Set(['threat', 'puzzle']))
    expect(buildThreats(initialState, 8)).toHaveLength(8)
  })
  it('counts down and finishes', () => {
    const at = (done: number) => dailyPlan({ ...initialState, daily: { day: today(), done } })
    expect(at(5).left).toBe(7)
    expect(at(12).left).toBe(0)
    expect(dailyPlan({ ...initialState, daily: { day: '2000-01-01', done: 12 } }).left).toBe(12)
  })
})

describe('gentle bot', () => {
  it('always takes a loose piece', () => {
    const fen = after('e4', 'e5', 'Nf3', 'Qh4')
    const candidates = [{ move: 'f3h4', score: { cp: 900 } }, { move: 'd2d3', score: { cp: 0 } }]
    for (const r of [0, 0.5, 0.99]) expect(chooseBotMove(candidates, 'gentle', () => r, fen)).toBe('f3h4')
  })
})

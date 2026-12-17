import { afterAll, describe, expect, it } from 'vitest'
import { analyseGame } from '../core/analyse'
import type { Color, ImportedGame } from '../core/types'
import { createNodeEngine } from './nodeEngine'

const engine = createNodeEngine()
afterAll(() => engine.quit())

function game(pgn: string, userColor: Color): ImportedGame {
  return { id: pgn, url: '', pgn, endTime: 0, timeClass: 'rapid', userColor, opponent: 'x', result: 'loss' }
}

async function labels(pgn: string) {
  const { summary } = await analyseGame(game(pgn, 'w'), engine.evaluate, { depth: 10 })
  return summary.review!
}

describe('reviewGame', () => {
  it('labels a hung queen a blunder and suggests the fix', async () => {
    const r = await labels('1. e4 e5 2. Nf3 Qh4 3. Nxh4')
    expect(r.moves[3].cls).toBe('blunder')
    expect(r.moves[3].best).toBeTruthy()
    expect(r.moves[4].cls).toMatch(/great|best/)
    expect(r.accuracy.w).toBeGreaterThan(r.accuracy.b)
  }, 60000)

  it('labels not taking a free queen a miss', async () => {
    const r = await labels('1. e4 e5 2. Nf3 Qh4 3. d3')
    expect(r.moves[4].cls).toBe('blunder')
  }, 60000)

  it('labels a winning queen sacrifice brilliant', async () => {
    // Legal's mate pattern: 5.Nxe5! gives up the queen, and Bxd1 loses to mate.
    const r = await labels('1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5')
    console.log(r.moves.map((m) => m.cls).join(' '))
    expect(r.moves[8].cls).toBe('brilliant')
  }, 60000)
})

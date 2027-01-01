// Mines training positions from games between two weak bots, using Stockfish, and writes core/puzzles.generated.ts.
// Every position is checked: mates are proven, free pieces are clearly the best move. Run: npx vite-node scripts/build-puzzles.ts
import { Chess } from 'chess.js'
import { writeFileSync } from 'node:fs'
import { captureGain, threatsAgainst } from '../core/threats'
import type { Color, Puzzle } from '../core/types'
import { winChance } from '../core/winprob'
import { createNodeEngine } from '../test/nodeEngine'

const GAMES = Number(process.argv[2] ?? 300)
const WANT = { mate1: 120, mate2: 80, free: 120, threat: 120 }
const engine = createNodeEngine()
let seed = 7
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)

type Found = Puzzle & { hard: number }
const found: Record<'mate1' | 'mate2' | 'free', Found[]> = { mate1: [], mate2: [], free: [] }
const threats: { fen: string; last: string; hard: number }[] = []
const seen = new Set<string>()
const pieces = (fen: string) => fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length
const from = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

function matesInOne(chess: Chess) {
  return chess.moves({ verbose: true }).filter((m) => m.san.endsWith('#'))
}

/** A mate in two where every defence is met by a mate. */
function proven(fen: string, first: string): string | null {
  const c = new Chess(fen)
  c.move(from(first))
  const replies = c.moves({ verbose: true })
  if (!replies.length || replies.length > 12) return null
  for (const r of replies) {
    c.move(r)
    const ok = matesInOne(c).length > 0
    c.undo()
    if (!ok) return null
  }
  return replies[0].lan
}

for (let g = 0; g < GAMES; g++) {
  const chess = new Chess()
  let lastMate = -10
  let lastFree = -10
  let lastThreat = -10
  for (let ply = 0; ply < 110 && !chess.isGameOver(); ply++) {
    const fen = chess.fen()
    const legal = chess.moves({ verbose: true })
    const key = fen.split(' ')[0]
    const last = chess.history({ verbose: true }).at(-1)
    const best = await engine.evaluate(fen, { depth: ply < 8 ? 3 : 7 })
    if (ply > 8 && !seen.has(key)) {
      const mates = matesInOne(chess)
      if (mates.length === 1 && ply - lastMate > 3) {
        const checks = legal.filter((m) => m.san.endsWith('+')).length
        const m = mates[0]
        found.mate1.push({ fen, line: [m.lan], hard: checks * 2 + pieces(fen) / 4 + { q: 0, r: 2, b: 5, n: 5, p: 5, k: 8 }[m.piece] + (m.captured ? 0 : 1) })
        lastMate = ply
        seen.add(key)
      } else if (best.score.mate === 2 && mates.length === 0 && ply - lastMate > 3) {
        const reply = proven(fen, best.bestmove)
        // Only keep puzzles whose first move is the single solution.
        const others = reply && legal.filter((m) => m.lan !== best.bestmove && proven(fen, m.lan))
        if (reply && others && !others.length) {
          const c = new Chess(fen)
          c.move(from(best.bestmove))
          c.move(from(reply))
          const quiet = !new Chess(fen).move(from(best.bestmove)).san.includes('+')
          found.mate2.push({ fen, line: [best.bestmove, reply, matesInOne(c)[0].lan], hard: pieces(fen) / 4 + (quiet ? 20 : 0) + c.moves().length / 8 })
          lastMate = ply
          seen.add(key)
        }
      } else if (ply > 10 && ply - lastFree > 6 && best.score.mate === undefined) {
        const top = new Chess(fen).move(from(best.bestmove))
        const recapture = last?.captured && last.to === top.to
        if (top.captured && !recapture && captureGain(fen, top.lan) >= 3) {
          // Skip it if any other move is nearly as good.
          const rest: number[] = []
          for (const m of legal.filter((x) => x.captured && x.lan !== top.lan && captureGain(fen, x.lan) >= 2)) rest.push(captureGain(fen, m.lan))
          const score = winChance(best.score)
          if (!rest.length && score > 0.35 && score < 0.97) {
            found.free.push({ fen, line: [top.lan], hard: pieces(fen) / 3 + legal.filter((m) => m.captured).length * 2 + { p: 0, n: 2, b: 4, r: 3, q: 3, k: 2 }[top.piece] })
            lastFree = ply
            seen.add(key)
          }
        }
      }
      if (last && !seen.has(key) && ply > 10 && ply - lastThreat > 8) {
        const list = threatsAgainst(fen, chess.turn() as Color)
        const big = list?.filter((t) => t.gain >= 2) ?? []
        // One clear target, or nothing at all (not even a pawn).
        if (list && (big.length === 1 || list.length === 0)) {
          threats.push({ fen, last: last.lan, hard: list.length ? pieces(fen) : 100 })
          lastThreat = ply
          seen.add(key)
        }
      }
    }
    const roll = random()
    const next = ply < 6 || roll < 0.3 ? legal[Math.floor(random() * legal.length)].lan : best.bestmove
    chess.move(from(next))
  }
  if (g % 20 === 0) console.log(g, Object.entries(found).map(([k, v]) => `${k} ${v.length}`).join(', '), 'threats', threats.length)
}

const pick = (list: Found[], n: number) => {
  const sorted = [...list].sort((a, b) => a.hard - b.hard)
  const step = Math.max(1, sorted.length / n)
  return Array.from({ length: Math.min(n, sorted.length) }, (_, i) => sorted[Math.floor(i * step)]).map(({ fen, line }) => ({ fen, line }))
}
const some = threats.filter((t) => t.hard < 100).slice(0, 85)
const none = threats.filter((t) => t.hard === 100).slice(0, WANT.threat - 85)
const out = { mate1: pick(found.mate1, WANT.mate1), mate2: pick(found.mate2, WANT.mate2), free: pick(found.free, WANT.free) }
writeFileSync(
  new URL('../core/puzzles.generated.ts', import.meta.url),
  `// Generated by scripts/build-puzzles.ts. Do not edit.\nimport type { Puzzle, PuzzleTheme } from './types'\n\n` +
    `/** Easiest first. */\nexport const PUZZLES: Record<PuzzleTheme, Puzzle[]> = ${JSON.stringify(out)}\n\n` +
    `/** Positions for spotting threats, used until there are enough of your own. */\nexport const THREAT_POSITIONS: { fen: string; last: string }[] = ${JSON.stringify([...some, ...none].map(({ fen, last }) => ({ fen, last })))}\n`,
)
console.log('done', Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(', '), some.length, none.length)
engine.quit()
process.exit(0)

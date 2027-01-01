import { Chess } from 'chess.js'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { Linking, View } from 'react-native'
import { explainBad, explainBest } from '../../../core/explain'
import { PATTERNS } from '../../../core/patterns'
import type { Exercise, ExerciseKind } from '../../../core/plan'
import { Rating } from '../../../core/srs'
import { streak } from '../../../core/state'
import { PIECE_NAMES, captureGain } from '../../../core/threats'
import type { EvalResult } from '../../../core/types'
import { negate, winChance } from '../../../core/winprob'
import { engine } from '../engine/engine'
import { climbLadder, countActivity, countDaily, gradeMistake, markTip } from '../lib/grade'
import { takeSession } from '../lib/handoff'
import { startPractice } from '../lib/match'
import { getState, useStore } from '../state/store'
import { Board } from '../ui/Board'
import { Button, Card, ClassBadge, Heading, ProgressBar, Row, T, Title } from '../ui/kit'
import { Screen, TopBar } from '../ui/Screen'
import { space, usePalette } from '../ui/theme'

/** Accept any move that keeps nearly all of the best move's winning chances. */
const TOLERANCE = 0.05

const KIND: Record<ExerciseKind, { name: string; tip: string; lesson: string }> = {
  threat: {
    name: 'Spot the threat',
    tip: 'Your opponent just made the yellow move. If they could move again right now, which of your pieces would they win? Tap that piece. Sometimes the answer is none.',
    lesson: 'After every move they make, ask what it attacks before you think about your own plan.',
  },
  fix: {
    name: 'Fix your mistakes',
    tip: 'This is a moment from one of your own games. The red arrow is what you played, and it cost you. Find something better: drag a piece, or tap it and then tap a square.',
    lesson: 'Before you let go of a piece, check that it can’t be taken where it lands.',
  },
  safe: {
    name: 'Safe or not?',
    tip: 'The arrow is a move from one of your games. Decide whether it’s safe or whether it loses something. Look at every piece that could take you afterwards.',
    lesson: 'Run this same check on your own move, every time, before you let go of the piece.',
  },
  puzzle: {
    name: 'Puzzles',
    tip: 'There is one right answer here. Look at every check and every capture first. Drag a piece, or tap it and then tap a square.',
    lesson: 'Look at every check and every capture before any other move.',
  },
}

const move = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
const squares = (uci?: string) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : [])
const sideName = (c: string) => (c === 'w' ? 'White' : 'Black')
const after = (fen: string, uci: string) => {
  const c = new Chess(fen)
  c.move(move(uci))
  return c
}
const buzz = (ok: boolean) => void Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error)

interface Item {
  ex: Exercise
  retry: boolean
}

interface Props<K extends ExerciseKind> {
  ex: Extract<Exercise, { kind: K }>
  retry: boolean
  top: ReactNode
  /** Reports whether it was solved without help, once the answer is settled. */
  settle: (clean: boolean) => void
  next: () => void
}

export default function Session() {
  const [setup] = useState(takeSession)
  const [queue, setQueue] = useState<Item[]>(() => (setup?.exercises ?? []).map((ex) => ({ ex, retry: false })))
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<{ kind: ExerciseKind; clean: boolean }[]>([])
  const seenTips = useStore((s) => s.settings.seenTips)

  if (!setup || !queue.length) return <Screen top={<TopBar close />}>{null}</Screen>
  const item = queue[index]
  if (!item) return <Summary results={results} warmup={setup.warmup} daily={setup.daily} />

  const { ex, retry } = item
  const top = (
    <TopBar
      close
      right={
        <Row style={{ flex: 1, gap: space.m }}>
          <View style={{ flex: 1 }}>
            <ProgressBar value={index / queue.length} height={10} />
          </View>
          <T size={14} weight="medium" tone="soft">
            {index + 1}/{queue.length}
          </T>
        </Row>
      }
    />
  )

  function settle(clean: boolean) {
    buzz(clean)
    if (!retry) {
      setResults((r) => [...r, { kind: ex.kind, clean }])
      if (setup!.daily) countDaily()
      if (ex.kind === 'puzzle') climbLadder(ex.theme)
      if (ex.kind !== 'fix') countActivity()
      // One more look at the end for anything that needed the answer.
      if (!clean && (ex.kind === 'fix' || ex.kind === 'puzzle')) setQueue((q) => [...q, { ex, retry: true }])
    }
  }

  const shared = { key: index, retry, top, settle, next: () => setIndex((i) => i + 1) }
  if (!seenTips?.[ex.kind]) return <Intro key={`tip${ex.kind}`} ex={ex} top={top} />
  if (ex.kind === 'fix') return <Fix {...shared} ex={ex} />
  if (ex.kind === 'threat') return <SpotThreat {...shared} ex={ex} />
  if (ex.kind === 'safe') return <Safe {...shared} ex={ex} />
  return <PuzzleEx {...shared} ex={ex} />
}

/** Shown once per kind of exercise, over the first real position. */
function Intro({ ex, top }: { ex: Exercise; top: ReactNode }) {
  const p = usePalette()
  const fen = ex.kind === 'fix' ? ex.mistake.fen : ex.kind === 'safe' ? ex.q.fen : ex.fen
  const arrow = ex.kind === 'fix' ? ex.mistake.playedUci : ex.kind === 'safe' ? ex.q.uci : null
  return (
    <Screen
      centre
      top={top}
      footer={
        <>
          <T>{KIND[ex.kind].tip}</T>
          <Button label="Try it" onPress={() => markTip(ex.kind)} />
        </>
      }
    >
      <Prompt kicker="New exercise" title={KIND[ex.kind].name} />
      <Board
        fen={fen}
        orientation={fen.split(' ')[1] as 'w' | 'b'}
        disabled
        highlight={ex.kind === 'threat' ? squares(ex.last) : []}
        arrows={arrow ? [{ from: arrow.slice(0, 2), to: arrow.slice(2, 4), color: ex.kind === 'fix' ? p.blunder : p.brand }] : []}
      />
    </Screen>
  )
}

function Prompt({ kicker, title }: { kicker: string; title: string }) {
  return (
    <View style={{ minHeight: 82, justifyContent: 'flex-end', gap: 2 }}>
      <T size={14} weight="medium" tone="soft">
        {kicker}
      </T>
      <T size={28} weight="display">
        {title}
      </T>
    </View>
  )
}

function Verdict({ good, title, children }: { good: boolean; title: string; children?: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Row>
        <ClassBadge cls={good ? 'best' : 'miss'} size={26} />
        <T size={22} weight="display" tone={good ? 'good' : 'ink'} style={{ flex: 1 }}>
          {title}
        </T>
      </Row>
      {children}
    </View>
  )
}

function Fix({ ex, retry, top, settle, next }: Props<'fix'>) {
  const p = usePalette()
  const m = ex.mistake
  const [phase, setPhase] = useState<'solve' | 'checking' | 'solved' | 'revealed'>('solve')
  const [best, setBest] = useState<EvalResult | null>(null)
  const [reply, setReply] = useState<string | undefined>()
  const [wrong, setWrong] = useState<string | null>(null)
  const [hint, setHint] = useState(false)
  const [solution, setSolution] = useState('')
  const [trying, setTrying] = useState('')

  useEffect(() => {
    let live = true
    void engine.evaluate(m.fen).then((r) => live && setBest(r))
    const c = after(m.fen, m.playedUci)
    if (!c.isGameOver()) void engine.evaluate(c.fen()).then((r) => live && setReply(r.bestmove))
    return () => {
      live = false
    }
  }, [m])

  async function onMove(uci: string) {
    setPhase('checking')
    setTrying(uci)
    const c = after(m.fen, uci)
    let good = uci === m.bestUci || c.isCheckmate()
    let answer: EvalResult | null = null
    if (!good && !c.isGameOver()) {
      answer = await engine.evaluate(c.fen())
      const top = best ?? (await engine.evaluate(m.fen))
      good = winChance(negate(answer.score)) >= winChance(top.score) - TOLERANCE
    }
    if (good) {
      setSolution(uci)
      if (!retry) gradeMistake(m.id, wrong || hint ? Rating.Hard : Rating.Good)
      settle(!wrong && !hint)
      setPhase('solved')
    } else if (!wrong) {
      buzz(false)
      setWrong(uci === m.playedUci ? 'That’s the move you played in the game. Look for something else.' : `${c.history().at(-1)} isn’t it. ${explainBad(m.fen, uci, answer?.bestmove)}`)
      setPhase('solve')
    } else reveal()
  }

  function reveal() {
    if (!retry) gradeMistake(m.id, Rating.Again)
    settle(false)
    setPhase('revealed')
  }

  const done = phase === 'solved' || phase === 'revealed'
  const solved = phase === 'solved'
  const shown = solved ? solution : phase === 'checking' ? trying : ''
  const answerUci = solved ? solution : m.bestUci
  const why = explainBest(m.fen, answerUci, solved && solution !== m.bestUci ? [] : m.bestLine)
  return (
    <Screen
      centre
      top={top}
      footer={
        done ? (
          <>
            <Verdict good={solved} title={solved ? `${after(m.fen, solution).history().at(-1)} works` : `The move was ${m.best}`}>
              {why && <T size={15}>{why}</T>}
              <T size={15} tone="soft">
                Your {m.played} in the game: {reply ? lower(explainBad(m.fen, m.playedUci, reply)) : lower(PATTERNS[m.tag].why)}
              </T>
            </Verdict>
            <Button label="Continue" onPress={next} />
            <Button kind="quiet" label="Play on from here against the bot" onPress={() => startPractice({ startFen: m.fen, userColor: m.userColor, from: `Your game, from move ${m.moveNumber}` })} />
          </>
        ) : (
          <>
            <T size={15}>{phase === 'checking' ? 'Checking your move…' : (wrong ?? (hint ? 'Move the piece in the yellow frame.' : `You are ${sideName(m.userColor)}. The red arrow is what you played.`))}</T>
            <Row>
              <Button kind="secondary" label="Hint" disabled={hint || phase === 'checking'} onPress={() => setHint(true)} style={{ flex: 1 }} />
              <Button kind="secondary" label="Show answer" disabled={phase === 'checking'} onPress={reveal} style={{ flex: 1 }} />
            </Row>
          </>
        )
      }
    >
      <Prompt kicker={retry ? 'One more look at this one' : `From your game, move ${m.moveNumber}`} title={`You played ${m.played}. Find a better move.`} />
      <Board
        fen={shown ? after(m.fen, shown).fen() : m.fen}
        orientation={m.userColor}
        onMove={(uci) => void onMove(uci)}
        disabled={phase !== 'solve'}
        highlight={squares(shown)}
        rings={hint && !done ? [{ square: m.bestUci.slice(0, 2), color: p.accent }] : []}
        badge={solved ? { square: solution.slice(2, 4), cls: 'best' } : undefined}
        arrows={phase === 'revealed' ? [arrow(m.bestUci, p.good)] : shown ? [] : [arrow(m.playedUci, p.blunder)]}
      />
    </Screen>
  )
}

const arrow = (uci: string, color: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), color })
const lower = (s: string) => (/^(It|Your|This|You|A) /.test(s) ? s[0].toLowerCase() + s.slice(1) : s)

function SpotThreat({ ex, top, settle, next }: Props<'threat'>) {
  const p = usePalette()
  const [miss, setMiss] = useState<string | null>(null)
  const [done, setDone] = useState<{ right: boolean; square?: string } | null>(null)
  const chess = new Chess(ex.fen)
  const mine = (sq: string) => {
    const piece = chess.get(sq as 'a1')
    return piece?.color === ex.color ? piece : undefined
  }

  function finish(right: boolean, square?: string) {
    settle(right && !miss)
    setDone({ right, square })
  }

  function tap(square: string) {
    const piece = mine(square)
    if (!piece) return setMiss('Tap one of your own pieces.')
    if (ex.threats.some((t) => t.square === square)) return finish(true, square)
    if (miss?.startsWith('Your')) return finish(false, square)
    buzz(false)
    setMiss(`Your ${PIECE_NAMES[piece.type]} on ${square} is fine. Look at where the yellow piece can go next, and what it uncovered.`)
  }

  const names = ex.threats.map((t) => `your ${PIECE_NAMES[t.piece]} on ${t.square}`)
  return (
    <Screen
      centre
      top={top}
      footer={
        done ? (
          <>
            <Verdict good={done.right} title={done.right ? (ex.threats.length ? 'You saw it' : 'Right, nothing is in danger') : ex.threats.length ? 'This was in danger' : 'Nothing was in danger'}>
              <T size={15}>
                {ex.threats.length
                  ? `${join(names)} could be taken${ex.threats.length === 1 ? ` with ${ex.threats[0].by.san}` : ''}. Move it, protect it, or take the attacker.`.replace(/^y/, 'Y')
                  : 'Every piece they can reach is protected well enough. You’re free to make your own plan.'}
              </T>
            </Verdict>
            <Button label="Continue" onPress={next} />
          </>
        ) : (
          <>
            <T size={15}>{miss ?? `You are ${sideName(ex.color)}. Their last move is in yellow. Tap the piece they want to take.`}</T>
            <Button kind="secondary" label="Nothing is in danger" onPress={() => finish(!ex.threats.length)} />
          </>
        )
      }
    >
      <Prompt kicker={ex.own ? 'From one of your games' : 'Practice position'} title="Which of your pieces is in danger?" />
      <Board
        fen={ex.fen}
        orientation={ex.color}
        onTapSquare={tap}
        disabled={!!done}
        highlight={squares(ex.last)}
        rings={done ? ex.threats.map((t) => ({ square: t.square, color: p.blunder })) : []}
        arrows={done ? ex.threats.map((t) => ({ from: t.by.from, to: t.by.to, color: p.blunder })) : []}
      />
    </Screen>
  )
}

const join = (list: string[]) => (list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`)

function Safe({ ex: { q }, top, settle, next }: Props<'safe'>) {
  const p = usePalette()
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [reply, setReply] = useState<string | undefined>()
  const color = q.fen.split(' ')[1] as 'w' | 'b'

  useEffect(() => {
    if (q.safe) return
    let live = true
    const c = after(q.fen, q.uci)
    if (!c.isGameOver()) void engine.evaluate(c.fen()).then((r) => live && setReply(r.bestmove))
    return () => {
      live = false
    }
  }, [q])

  const done = answer !== null
  const choose = (safe: boolean) => {
    settle(safe === q.safe)
    setAnswer(safe)
  }
  return (
    <Screen
      centre
      top={top}
      footer={
        done ? (
          <>
            <Verdict good={answer === q.safe} title={`${answer === q.safe ? 'Right' : 'No'}, ${q.san} is ${q.safe ? 'safe' : 'not safe'}`}>
              <T size={15}>{q.safe ? 'They can’t win anything after it. This was one of your good moves.' : reply ? explainBad(q.fen, q.uci, reply) : PATTERNS[q.mistake!.tag].why}</T>
              {!q.safe && (
                <T size={15} tone="soft">
                  Better was {q.mistake!.best}.
                </T>
              )}
            </Verdict>
            <Button label="Continue" onPress={next} />
          </>
        ) : (
          <>
            <T size={15}>You are {sideName(color)}. Look at every piece that could take you after this move.</T>
            <Row>
              <Button kind="secondary" label="Safe" onPress={() => choose(true)} style={{ flex: 1 }} />
              <Button kind="secondary" label="Not safe" onPress={() => choose(false)} style={{ flex: 1 }} />
            </Row>
          </>
        )
      }
    >
      <Prompt kicker={`From your game, move ${q.moveNumber}`} title={`Is ${q.san} safe?`} />
      <Board
        fen={done && !q.safe ? after(q.fen, q.uci).fen() : q.fen}
        orientation={color}
        disabled
        highlight={done && !q.safe ? squares(q.uci) : []}
        arrows={done && !q.safe ? (reply ? [arrow(reply, p.blunder)] : []) : [arrow(q.uci, done ? p.good : p.brand)]}
      />
    </Screen>
  )
}

const PUZZLE_TITLE = { mate1: 'Checkmate in one move', mate2: 'Checkmate in two moves', free: 'Win a piece for free' }

function PuzzleEx({ ex, retry, top, settle, next }: Props<'puzzle'>) {
  const p = usePalette()
  const color = ex.fen.split(' ')[1] as 'w' | 'b'
  const [played, setPlayed] = useState<string[]>([])
  const [slips, setSlips] = useState(0)
  const [hint, setHint] = useState(false)
  const [done, setDone] = useState<'solved' | 'revealed' | null>(null)
  const chess = new Chess(ex.fen)
  for (const u of played) chess.move(move(u))
  const fen = chess.fen()
  const want = ex.line[played.length]
  const waiting = !done && played.length % 2 === 1

  // The forced reply, after a beat so you can see your own move land.
  useEffect(() => {
    if (!waiting) return
    const t = setTimeout(() => setPlayed((l) => [...l, ex.line[l.length]]), 500)
    return () => clearTimeout(t)
  }, [waiting, ex])

  function onMove(uci: string) {
    const c = after(fen, uci)
    const right = uci === want || c.isCheckmate() || (ex.theme === 'free' && !!c.history({ verbose: true }).at(-1)!.captured && captureGain(fen, uci) >= captureGain(fen, want))
    if (right) {
      setHint(false)
      setPlayed((l) => [...l, uci])
      if (c.isCheckmate() || played.length + 1 >= ex.line.length) {
        settle(slips === 0 && !hint)
        setDone('solved')
      }
    } else if (slips === 0) {
      buzz(false)
      setSlips(1)
    } else reveal()
  }

  function reveal() {
    settle(false)
    setDone('revealed')
  }

  const san = want ? after(fen, want).history().at(-1) : ''
  const help = ex.theme === 'free' ? 'Look for a piece of theirs that nothing protects.' : 'Look at every check you can give, then at where the king can still go.'
  const last = played.at(-1)
  return (
    <Screen
      centre
      top={top}
      footer={
        done ? (
          <>
            <Verdict good={done === 'solved'} title={done === 'solved' ? (ex.theme === 'free' ? 'A free piece' : 'Checkmate') : `The move was ${san}`}>
              {done === 'revealed' && <T size={15}>{explainBest(fen, want) ?? 'It leads to checkmate next move.'} You’ll see this one again at the end.</T>}
            </Verdict>
            <Button label="Continue" onPress={next} />
          </>
        ) : (
          <>
            <T size={15}>{hint ? 'Move the piece in the yellow frame.' : slips ? `Not that one. ${help}` : `You are ${sideName(color)}. ${played.length > 1 ? 'Now finish it.' : help}`}</T>
            <Row>
              <Button kind="secondary" label="Hint" disabled={hint || waiting} onPress={() => setHint(true)} style={{ flex: 1 }} />
              <Button kind="secondary" label="Show answer" disabled={waiting} onPress={reveal} style={{ flex: 1 }} />
            </Row>
          </>
        )
      }
    >
      <Prompt kicker={retry ? 'One more look at this one' : 'Puzzle'} title={PUZZLE_TITLE[ex.theme]} />
      <Board
        fen={fen}
        orientation={color}
        onMove={onMove}
        disabled={!!done || waiting}
        highlight={squares(last)}
        rings={hint && !done && want ? [{ square: want.slice(0, 2), color: p.accent }] : []}
        badge={done === 'solved' && last ? { square: last.slice(2, 4), cls: 'best' } : undefined}
        arrows={done === 'revealed' && want ? [arrow(want, p.good)] : []}
      />
    </Screen>
  )
}

function Summary({ results, warmup, daily }: { results: { kind: ExerciseKind; clean: boolean }[]; warmup?: boolean; daily?: boolean }) {
  const clean = results.filter((r) => r.clean).length
  const kinds = [...new Set(results.map((r) => r.kind))]
  const rate = (k: ExerciseKind) => {
    const all = results.filter((r) => r.kind === k)
    return all.filter((r) => r.clean).length / all.length
  }
  const weakest = [...kinds].sort((a, b) => rate(a) - rate(b))[0]
  const days = streak(getState().activity)
  return (
    <Screen
      top={<TopBar close />}
      footer={
        warmup ? (
          <>
            <Button label="Open chess.com" onPress={() => void Linking.openURL('https://www.chess.com/play/online')} />
            <Button kind="quiet" label="Done" onPress={() => router.back()} />
          </>
        ) : (
          <Button label="Done" onPress={() => router.back()} />
        )
      }
    >
      <Title sub={daily && days > 1 ? `That’s ${days} days in a row.` : undefined}>{warmup ? 'You’re warmed up' : 'Training finished'}</Title>
      <View>
        <T size={72} weight="display" tone="brand">
          {clean} of {results.length}
        </T>
        <T tone="soft">right the first time, without help</T>
      </View>
      {kinds.length > 1 && (
        <Card style={{ gap: space.m }}>
          {kinds.map((k) => (
            <View key={k} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T weight="medium">{KIND[k].name}</T>
                <T weight="bold">
                  {results.filter((r) => r.kind === k && r.clean).length}/{results.filter((r) => r.kind === k).length}
                </T>
              </Row>
              <ProgressBar value={rate(k)} />
            </View>
          ))}
        </Card>
      )}
      {weakest && (
        <View style={{ gap: space.xs }}>
          <Heading>In your next game</Heading>
          <T size={17}>{KIND[weakest].lesson}</T>
        </View>
      )}
    </Screen>
  )
}

import { Chess } from 'chess.js'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { BOT_LEVELS, GUARD_DROP, capturedPiece, chooseBotMove, sanOf, type BotLevel } from '../../../core/bot'
import { explainBad } from '../../../core/explain'
import { materialBalance } from '../../../core/patterns'
import type { Color, EvalResult } from '../../../core/types'
import { negate, winChance } from '../../../core/winprob'
import { engine } from '../engine/engine'
import { countActivity } from '../lib/grade'
import { fileGame, type Slot } from '../lib/match'
import { setState, useStore } from '../state/store'
import { Board } from '../ui/Board'
import { Button, Choice, ClassBadge, Row, T } from '../ui/kit'
import { Piece } from '../ui/Piece'
import { Screen, TopBar } from '../ui/Screen'
import { space, usePalette } from '../ui/theme'

const LEVELS = (Object.keys(BOT_LEVELS) as BotLevel[]).map((k) => [k, BOT_LEVELS[k].label] as const)
const parse = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

function apply(fen: string, moves: string[]) {
  const c = new Chess(fen)
  for (const uci of moves) c.move(parse(uci))
  return c
}

/** A game against the bot: a full one, or playing on from a position in one of your games. */
export default function Match() {
  const p = usePalette()
  const slot = (useLocalSearchParams<{ slot?: string }>().slot === 'practice' ? 'practice' : 'botGame') as Slot
  const game = useStore((s) => s[slot])
  const guardOn = useStore((s) => s.settings.safetyCheck)
  const level = useStore((s) => s.settings.botLevel ?? 'gentle')
  /** Your move, shown on the board while the guard checks it. */
  const [pending, setPending] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [botNote, setBotNote] = useState<string | null>(null)
  const [before, setBefore] = useState<{ fen: string; result: EvalResult } | null>(null)
  const [hint, setHint] = useState<{ fen: string; uci: string; full: boolean } | null>(null)
  const [saves, setSaves] = useState(0)
  const [resigned, setResigned] = useState(false)

  const chess = useMemo(() => apply(game?.startFen ?? new Chess().fen(), game?.moves ?? []), [game])
  const shown = useMemo(() => (pending ? apply(chess.fen(), [pending]) : chess), [chess, pending])
  const userTurn = !!game && chess.turn() === game.userColor
  const over = chess.isGameOver() || resigned

  const push = (uci: string) => setState((s) => (s[slot] ? { ...s, [slot]: { ...s[slot]!, moves: [...s[slot]!.moves, uci] } } : s))

  // While it's your turn, quietly work out how good the position is, for the guard and for hints.
  useEffect(() => {
    if (!userTurn || over) return
    let live = true
    const position = chess.fen()
    void engine.evaluate(position, { depth: 10 }).then((result) => live && setBefore({ fen: position, result }))
    return () => {
      live = false
    }
  }, [chess, userTurn, over])

  useEffect(() => {
    if (!game || over || userTurn) return
    let live = true
    const bot = BOT_LEVELS[level]
    const position = chess.fen()
    const started = Date.now()
    void engine.topMoves(position, bot.lines, { depth: bot.depth }).then((top) => {
      const uci = chooseBotMove(top, level, Math.random, position) ?? chess.moves({ verbose: true })[0].lan
      const bestUci = top[0]?.move
      const missed = bestUci && uci !== bestUci ? capturedPiece(position, bestUci) : null
      setTimeout(() => {
        if (!live) return
        setBotNote(missed && !missed.startsWith('pawn') ? `The bot missed ${sanOf(position, bestUci)}, which takes your ${missed}. A real opponent might not.` : null)
        push(uci)
      }, Math.max(0, 600 - (Date.now() - started)))
    })
    return () => {
      live = false
    }
  }, [chess, over, userTurn, level])

  if (!game) return <Screen top={<TopBar />}>{<T tone="soft">This game is finished.</T>}</Screen>

  async function onMove(uci: string) {
    setBotNote(null)
    setHint(null)
    const position = chess.fen()
    const after = apply(position, [uci])
    if (!guardOn || after.isGameOver()) return push(uci)
    setPending(uci)
    const [start, reply] = await Promise.all([
      before?.fen === position ? before.result.score : engine.evaluate(position, { depth: 10 }).then((r) => r.score),
      engine.evaluate(after.fen(), { depth: 10 }),
    ])
    if (winChance(start) - winChance(negate(reply.score)) >= GUARD_DROP && reply.bestmove) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      setWarning(explainBad(position, uci, reply.bestmove))
    } else {
      setPending(null)
      push(uci)
    }
  }

  function settleWarning(keep: boolean) {
    const uci = pending!
    setPending(null)
    setWarning(null)
    if (keep) push(uci)
    else setSaves((n) => n + 1)
  }

  /** Back to your previous turn. */
  function undo() {
    setBotNote(null)
    setHint(null)
    setState((s) => (s[slot] ? { ...s, [slot]: { ...s[slot]!, moves: s[slot]!.moves.slice(0, -2) } } : s))
  }

  async function showHint() {
    const position = chess.fen()
    if (hint?.fen === position) return setHint({ ...hint, full: true })
    const r = before?.fen === position ? before.result : await engine.evaluate(position, { depth: 10 })
    setHint({ fen: position, uci: r.bestmove, full: false })
  }

  function restart() {
    setState((s) => ({ ...s, [slot]: { ...s[slot]!, moves: [], startedAt: Date.now() } }))
    setSaves(0)
    setResigned(false)
    setBotNote(null)
  }

  const won = chess.isCheckmate() && !userTurn
  const lost = resigned || (chess.isCheckmate() && userTurn)

  function finish(review: boolean) {
    countActivity()
    const id = fileGame(game!, won ? 'win' : lost ? 'loss' : 'draw')
    if (review) router.replace({ pathname: '/game/[id]', params: { id, start: '1' } })
    else router.back()
  }

  const last = shown.history({ verbose: true }).at(-1)
  const you: Color = game.userColor
  const lead = materialBalance(shown, you)
  const activeHint = hint && hint.fen === chess.fen() && !pending ? hint : null
  const status = over
    ? won
      ? 'Checkmate. You won!'
      : lost
        ? resigned
          ? 'You resigned.'
          : 'Checkmate. The bot won.'
        : 'It’s a draw.'
    : userTurn
      ? pending
        ? 'Checking your move…'
        : chess.inCheck()
          ? 'You’re in check.'
          : 'Your move.'
      : 'The bot is thinking…'
  const canUndo = userTurn && !pending && game.moves.length >= 2

  let footer
  if (warning)
    footer = (
      <>
        <Row>
          <ClassBadge cls="blunder" size={26} />
          <T size={22} weight="display" tone="blunder">
            Are you sure?
          </T>
        </Row>
        <T size={15}>{warning}</T>
        <Button label="Take it back" onPress={() => settleWarning(false)} />
        <Button kind="quiet" label="Play it anyway" onPress={() => settleWarning(true)} />
      </>
    )
  else if (over)
    footer = (
      <>
        <T size={24} weight="display">
          {status}
        </T>
        {saves > 0 && (
          <T size={15}>
            The blunder guard stopped you {saves === 1 ? 'once' : `${saves} times`}. Those are the moves to watch for in a real game.
          </T>
        )}
        {slot === 'botGame' ? (
          <>
            <Button label="Review this game" onPress={() => finish(true)} />
            <Button kind="quiet" label="Done" onPress={() => finish(false)} />
          </>
        ) : (
          <>
            <Button label="Try again" onPress={restart} />
            <Button kind="quiet" label="Done" onPress={() => router.back()} />
          </>
        )}
      </>
    )
  else
    footer = (
      <>
        <View style={{ minHeight: 46, justifyContent: 'center' }}>
          <T weight="bold">{status}</T>
          {(botNote || activeHint || last) && (
            <T size={15} tone={botNote ? 'mistake' : 'soft'}>
              {botNote ?? (activeHint ? (activeHint.full ? `Try ${sanOf(activeHint.fen, activeHint.uci)}.` : 'Look at the piece in the yellow frame. Tap Hint again for the move.') : `${last!.color === you ? 'You' : 'The bot'} played ${last!.san}.`)}
            </T>
          )}
        </View>
        <Row>
          <Button kind="secondary" label="Take back" disabled={!canUndo} onPress={undo} style={{ flex: 1, paddingHorizontal: space.xs }} />
          <Button kind="secondary" label="Hint" disabled={!userTurn || !!pending} onPress={() => void showHint()} style={{ flex: 1, paddingHorizontal: space.xs }} />
          {slot === 'botGame' && <Button kind="secondary" label="Resign" disabled={!!pending} onPress={() => setResigned(true)} style={{ flex: 1, paddingHorizontal: space.xs }} />}
        </Row>
      </>
    )

  return (
    <Screen top={<TopBar title={game.from ?? 'Game against the bot'} />} footer={footer}>
      <View style={{ gap: space.s }}>
        <Side name={`${BOT_LEVELS[level].label} bot`} color={you === 'w' ? 'b' : 'w'} lead={-lead} active={!userTurn && !over} />
        <Board
          fen={shown.fen()}
          orientation={you}
          onMove={(uci) => void onMove(uci)}
          disabled={!userTurn || over || !!pending}
          highlight={last ? [last.from, last.to] : []}
          rings={activeHint && !activeHint.full ? [{ square: activeHint.uci.slice(0, 2), color: p.accent }] : []}
          arrows={activeHint?.full ? [{ from: activeHint.uci.slice(0, 2), to: activeHint.uci.slice(2, 4), color: p.good }] : []}
          badge={warning && last ? { square: last.to, cls: 'blunder' } : undefined}
        />
        <Side name="You" color={you} lead={lead} active={userTurn && !over} />
      </View>
      {slot === 'practice' && game.moves.length < 2 && !over && (
        <View style={{ gap: space.s }}>
          <Choice value={level} options={LEVELS} onChange={(v) => setState((s) => ({ ...s, settings: { ...s.settings, botLevel: v } }))} />
          <T size={14} tone="soft">
            {BOT_LEVELS[level].blurb}
          </T>
        </View>
      )}
    </Screen>
  )
}

/** One player's line: whose side it is, who is to move, and who is ahead in pieces. */
function Side({ name, color, lead, active }: { name: string; color: Color; lead: number; active: boolean }) {
  const p = usePalette()
  return (
    <Row style={{ minHeight: 30 }}>
      <View style={{ backgroundColor: active ? p.accent : p.boardDark, borderRadius: 6 }}>
        <Piece code={`${color}K`} size={28} />
      </View>
      <T weight="bold" style={{ flex: 1 }}>
        {name}
      </T>
      {lead > 0 && (
        <T size={14} tone="soft">
          ahead by {lead} point{lead === 1 ? '' : 's'}
        </T>
      )}
    </Row>
  )
}

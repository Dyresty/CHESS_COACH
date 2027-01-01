import { Chess } from 'chess.js'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { explainBad, explainBest } from '../../../../core/explain'
import { CLASS_INFO, MOVE_CLASSES, classCounts, type MoveClass } from '../../../../core/review'
import { engine } from '../../engine/engine'
import { allGames, reviewOne } from '../../lib/library'
import { startPractice } from '../../lib/match'
import { useStore } from '../../state/store'
import { Board } from '../../ui/Board'
import { Button, Card, Chevron, Choice, ClassBadge, Heading, ProgressBar, Row, T, useClassColor } from '../../ui/kit'
import { Screen, TopBar } from '../../ui/Screen'
import { WinCurve } from '../../ui/WinCurve'
import { radius, space, usePalette } from '../../ui/theme'

/** Labels worth jumping to: the moments that decided the game. */
const KEY: MoveClass[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder']
const BAD: MoveClass[] = ['inaccuracy', 'mistake', 'miss', 'blunder']
const RESULT = { win: 'You won', loss: 'You lost', draw: 'Draw' } as const
type View3 = 'played' | 'why' | 'better'

/** Replay any game with every move labelled and explained, and play on from any point. */
export default function GameReview() {
  const p = usePalette()
  const classColor = useClassColor()
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>()
  const games = useStore((s) => s.games)
  const library = useStore((s) => s.library)
  const summary = games[id]
  const source = useMemo(() => allGames(games, library).find((g) => g.id === id), [id, library, games])
  const [ply, setPlyRaw] = useState(0)
  const [view, setView] = useState<View3>('played')
  const [replies, setReplies] = useState<Record<number, string>>({})
  const [graphWidth, setGraphWidth] = useState(0)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const setPly = (n: number) => {
    setView('played')
    setPlyRaw(n)
  }

  const pgn = source?.pgn
  const history = useMemo(() => {
    if (!pgn) return []
    const c = new Chess()
    try {
      c.loadPgn(pgn)
    } catch {
      return []
    }
    return c.history({ verbose: true })
  }, [pgn])

  const review = summary?.review
  const color = source?.userColor ?? 'w'

  async function analyse() {
    if (!source) return
    setError(null)
    setProgress(0)
    try {
      await reviewOne(source, setProgress)
    } catch (e) {
      setError(`Couldn’t check this game: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setProgress(null)
    }
  }

  // Coming straight from a finished bot game, the review starts by itself.
  const began = useRef(false)
  useEffect(() => {
    if (start !== '1' || review || began.current || !source) return
    began.current = true
    void analyse()
  })

  const last = ply > 0 ? history[ply - 1] : null
  const current = ply > 0 ? review?.moves[ply - 1] : undefined
  const bad = !!current && BAD.includes(current.cls)

  // What the other side should have answered, which is what makes a bad move bad.
  useEffect(() => {
    if (!bad || !last || replies[ply]) return
    let live = true
    if (new Chess(last.after).isGameOver()) return
    void engine.evaluate(last.after).then((r) => live && setReplies((m) => ({ ...m, [ply]: r.bestmove })))
    return () => {
      live = false
    }
  }, [bad, last, ply, replies])

  if (!source) return <Screen top={<TopBar />}>{<T tone="soft">This game isn’t on your phone any more.</T>}</Screen>
  const top = (
    <TopBar
      title={`${RESULT[source.result]} against ${source.opponent}`}
      right={
        source.url ? (
          <Pressable onPress={() => void Linking.openURL(source.url)} hitSlop={12} accessibilityRole="link">
            <T size={14} weight="bold" tone="brand">
              chess.com
            </T>
          </Pressable>
        ) : null
      }
    />
  )

  if (!review || !history.length) {
    return (
      <Screen
        top={top}
        footer={
          history.length === 0 ? (
            <T>This game has no moves to review.</T>
          ) : progress !== null ? (
            <>
              <T weight="bold">
                Checking move {Math.max(1, Math.ceil((progress * history.length) / 2))} of {Math.ceil(history.length / 2)}
              </T>
              <ProgressBar value={progress} height={10} />
            </>
          ) : (
            <>
              <T size={15}>Every move gets a rating, yours and theirs. It takes about half a minute.</T>
              {error && <T tone="blunder">{error}</T>}
              <Button label="Review this game" onPress={() => void analyse()} />
            </>
          )
        }
      >
        {history.length > 0 && <Board fen={progress !== null ? history[Math.min(history.length - 1, Math.floor(progress * history.length))].after : history.at(-1)!.after} orientation={color} disabled />}
      </Screen>
    )
  }

  const opp = color === 'w' ? 'b' : 'w'
  const fen = last ? last.after : history[0].before
  const mine = last?.color === color
  const reply = replies[ply]
  const counts = { you: classCounts(history, review.moves, color), them: classCounts(history, review.moves, opp) }
  const keyMoments = review.moves.map((m, i) => ({ ply: i + 1, m })).filter(({ m }) => KEY.includes(m.cls))
  const nextKey = keyMoments.find((k) => k.ply > ply)
  const yours = keyMoments.filter((k) => history[k.ply - 1].color === color && BAD.includes(k.m.cls)).length

  const jumpTo = (cls: MoveClass, who: 'w' | 'b') => {
    const hits = review.moves.map((m, i) => ({ m, i })).filter(({ m, i }) => m.cls === cls && history[i].color === who)
    const next = hits.find(({ i }) => i + 1 > ply) ?? hits[0]
    if (next) setPly(next.i + 1)
  }

  let text = ''
  if (current && last) {
    if (view === 'better' && current.bestUci) text = explainBest(last.before, current.bestUci) ?? `${current.best} keeps the position healthier.`
    else if (bad) text = reply ? explainBad(last.before, last.lan, reply, mine) : CLASS_INFO[current.cls].meaning
    else text = CLASS_INFO[current.cls].meaning
  }

  return (
    <Screen
      top={top}
      footer={
        <Row>
          <Step label="Previous move" back disabled={ply === 0} onPress={() => setPly(ply - 1)} />
          <Step label="Next move" disabled={ply === history.length} onPress={() => setPly(ply + 1)} />
          <Button
            label={nextKey ? 'Next key moment' : ply === history.length ? 'Back to start' : 'Go to the end'}
            onPress={() => setPly(nextKey ? nextKey.ply : ply === history.length ? 0 : history.length)}
            style={{ flex: 1, paddingHorizontal: space.s }}
          />
        </Row>
      }
    >
      <Board
        fen={view === 'better' && last ? last.before : fen}
        orientation={color}
        disabled
        highlight={last && view !== 'better' ? [last.from, last.to] : []}
        badge={last && current && view !== 'better' ? { square: last.to, cls: current.cls } : undefined}
        arrows={
          view === 'better' && current?.bestUci
            ? [{ from: current.bestUci.slice(0, 2), to: current.bestUci.slice(2, 4), color: p.good }]
            : view === 'why' && reply
              ? [{ from: reply.slice(0, 2), to: reply.slice(2, 4), color: p.blunder }]
              : []
        }
      />

      {current && last ? (
        <View style={{ gap: space.m, minHeight: 150 }}>
          <View style={{ gap: space.xs }}>
            <T size={24} weight="display" style={{ color: classColor(current.cls) }}>
              {mine ? 'You' : 'They'} played {last.san}: {CLASS_INFO[current.cls].label.toLowerCase()}
            </T>
            <T>{text}</T>
          </View>
          {bad && current.best && (
            <Choice
              value={view}
              options={[
                ['played', 'The move'],
                ['why', 'Why it’s bad'],
                ['better', `Better: ${current.best}`],
              ]}
              onChange={setView}
            />
          )}
        </View>
      ) : (
        <View style={{ gap: space.m, minHeight: 150 }}>
          <Row style={{ gap: space.l }}>
            <Accuracy label="Your accuracy" value={review.accuracy[color]} strong />
            <Accuracy label="Theirs" value={review.accuracy[opp]} />
          </Row>
          <T>
            {keyMoments.length
              ? `${keyMoments.length} key moment${keyMoments.length === 1 ? '' : 's'} in this game${yours ? `, ${yours} of them your own mistakes` : ''}. Step through them with the blue button.`
              : 'No big swings in this game. Step through it with the arrows.'}
          </T>
        </View>
      )}

      <Button
        kind="secondary"
        label="Play on from here against the bot"
        disabled={new Chess(fen).isGameOver()}
        onPress={() => startPractice({ startFen: view === 'better' && last ? last.before : fen, userColor: color, from: `Your game, from move ${Math.floor(ply / 2) + 1}` })}
      />

      <View onLayout={(e) => setGraphWidth(e.nativeEvent.layout.width)} style={{ gap: space.xs }}>
        <WinCurve curve={summary.curve ?? []} width={graphWidth} marks={keyMoments.map(({ ply: at, m }) => ({ ply: at, color: classColor(m.cls) }))} cursor={ply} />
        <T size={14} tone="soft">
          Your chances of winning. Higher is better for you, and dots are key moments.
        </T>
      </View>

      <Card style={{ gap: 2 }}>
        <Row>
          <View style={{ flex: 1 }}>
            <Heading>All moves, rated</Heading>
          </View>
          <T size={14} weight="bold" style={{ width: 48, textAlign: 'center' }}>
            You
          </T>
          <T size={14} weight="bold" tone="soft" style={{ width: 48, textAlign: 'center' }}>
            Them
          </T>
        </Row>
        {MOVE_CLASSES.filter((cls) => counts.you[cls] || counts.them[cls]).map((cls) => (
          <Row key={cls}>
            <Row style={{ flex: 1 }}>
              <ClassBadge cls={cls} size={22} />
              <T>{CLASS_INFO[cls].label}</T>
            </Row>
            {(['you', 'them'] as const).map((who) => {
              const n = counts[who][cls] ?? 0
              return (
                <Pressable
                  key={who}
                  disabled={!n}
                  onPress={() => jumpTo(cls, who === 'you' ? color : opp)}
                  accessibilityRole="button"
                  accessibilityLabel={`${who === 'you' ? 'Your' : 'Their'} ${CLASS_INFO[cls].label}: ${n}`}
                  style={{ width: 48, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}
                >
                  <T size={20} weight="display" style={{ color: n ? classColor(cls) : p.rule }}>
                    {n}
                  </T>
                </Pressable>
              )
            })}
          </Row>
        ))}
        <T size={14} tone="soft">
          Tap a number to jump to that move.
        </T>
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {history.map((m, i) => {
          const cls = review.moves[i]?.cls
          const active = ply === i + 1
          return (
            <Pressable
              key={i}
              onPress={() => setPly(i + 1)}
              accessibilityRole="button"
              style={{ width: '50%', minHeight: 40, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius, backgroundColor: active ? p.brandWash : 'transparent' }}
            >
              <T size={14} tone="soft" style={{ width: 26 }}>
                {i % 2 === 0 ? `${i / 2 + 1}.` : ''}
              </T>
              <T weight={active ? 'bold' : 'medium'}>{m.san}</T>
              {cls && KEY.includes(cls) && <ClassBadge cls={cls} size={20} />}
            </Pressable>
          )
        })}
      </View>
    </Screen>
  )
}

function Accuracy({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <View>
      <T size={44} weight="display" tone={strong ? 'brand' : 'soft'}>
        {value.toFixed(0)}%
      </T>
      <T size={14} tone="soft">
        {label}
      </T>
    </View>
  )
}

function Step({ label, back, disabled, onPress }: { label: string; back?: boolean; disabled: boolean; onPress: () => void }) {
  const p = usePalette()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: 60, height: 52, borderRadius: radius, borderWidth: 1.5, borderColor: p.rule, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}
    >
      <Chevron back={back} color={p.ink} />
    </Pressable>
  )
}

import { Chess } from 'chess.js'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { CLASS_INFO, MOVE_CLASSES, classCounts, type MoveClass } from '../../../../core/review'
import { allGames, reviewOne } from '../../lib/library'
import { useStore } from '../../state/store'
import { Board } from '../../ui/Board'
import { Button, ClassBadge, ProgressBar, Row, Rule, T, useClassColor } from '../../ui/kit'
import { Screen } from '../../ui/Screen'
import { WinCurve } from '../../ui/WinCurve'
import { radius, space, usePalette } from '../../ui/theme'

/** Labels worth jumping to: the moments that decided the game. */
const KEY: MoveClass[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder']
const RESULT = { win: 'You won', loss: 'You lost', draw: 'Draw' } as const

/** Game Review: replay any game with every move labelled, and play on from any point. */
export default function GameReview() {
  const p = usePalette()
  const classColor = useClassColor()
  const { id } = useLocalSearchParams<{ id: string }>()
  const games = useStore((s) => s.games)
  const summary = games[id]
  const library = useStore((s) => s.library)
  const source = useMemo(() => allGames(games, library).find((g) => g.id === id), [id, library, games])
  const [ply, setPlyRaw] = useState(0)
  /** Show the position before the move, with the better move drawn on it. */
  const [showBest, setShowBest] = useState(false)
  const setPly = (n: number) => {
    setShowBest(false)
    setPlyRaw(n)
  }
  const [graphWidth, setGraphWidth] = useState(0)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pgn = source?.pgn ?? summary?.pgn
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
  const color = summary?.userColor ?? source?.userColor ?? 'w'

  async function analyse() {
    if (!source) return
    setError(null)
    setProgress(0)
    try {
      await reviewOne(source, setProgress)
    } catch (e) {
      setError(`Couldn’t analyse this game: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setProgress(null)
    }
  }

  const back = (
    <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
      <T size={15} weight="medium" tone="soft">
        Back
      </T>
    </Pressable>
  )

  if (!source && !summary) return <Screen>{back}</Screen>
  const opponent = source?.opponent ?? summary!.opponent
  const result = source?.result ?? summary!.result

  if (!review || !history.length) {
    return (
      <Screen>
        {back}
        <View style={{ gap: space.xs }}>
          <T size={13} weight="medium" tone="soft">
            {RESULT[result]} · vs {opponent}
          </T>
          <T size={28} weight="display">
            Review this game
          </T>
        </View>
        {history.length > 0 && <Board fen={history.at(-1)!.after} orientation={color} disabled />}
        <T tone="soft">
          Stockfish will check every move, yours and your opponent’s, and label each one from Brilliant to Blunder. It runs on your phone and takes about half a minute.
        </T>
        {progress !== null ? (
          <View style={{ gap: space.xs }}>
            <ProgressBar value={progress} />
            <T size={13} tone="soft">
              Checking move {Math.max(1, Math.round(progress * history.length))} of {history.length}
            </T>
          </View>
        ) : (
          <Button label="Review game" onPress={() => void analyse()} disabled={!source} />
        )}
        {error && <T tone="blunder">{error}</T>}
      </Screen>
    )
  }

  const fen = ply === 0 ? history[0].before : history[ply - 1].after
  const last = ply > 0 ? history[ply - 1] : null
  const current = ply > 0 ? review.moves[ply - 1] : null
  const mine = last?.color === color
  const counts = { you: classCounts(history, review.moves, color), them: classCounts(history, review.moves, color === 'w' ? 'b' : 'w') }
  const keyMoments = review.moves.map((m, i) => ({ ply: i + 1, m })).filter(({ m }) => KEY.includes(m.cls))
  const nextKey = keyMoments.find((k) => k.ply > ply)
  const marks = keyMoments.map(({ ply: at, m }) => ({ ply: at, color: classColor(m.cls) }))
  const turnIsYours = new Chess(fen).turn() === color
  const opp = color === 'w' ? 'b' : 'w'

  const jumpTo = (cls: MoveClass, who: 'w' | 'b') => {
    const hits = review.moves.map((m, i) => ({ m, i })).filter(({ m, i }) => m.cls === cls && history[i].color === who)
    const next = hits.find(({ i }) => i + 1 > ply) ?? hits[0]
    if (next) setPly(next.i + 1)
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        {back}
        {source?.url ? (
          <Pressable onPress={() => void Linking.openURL(source.url)} hitSlop={12} accessibilityRole="link">
            <T size={15} weight="medium" tone="soft">
              chess.com ↗
            </T>
          </Pressable>
        ) : null}
      </Row>

      <Row style={{ justifyContent: 'space-between' }}>
        <T weight="medium">{opponent}</T>
        <T size={14} tone="soft">
          Accuracy {review.accuracy[opp].toFixed(1)}
        </T>
      </Row>
      <Board
        fen={showBest && last ? last.before : fen}
        orientation={color}
        disabled
        highlight={last && !showBest ? [last.from, last.to] : []}
        arrows={
          showBest && current?.bestUci
            ? [
                { from: last!.from, to: last!.to, color: classColor(current.cls) },
                { from: current.bestUci.slice(0, 2), to: current.bestUci.slice(2, 4), color: p.good },
              ]
            : []
        }
      />
      <Row style={{ justifyContent: 'space-between' }}>
        <T weight="medium">You</T>
        <T size={14} tone="soft">
          Accuracy {review.accuracy[color].toFixed(1)}
        </T>
      </Row>

      {/* What just happened, in one sentence. */}
      <View style={{ minHeight: 96, gap: space.xs, padding: space.m, borderRadius: radius, borderWidth: 1, borderColor: current ? classColor(current.cls) : p.rule }}>
        {current && last ? (
          <>
            <Row>
              <ClassBadge cls={current.cls} size={26} />
              <T size={20} weight="display" style={{ flex: 1 }}>
                {mine ? 'You' : opponent} played {last.san}: {CLASS_INFO[current.cls].label}
              </T>
            </Row>
            <T size={15} tone="soft">
              {CLASS_INFO[current.cls].meaning}
              {current.best ? ` Better was ${current.best}.` : ''}
            </T>
            {current.best && (
              <Button
                kind="quiet"
                label={showBest ? 'Back to the game' : `Show ${current.best} on the board`}
                onPress={() => setShowBest(!showBest)}
              />
            )}
          </>
        ) : (
          <>
            <T size={20} weight="display">
              {RESULT[result]} vs {opponent}
            </T>
            <T size={15} tone="soft">
              Step through with the arrows, or jump straight to the moves that decided the game.
            </T>
          </>
        )}
      </View>

      <Row style={{ gap: space.s }}>
        <Button kind="secondary" label="«" onPress={() => setPly(0)} disabled={ply === 0} style={{ flex: 1, paddingHorizontal: 0 }} />
        <Button kind="secondary" label="‹" onPress={() => setPly(Math.max(0, ply - 1))} disabled={ply === 0} style={{ flex: 1, paddingHorizontal: 0 }} />
        <Button kind="secondary" label="›" onPress={() => setPly(Math.min(history.length, ply + 1))} disabled={ply === history.length} style={{ flex: 1, paddingHorizontal: 0 }} />
        <Button kind="secondary" label="»" onPress={() => setPly(history.length)} disabled={ply === history.length} style={{ flex: 1, paddingHorizontal: 0 }} />
      </Row>
      <Button kind="secondary" label={nextKey ? `Next key moment: move ${Math.ceil(nextKey.ply / 2)}` : 'No more key moments'} disabled={!nextKey} onPress={() => nextKey && setPly(nextKey.ply)} />
      <Button
        label={turnIsYours ? 'Play on from here' : 'Play on from here (bot moves first)'}
        onPress={() => router.push({ pathname: '/play', params: { game: id, ply: String(ply) } })}
        disabled={new Chess(fen).isGameOver()}
      />

      <View onLayout={(e) => setGraphWidth(e.nativeEvent.layout.width)} style={{ gap: space.xs }}>
        <WinCurve curve={summary?.curve ?? []} width={graphWidth} marks={marks} cursor={ply} />
        <T size={12} tone="soft">
          Your winning chances move by move. Up is good for you. Dots are the key moments.
        </T>
      </View>

      <View style={{ gap: space.xs }}>
        <Rule style={{ marginBottom: space.s }} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={13} weight="medium" tone="soft" style={{ flex: 1 }}>
            Every move, rated
          </T>
          <T size={13} weight="medium" tone="soft" style={{ width: 56, textAlign: 'center' }}>
            You
          </T>
          <T size={13} weight="medium" tone="soft" style={{ width: 56, textAlign: 'center' }} numberOfLines={1}>
            Them
          </T>
        </Row>
        {MOVE_CLASSES.map((cls) => (
          <Row key={cls} style={{ justifyContent: 'space-between', paddingVertical: 2 }}>
            <Row style={{ flex: 1 }}>
              <ClassBadge cls={cls} />
              <T size={15}>{CLASS_INFO[cls].label}</T>
            </Row>
            {(['you', 'them'] as const).map((who) => {
              const n = counts[who][cls] ?? 0
              return (
                <Pressable key={who} disabled={!n} onPress={() => jumpTo(cls, who === 'you' ? color : opp)} style={{ width: 56, alignItems: 'center' }} accessibilityRole="button">
                  <T size={16} weight={n ? 'bold' : 'text'} tone={n ? 'ink' : 'soft'} style={n ? { color: classColor(cls) } : undefined}>
                    {n || '·'}
                  </T>
                </Pressable>
              )
            })}
          </Row>
        ))}
        <T size={12} tone="soft">
          Tap a number to jump to that move. Labels come from Stockfish on your phone, so a few may differ from chess.com’s.
        </T>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Rule style={{ width: '100%', marginBottom: space.s }} />
        {history.map((m, i) => {
          const cls = review.moves[i]?.cls
          const active = ply === i + 1
          const notable = cls && cls !== 'good' && cls !== 'excellent' && cls !== 'book' && cls !== 'best' && cls !== 'forced'
          return (
            <Pressable
              key={i}
              onPress={() => setPly(i + 1)}
              style={{ width: '50%', paddingVertical: 5, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius, backgroundColor: active ? p.goodWash : 'transparent' }}
            >
              <T size={14} tone="soft" style={{ width: 28, fontVariant: ['tabular-nums'] }}>
                {i % 2 === 0 ? `${i / 2 + 1}.` : ''}
              </T>
              {cls && <ClassBadge cls={cls} size={notable ? 18 : 12} />}
              <T size={15} weight={active ? 'bold' : 'text'}>
                {m.san}
              </T>
            </Pressable>
          )
        })}
      </View>
    </Screen>
  )
}

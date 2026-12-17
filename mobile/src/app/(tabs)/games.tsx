import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { ChessComError } from '../../../../core/chesscom'
import { allGames, refreshLibrary } from '../../lib/library'
import { useStore } from '../../state/store'
import { Button, ClassBadge, Row, Rule, T, Title } from '../../ui/kit'
import { Screen } from '../../ui/Screen'
import { space, usePalette } from '../../ui/theme'

const RESULT = { win: 'Won', loss: 'Lost', draw: 'Draw' } as const
const PAGE = 20

function when(ms: number) {
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Your chess.com history. Tap any game for a move-by-move review, analysed on the spot if needed. */
export default function Games() {
  const p = usePalette()
  const username = useStore((s) => s.settings.username)
  const library = useStore((s) => s.library)
  const analysed = useStore((s) => s.games)
  const list = useMemo(() => allGames(analysed, library), [library, analysed])
  const [limit, setLimit] = useState(PAGE)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function load(n: number) {
    setBusy(true)
    setMessage(null)
    try {
      const got = await refreshLibrary(n)
      setLimit(n)
      if (got < n) setMessage(got ? 'That’s all your games.' : 'No games found on chess.com for this username and game type.')
    } catch (e) {
      setMessage(e instanceof ChessComError ? e.message : 'Couldn’t load games. Try again.')
    } finally {
      setBusy(false)
    }
  }

  // Fetch the list once when the tab opens.
  useEffect(() => {
    if (username) void load(PAGE)
  }, [username])

  const resultTone = { win: 'good', loss: 'blunder', draw: 'soft' } as const

  return (
    <Screen>
      <Title kicker={list.length ? `${list.length} games from chess.com` : undefined}>Games</Title>
      <T tone="soft">Tap any game to see every move rated, from Brilliant to Blunder, and to play on from any point.</T>
      {busy && !list.length && <T tone="soft">Loading your games…</T>}
      {list.map((g) => {
        const review = analysed[g.id]?.review
        const counts = review ? countFor(review.moves.map((m) => m.cls), analysed[g.id]!.userColor) : null
        return (
          <Pressable
            key={g.id}
            onPress={() => router.push({ pathname: '/game/[id]', params: { id: g.id } })}
            accessibilityRole="button"
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Rule />
            <Row style={{ paddingVertical: space.m, justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ width: 52 }}>
                <T size={15} weight="bold" tone={resultTone[g.result]}>
                  {RESULT[g.result]}
                </T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="medium" numberOfLines={1}>
                  vs {g.opponent}
                </T>
                <T size={13} tone="soft">
                  {when(g.endTime)} · as {g.userColor === 'w' ? 'White' : 'Black'}
                  {g.userRating ? ` · you ${g.userRating}` : ''}
                </T>
              </View>
              {review ? (
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={15} weight="bold">
                    {review.accuracy[analysed[g.id]!.userColor].toFixed(0)}%
                  </T>
                  <Row style={{ gap: 6 }}>
                    {(['brilliant', 'great', 'blunder'] as const).map((c) =>
                      counts?.[c] ? (
                        <Row key={c} style={{ gap: 2 }}>
                          <ClassBadge cls={c} size={16} />
                          <T size={13}>{counts[c]}</T>
                        </Row>
                      ) : null,
                    )}
                  </Row>
                </View>
              ) : (
                <T size={13} tone="soft" style={{ color: p.good }}>
                  Review ›
                </T>
              )}
            </Row>
          </Pressable>
        )
      })}
      {message && <T tone="soft">{message}</T>}
      {username ? (
        <Button kind="secondary" label={busy ? 'Loading…' : list.length ? 'Load older games' : 'Load my games'} busy={busy} onPress={() => void load(list.length ? limit + PAGE : PAGE)} />
      ) : (
        <T tone="soft">Add your chess.com username on Today first.</T>
      )}
    </Screen>
  )
}

/** Counts of each label for your moves. White moves on even plies when the game starts from the usual position. */
function countFor(classes: string[], color: 'w' | 'b') {
  const counts: Record<string, number> = {}
  classes.forEach((c, i) => {
    if ((i % 2 === 0) === (color === 'w')) counts[c] = (counts[c] ?? 0) + 1
  })
  return counts
}

import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { ChessComError } from '../../../../core/chesscom'
import { SyncStrip } from '../../components/SyncStrip'
import { allGames, loadHistory } from '../../lib/library'
import { useStore } from '../../state/store'
import { Button, Chevron, ClassBadge, Row, T, Title } from '../../ui/kit'
import { Screen } from '../../ui/Screen'
import { radius, usePalette } from '../../ui/theme'

const RESULT = { win: 'Won', loss: 'Lost', draw: 'Draw' } as const
const PAGE = 20

function when(ms: number) {
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5)
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined })
}

/** Every game, newest first. Tap one for its review. */
export default function Games() {
  const p = usePalette()
  const username = useStore((s) => s.settings.username)
  const library = useStore((s) => s.library)
  const checked = useStore((s) => s.games)
  const list = useMemo(() => allGames(checked, library), [library, checked])
  const [limit, setLimit] = useState(PAGE)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function older() {
    const next = limit + PAGE
    setLimit(next)
    if (list.length >= next || !username) return
    setBusy(true)
    setMessage(null)
    try {
      if ((await loadHistory(next)) < next) setMessage('That’s all your games.')
    } catch (e) {
      setMessage(e instanceof ChessComError ? e.message : 'Couldn’t load games. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen tab>
      <Title sub="Tap a game to see every move rated, and to play on from any point.">Games</Title>
      <SyncStrip />
      {!list.length && (
        <View style={{ gap: 12 }}>
          <T>{username ? 'Your games show up here as soon as they’re downloaded.' : 'Add your chess.com username and your games show up here. Games you play against the bot land here too.'}</T>
          {!username && <Button label="Add username" onPress={() => router.push('/settings')} />}
        </View>
      )}
      {list.length > 0 && (
        <View style={{ borderRadius: radius, overflow: 'hidden', backgroundColor: p.card }}>
          {list.slice(0, limit).map((g, i) => {
            const summary = checked[g.id]
            const review = summary?.review
            const tone = { win: p.good, loss: p.blunder, draw: p.inkSoft }[g.result]
            return (
              <Pressable
                key={g.id}
                onPress={() => router.push({ pathname: '/game/[id]', params: { id: g.id } })}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.6 : 1, borderTopWidth: i ? 1 : 0, borderTopColor: p.rule, paddingVertical: 12, paddingHorizontal: 14, gap: 12 })}
              >
                <T size={20} weight="display" style={{ color: tone, width: 42 }}>
                  {RESULT[g.result]}
                </T>
                <View style={{ flex: 1 }}>
                  <T weight="bold" numberOfLines={1}>
                    {g.opponent}
                  </T>
                  <T size={14} tone="soft">
                    {when(g.endTime)}, {g.userColor === 'w' ? 'White' : 'Black'}
                  </T>
                </View>
                {review ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    <T weight="bold">{review.accuracy[summary.userColor].toFixed(0)}%</T>
                    <Row style={{ gap: 4 }}>
                      <T size={14} tone="soft">
                        {summary.blunders}
                      </T>
                      <ClassBadge cls="blunder" size={16} />
                    </Row>
                  </View>
                ) : (
                  <T size={14} weight="bold" tone="brand">
                    Review
                  </T>
                )}
                <Chevron />
              </Pressable>
            )
          })}
        </View>
      )}
      {list.length > 0 && (
        <T size={14} tone="soft">
          The percentage is your accuracy. The number under it counts your blunders.
        </T>
      )}
      {message && <T tone="soft">{message}</T>}
      {list.length > 0 && (username || list.length > limit) && <Button kind="secondary" label="Show older games" busy={busy} onPress={() => void older()} />}
    </Screen>
  )
}

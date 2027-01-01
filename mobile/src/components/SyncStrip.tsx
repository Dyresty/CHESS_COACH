import { Pressable, View } from 'react-native'
import { sync, useSync } from '../lib/sync'
import { useStore } from '../state/store'
import { ProgressBar, Row, T } from '../ui/kit'
import { radius, space, usePalette } from '../ui/theme'

/** One line on what the chess.com import is doing. */
export function SyncStrip() {
  const p = usePalette()
  const s = useSync()
  const username = useStore((st) => st.settings.username)
  if (!username) return null
  const box = { backgroundColor: p.card, borderRadius: radius, padding: space.m, gap: space.s }

  if (s.phase === 'checking')
    return (
      <View style={box}>
        <T size={15} weight="medium">
          Checking your games: {s.game} of {s.games}
        </T>
        <ProgressBar value={(s.game - 1 + s.fraction) / s.games} />
        <T size={14} tone="soft">
          You can train while this runs. Your own mistakes join the training as they’re found.
        </T>
      </View>
    )
  const failed = s.result && 'error' in s.result
  const text =
    s.phase === 'fetching'
      ? 'Getting your latest games from chess.com…'
      : s.result && 'error' in s.result
        ? s.result.error
        : s.result?.added
          ? `${s.result.added} new game${s.result.added === 1 ? '' : 's'} checked.`
          : 'Your chess.com games are up to date.'
  return (
    <Row style={{ justifyContent: 'space-between', gap: space.m }}>
      <T size={14} tone={failed ? 'blunder' : 'soft'} style={{ flex: 1 }}>
        {text}
      </T>
      {s.phase === 'idle' && (
        <Pressable onPress={() => void sync(true)} accessibilityRole="button" hitSlop={14}>
          <T size={14} weight="bold" tone="brand">
            {failed ? 'Try again' : 'Check now'}
          </T>
        </Pressable>
      )}
    </Row>
  )
}

import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, View } from 'react-native'
import { PATTERNS } from '../../../core/patterns'
import { asFixes } from '../../../core/plan'
import { isRetired } from '../../../core/srs'
import type { PatternTag } from '../../../core/types'
import { startSession } from '../lib/handoff'
import { useStore } from '../state/store'
import { Button, Chevron, ClassBadge, T, Title } from '../ui/kit'
import { Screen, TopBar } from '../ui/Screen'
import { radius, usePalette } from '../ui/theme'

const SHOWN = 40

/** All mistakes of one kind, newest first. */
export default function Mistakes() {
  const p = usePalette()
  const { tag } = useLocalSearchParams<{ tag: PatternTag }>()
  const mistakes = useStore((s) => s.mistakes)
  const list = useMemo(() => Object.values(mistakes).filter((m) => m.tag === tag).sort((a, b) => b.createdAt - a.createdAt), [mistakes, tag])
  const open = list.filter((m) => !isRetired(m))
  const info = PATTERNS[tag]
  if (!info) return <Screen top={<TopBar />}>{null}</Screen>

  return (
    <Screen top={<TopBar />} footer={<Button label="Practise these" disabled={!list.length} onPress={() => startSession({ title: info.label, exercises: asFixes((open.length ? open : list).slice(0, 10)) })} />}>
      <Title sub={info.habit}>{info.label}</Title>
      <T size={15} tone="soft">
        {list.length} found, {list.length - open.length} fixed. A mistake counts as fixed once you’ve solved it and it isn’t due again for a week.
      </T>
      <View style={{ borderRadius: radius, overflow: 'hidden', backgroundColor: p.card }}>
        {list.slice(0, SHOWN).map((m, i) => (
          <Pressable
            key={m.id}
            onPress={() => startSession({ title: info.label, exercises: asFixes([m]) })}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: p.rule }}
          >
            <ClassBadge cls={m.severity} size={24} />
            <View style={{ flex: 1 }}>
              <T weight="bold">You played {m.played}</T>
              <T size={14} tone="soft">
                Move {m.moveNumber}, {new Date(m.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </T>
            </View>
            {isRetired(m) && (
              <T size={14} weight="bold" tone="good">
                Fixed
              </T>
            )}
            <Chevron />
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

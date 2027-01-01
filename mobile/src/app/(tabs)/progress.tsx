import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg'
import { PATTERNS } from '../../../../core/patterns'
import { ratedGames } from '../../../../core/plan'
import { isRetired } from '../../../../core/srs'
import { streak, today } from '../../../../core/state'
import type { PatternTag } from '../../../../core/types'
import { useStore } from '../../state/store'
import { Card, Chevron, Heading, ProgressBar, Row, T, Title } from '../../ui/kit'
import { Screen } from '../../ui/Screen'
import { font, space, usePalette } from '../../ui/theme'

const average = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export default function Progress() {
  const p = usePalette()
  const state = useStore((s) => s)
  const { mistakes, activity } = state
  const [chartWidth, setChartWidth] = useState(0)
  const games = useMemo(() => ratedGames(state), [state])
  const groups = useMemo(() => {
    const map = new Map<PatternTag, { all: number; fixed: number }>()
    for (const m of Object.values(mistakes)) {
      const g = map.get(m.tag) ?? { all: 0, fixed: 0 }
      map.set(m.tag, { all: g.all + 1, fixed: g.fixed + (isRetired(m) ? 1 : 0) })
    }
    return [...map.entries()].sort((a, b) => Number(a[0] === 'other') - Number(b[0] === 'other') || b[1].all - a[1].all)
  }, [mistakes])

  const recent = games.slice(0, 10)
  const previous = games.slice(10, 20)
  const rate = average(recent.map((g) => g.blunders))
  const before = previous.length >= 5 ? average(previous.map((g) => g.blunders)) : null
  const rating = games.find((g) => g.userRating)?.userRating
  const chart = games.slice(0, 15).reverse()
  const max = Math.max(3, ...chart.map((g) => g.blunders))
  const days = streak(activity)
  const gap = 5
  const barW = chart.length ? Math.min(28, (chartWidth - gap * (chart.length - 1)) / chart.length) : 0
  const H = 90
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + i)
    return { letter: LETTERS[d.getDay()], on: !!activity?.[today(d)], key: today(d) }
  })

  return (
    <Screen tab>
      <Title>Progress</Title>

      {games.length > 0 ? (
        <Card style={{ gap: space.m }}>
          <View>
            <Row style={{ alignItems: 'flex-end' }}>
              <T size={68} weight="display" tone="brand">
                {rate.toFixed(1)}
              </T>
              <T weight="bold" style={{ marginBottom: 12, flex: 1 }}>
                blunders per game
              </T>
            </Row>
            <T size={15} tone="soft">
              {before !== null
                ? rate < before - 0.05
                  ? `Down from ${before.toFixed(1)} in the ten games before. That’s what moves your rating.`
                  : rate > before + 0.05
                    ? `Up from ${before.toFixed(1)} in the ten games before.`
                    : 'About the same as the ten games before.'
                : `Your last ${recent.length === 1 ? 'game' : `${recent.length} games`}. Lower is better. Aim for under 1 first.`}
            </T>
          </View>
          <View onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
            <Svg width={chartWidth} height={H + 18}>
              {chart.map((g, i) => {
                const h = Math.max(3, (g.blunders / max) * H)
                const x = i * (barW + gap)
                return (
                  <G key={g.id}>
                    <Rect x={x} y={H + 18 - h} width={Math.max(1, barW)} height={h} rx={2} fill={i >= chart.length - 10 ? p.brandText : p.rule} />
                    <SvgText x={x + barW / 2} y={H + 13 - h} fontSize={12} fill={p.inkSoft} textAnchor="middle" fontFamily={font.medium}>
                      {g.blunders}
                    </SvgText>
                  </G>
                )
              })}
            </Svg>
          </View>
          <T size={14} tone="soft">
            Blunders in each game, newest on the right.{chart.length > 10 ? ' The average counts the blue ones.' : ''}
          </T>
        </Card>
      ) : (
        <T>{state.settings.username ? 'Your numbers show up here once the first games are checked.' : 'Add your chess.com username in Settings to track your blunders per game, the number that matters most at the start.'}</T>
      )}

      <Card style={{ gap: space.m }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Heading>{days ? `${days} day${days === 1 ? '' : 's'} in a row` : 'This week'}</Heading>
          {rating ? (
            <T size={15} tone="soft">
              Rating {rating}
            </T>
          ) : null}
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          {week.map((d) => (
            <View key={d.key} style={{ alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${d.key}: ${d.on ? 'trained' : 'no training'}`}>
              <View style={{ width: 32, height: 32, borderRadius: 4, backgroundColor: d.on ? p.accent : p.ground }} />
              <T size={13} tone="soft">
                {d.letter}
              </T>
            </View>
          ))}
        </Row>
      </Card>

      {groups.length > 0 && (
        <View style={{ gap: space.m }}>
          <Heading>Your mistakes by kind</Heading>
          <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
            {groups.map(([tag, g], i) => (
              <Pressable
                key={tag}
                onPress={() => router.push({ pathname: '/mistakes', params: { tag } })}
                accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: p.rule }}
              >
                <T size={28} weight="display" style={{ width: 38 }}>
                  {g.all}
                </T>
                <View style={{ flex: 1, gap: 6 }}>
                  <T weight="bold">{PATTERNS[tag].label}</T>
                  <ProgressBar value={g.fixed / g.all} color={p.good} height={6} />
                  <T size={14} tone="soft">
                    {g.fixed} of {g.all} fixed
                  </T>
                </View>
                <Chevron />
              </Pressable>
            ))}
          </Card>
        </View>
      )}
    </Screen>
  )
}

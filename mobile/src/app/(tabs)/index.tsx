import { router, useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { useCallback, useMemo } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PATTERNS } from '../../../../core/patterns'
import { asFixes, buildDaily, buildPuzzles, buildSafe, buildThreats, dailyPlan, ladderLevel, ratedGames } from '../../../../core/plan'
import { weaknessRanking } from '../../../../core/session'
import { streak } from '../../../../core/state'
import type { State } from '../../../../core/types'
import { SyncStrip } from '../../components/SyncStrip'
import { markTip } from '../../lib/grade'
import { startSession } from '../../lib/handoff'
import { getState, useStore } from '../../state/store'
import { BoardList, Button, Card, Heading, ICON, IconButton, ProgressBar, Row, T } from '../../ui/kit'
import { Piece } from '../../ui/Piece'
import { space, usePalette } from '../../ui/theme'

export default function Train() {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  const state = useStore((s) => s)
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light')
      return () => setStatusBarStyle('auto')
    }, []),
  )

  const plan = useMemo(() => dailyPlan(state), [state])
  const focus = useMemo(() => weaknessRanking(Object.values(state.games))[0], [state.games])
  const games = useMemo(() => ratedGames(state).length, [state])
  const days = streak(state.activity)
  const finished = plan.left === 0
  const unsafe = useMemo(() => Object.values(state.mistakes).filter((m) => m.tag === 'hung-piece' || m.tag === 'missed-threat').length, [state.mistakes])

  const parts = [
    [plan.parts.threat, 'Spot the threat'],
    [plan.parts.fix, 'Fix your own mistakes'],
    [plan.parts.free, 'Win a free piece'],
    [plan.parts.mate, 'Give checkmate'],
  ].filter(([n]) => n) as [number, string][]

  function practiseFocus() {
    const list = Object.values(getState().mistakes)
      .filter((m) => m.tag === focus.tag)
      .sort((a, b) => +new Date(a.card.due) - +new Date(b.card.due))
    startSession({ title: PATTERNS[focus.tag].label, exercises: asFixes(list.slice(0, 8)) })
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: p.ground }} contentContainerStyle={{ paddingBottom: space.xl }}>
      <View style={{ backgroundColor: p.brand, paddingTop: insets.top + space.s, paddingHorizontal: space.l, paddingBottom: space.l, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -52, top: insets.top + 34, opacity: 0.95 }}>
          <Piece code="wN" size={210} />
        </View>
        <Row style={{ justifyContent: 'space-between', marginRight: -8 }}>
          <T size={15} weight="medium" tone="onBrandSoft">
            {days > 0 ? `${days} day${days === 1 ? '' : 's'} in a row` : 'Chess Coach'}
          </T>
          <IconButton label="Settings" path={ICON.sliders} color={p.onBrand} onPress={() => router.push('/settings')} />
        </Row>
        <View style={{ gap: space.m, marginTop: space.s }}>
          <T size={46} weight="display" tone="onBrand" style={{ maxWidth: 220 }}>
            {finished ? 'Done for today' : 'Today’s training'}
          </T>
          {finished ? (
            <T tone="onBrandSoft" style={{ maxWidth: 200 }}>
              All {plan.size} finished. A game on chess.com is the best next step.
            </T>
          ) : (
            <View style={{ gap: 2, minHeight: 84 }}>
              {parts.map(([n, label]) => (
                <Row key={label} style={{ gap: 10 }}>
                  <T size={24} weight="display" style={{ color: p.accent, width: 22 }}>
                    {n}
                  </T>
                  <T size={16} weight="medium" tone="onBrand">
                    {label}
                  </T>
                </Row>
              ))}
            </View>
          )}
          {plan.done > 0 && !finished && <ProgressBar value={plan.done / plan.size} color={p.accent} track="rgba(255,255,255,0.25)" />}
          {finished ? (
            <Button kind="accent" label="Keep training" onPress={() => startSession({ title: 'Extra training', exercises: buildDaily({ ...getState(), daily: undefined } as State) })} />
          ) : (
            <Button
              kind="accent"
              label={plan.done ? `Continue, ${plan.left} left` : `Start, about ${Math.max(2, Math.round(plan.left / 2))} minutes`}
              onPress={() => startSession({ title: 'Today’s training', exercises: buildDaily(getState()), daily: true })}
            />
          )}
        </View>
      </View>

      <View style={{ paddingHorizontal: space.m + 4, paddingTop: space.m + 4, gap: space.l }}>
        <SyncStrip />

        {state.settings.username && !state.settings.seenTips?.v2 ? (
          <Card>
            <Heading>The app has a new shape</Heading>
            <T size={15}>
              Everything you need each day is now behind the yellow button. Play has full games against the bot. Your mistakes moved to Progress. Your games and history are all still here.
            </T>
            <Row style={{ gap: space.s }}>
              <Button kind="secondary" label="Got it" onPress={() => markTip('v2')} />
              <Button kind="quiet" label="How it works" onPress={() => router.push('/help')} />
            </Row>
          </Card>
        ) : null}

        {focus && games >= 3 && (
          <Card>
            <T size={14} weight="medium" tone="soft">
              Your most common mistake
            </T>
            <Heading>{PATTERNS[focus.tag].label}</Heading>
            <T size={15}>
              {focus.count === 1 ? 'Once' : `${focus.count} times`} in your last {Math.min(games, 20)} game{games === 1 ? '' : 's'}. {PATTERNS[focus.tag].habit}
            </T>
            <Button kind="secondary" label="Practise only these" onPress={practiseFocus} style={{ marginTop: space.xs }} />
          </Card>
        )}

        <View style={{ gap: space.m }}>
          <Heading>Practise one skill</Heading>
          <BoardList
            items={[
              { key: 'threat', piece: 'bQ', title: 'Spot the threat', text: 'See what their last move attacks', onPress: () => startSession({ title: 'Spot the threat', exercises: buildThreats(getState(), 8) }) },
              ...(unsafe >= 2
                ? [{ key: 'safe', piece: 'wN', title: 'Safe or not?', text: 'Judge moves from your own games', onPress: () => startSession({ title: 'Safe or not?', exercises: buildSafe(getState(), 10) }) }]
                : []),
              { key: 'free', piece: 'bR', title: 'Win a free piece', text: level(state, 'free'), onPress: () => startSession({ title: 'Win a free piece', exercises: buildPuzzles(getState(), 'free', 8) }) },
              { key: 'mate1', piece: 'wQ', title: 'Checkmate in one', text: level(state, 'mate1'), onPress: () => startSession({ title: 'Checkmate in one', exercises: buildPuzzles(getState(), 'mate1', 8) }) },
              { key: 'mate2', piece: 'bK', title: 'Checkmate in two', text: level(state, 'mate2'), onPress: () => startSession({ title: 'Checkmate in two', exercises: buildPuzzles(getState(), 'mate2', 5) }) },
            ]}
          />
        </View>

        <Button kind="quiet" label="How the app works" onPress={() => router.push('/help')} />
      </View>
    </ScrollView>
  )
}

function level(state: State, theme: 'mate1' | 'mate2' | 'free') {
  const l = ladderLevel(state, theme)
  return `Level ${l.level} of ${l.levels}`
}

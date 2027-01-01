import { useState } from 'react'
import { Pressable, Switch, View } from 'react-native'
import { BOT_LEVELS, type BotLevel } from '../../../../core/bot'
import { buildWarmup } from '../../../../core/plan'
import { startSession } from '../../lib/handoff'
import { resumeFullGame, startFullGame } from '../../lib/match'
import { getState, setState, useStore } from '../../state/store'
import { Button, Card, Choice, Heading, PieceSquare, Row, T, Title } from '../../ui/kit'
import { Screen } from '../../ui/Screen'
import { radius, space, usePalette } from '../../ui/theme'

const PIECE: Record<BotLevel, string> = { gentle: 'bP', easy: 'bN', medium: 'bR', hard: 'bQ' }

export default function Play() {
  const p = usePalette()
  const settings = useStore((s) => s.settings)
  const open = useStore((s) => s.botGame)
  const level = settings.botLevel ?? 'gentle'
  const [side, setSide] = useState<'w' | 'b' | 'any'>('w')
  const update = (patch: Partial<typeof settings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))

  return (
    <Screen tab>
      <Title>Play</Title>

      <Card>
        <Heading>About to play on chess.com?</Heading>
        <T size={15}>Warm up your eyes first: six quick positions, two or three minutes.</T>
        <Button kind="secondary" label="Warm up" onPress={() => startSession({ title: 'Warm-up', exercises: buildWarmup(getState()), warmup: true })} />
      </Card>

      {open && (
        <Card>
          <Heading>Unfinished game</Heading>
          <T size={15}>
            You are {open.userColor === 'w' ? 'White' : 'Black'}, move {Math.floor(open.moves.length / 2) + 1}. Starting a new game replaces it.
          </T>
          <Button label="Continue game" onPress={resumeFullGame} />
        </Card>
      )}

      <View style={{ gap: space.m }}>
        <Heading>Play the bot</Heading>
        <View style={{ borderRadius: radius, overflow: 'hidden', backgroundColor: p.card }} accessibilityRole="radiogroup">
          {(Object.keys(BOT_LEVELS) as BotLevel[]).map((k, i) => {
            const on = k === level
            return (
              <Pressable key={k} onPress={() => update({ botLevel: k })} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: on ? p.brandWash : undefined }}>
                <PieceSquare code={PIECE[k]} dark={i % 2 === 1} size={56} />
                <View style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 14 }}>
                  <T size={17} weight="bold">
                    {BOT_LEVELS[k].label}
                  </T>
                  {on && (
                    <T size={14} tone="soft">
                      {BOT_LEVELS[k].blurb}
                    </T>
                  )}
                </View>
                <View style={{ width: 22, height: 22, borderRadius: 11, marginRight: 14, borderWidth: on ? 7 : 2, borderColor: on ? p.brandText : p.inkSoft }} />
              </Pressable>
            )
          })}
        </View>
        <Choice
          value={side}
          options={[
            ['w', 'White'],
            ['b', 'Black'],
            ['any', 'Random'],
          ]}
          onChange={setSide}
        />
        <Row style={{ justifyContent: 'space-between', gap: space.m }}>
          <View style={{ flex: 1 }}>
            <T weight="bold">Blunder guard</T>
            <T size={14} tone="soft">
              Stops you before a move that loses a piece, and says why.
            </T>
          </View>
          <Switch accessibilityLabel="Blunder guard" value={settings.safetyCheck} onValueChange={(v) => update({ safetyCheck: v })} trackColor={{ true: p.brand, false: p.rule }} thumbColor="#FFFFFF" />
        </Row>
        <Button kind={open ? 'secondary' : 'primary'} label="Start new game" onPress={() => startFullGame(side === 'any' ? (Math.random() < 0.5 ? 'w' : 'b') : side)} />
      </View>
    </Screen>
  )
}

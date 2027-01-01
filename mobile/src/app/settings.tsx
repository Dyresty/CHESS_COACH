import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, Switch, TextInput, View } from 'react-native'
import { sync } from '../lib/sync'
import { resetAll, setState, useStore } from '../state/store'
import { Button, Choice, Row, Rule, T, Title } from '../ui/kit'
import { Screen, TopBar } from '../ui/Screen'
import { font, radius, space, usePalette } from '../ui/theme'

export default function Settings() {
  const p = usePalette()
  const settings = useStore((s) => s.settings)
  const [name, setName] = useState(settings.username)
  const update = (patch: Partial<typeof settings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  const changed = name.trim() !== settings.username && !!name.trim()

  function saveName() {
    if (!changed) return
    update({ username: name.trim() })
    void sync(true)
  }

  return (
    <Screen top={<TopBar />}>
      <Title>Settings</Title>

      <View style={{ gap: space.s }}>
        <T weight="bold">chess.com username</T>
        <Row>
          <TextInput
            value={name}
            onChangeText={setName}
            onSubmitEditing={saveName}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="chess.com username"
            style={{ flex: 1, minHeight: 52, borderWidth: 1.5, borderColor: p.rule, backgroundColor: p.card, borderRadius: radius, paddingHorizontal: space.m, fontFamily: font.medium, fontSize: 17, color: p.ink }}
          />
          {changed && <Button label="Save" onPress={saveName} />}
        </Row>
      </View>

      <View style={{ gap: space.s }}>
        <T weight="bold">Which games to use</T>
        <Choice
          value={settings.timeClass}
          options={[
            ['rapid', 'Rapid'],
            ['blitz', 'Blitz'],
            ['bullet', 'Bullet'],
            ['all', 'All'],
          ]}
          onChange={(v) => {
            update({ timeClass: v })
            void sync(true)
          }}
        />
      </View>

      <View style={{ gap: space.s }}>
        <T weight="bold">Daily training</T>
        <Choice
          value={settings.dailySize ?? 12}
          options={[
            [6, 'Short, 6'],
            [12, 'Normal, 12'],
            [20, 'Long, 20'],
          ]}
          onChange={(v) => update({ dailySize: v })}
        />
      </View>

      <Row style={{ justifyContent: 'space-between', gap: space.m }}>
        <View style={{ flex: 1 }}>
          <T weight="bold">Blunder guard</T>
          <T size={14} tone="soft">
            In games against the bot, stops you before a move that loses a piece.
          </T>
        </View>
        <Switch accessibilityLabel="Blunder guard" value={settings.safetyCheck} onValueChange={(v) => update({ safetyCheck: v })} trackColor={{ true: p.brand, false: p.rule }} thumbColor="#FFFFFF" />
      </Row>

      <Rule />
      <Button kind="secondary" label="How the app works" onPress={() => router.push('/help')} />
      <Button
        kind="quiet"
        danger
        label="Delete all games and progress"
        onPress={() =>
          Alert.alert('Delete everything?', 'Your games, mistakes and training history on this phone will be removed. This can’t be undone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => {
                resetAll()
                router.dismissAll()
              },
            },
          ])
        }
      />
      <T size={13} tone="soft">
        Your games stay on this phone. Uses Stockfish and the cburnett pieces.
      </T>
    </Screen>
  )
}

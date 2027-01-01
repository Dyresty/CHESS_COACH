import { router } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { sync } from '../lib/sync'
import { setState } from '../state/store'
import { Button, T } from '../ui/kit'
import { Piece } from '../ui/Piece'
import { font, radius, space, usePalette } from '../ui/theme'

export default function Welcome() {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  const [name, setName] = useState('')

  useEffect(() => {
    setStatusBarStyle('light')
    return () => setStatusBarStyle('auto')
  }, [])

  function start(username: string) {
    setState((s) => ({ ...s, settings: { ...s.settings, username, seenTips: { ...s.settings.seenTips, welcome: true, v2: true } } }))
    if (username) void sync(true)
    router.replace('/')
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: p.brand }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.l, paddingHorizontal: space.l, justifyContent: 'space-between', gap: space.xl }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: space.m }}>
          <View style={{ marginLeft: -18 }}>
            <Piece code="wN" size={150} />
          </View>
          <T size={50} weight="display" tone="onBrand">
            Get better from your own games.
          </T>
          <T size={17} tone="onBrandSoft">
            Chess Coach reads your chess.com games, finds the moves that cost you, and trains you on them for a few minutes a day.
          </T>
        </View>
        <View style={{ gap: space.m }}>
          <T weight="bold" tone="onBrand">
            Your chess.com username
          </T>
          <TextInput
            value={name}
            onChangeText={setName}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Your chess.com username"
            returnKeyType="go"
            onSubmitEditing={() => name.trim() && start(name.trim())}
            style={{ backgroundColor: '#FFFFFF', borderRadius: radius, minHeight: 54, paddingHorizontal: space.m + 4, fontFamily: font.medium, fontSize: 18, color: '#12203A' }}
          />
          <Button kind="accent" label="Find my mistakes" disabled={!name.trim()} onPress={() => start(name.trim())} />
          <Button kind="quiet" onBlue label="Start without an account" onPress={() => start('')} style={{ alignSelf: 'center' }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

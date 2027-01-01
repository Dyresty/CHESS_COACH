import { Barlow_400Regular, Barlow_500Medium, Barlow_700Bold, useFonts } from '@expo-google-fonts/barlow'
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { AppState, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { EngineHost } from '../engine/EngineHost'
import { sync } from '../lib/sync'
import { hydrate } from '../state/store'
import { usePalette } from '../ui/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const p = usePalette()
  const [fontsLoaded, fontError] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_700Bold, BarlowCondensed_700Bold })
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    void hydrate().then(() => {
      setHydrated(true)
      void sync()
    })
    // Coming back from a game on chess.com picks up that game.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void sync())
    return () => sub.remove()
  }, [])

  const ready = (fontsLoaded || !!fontError) && hydrated
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync()
  }, [ready])

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: p.ground }}>
        <StatusBar style="auto" />
        {/* The engine starts loading while fonts and saved data load. */}
        <EngineHost />
        {ready && (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.ground }, animation: 'slide_from_right' }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="welcome" />
            <Stack.Screen name="session" options={{ gestureEnabled: false, animation: 'fade_from_bottom' }} />
            <Stack.Screen name="match" options={{ gestureEnabled: false }} />
            <Stack.Screen name="game/[id]" />
            <Stack.Screen name="mistakes" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="help" />
          </Stack>
        )}
      </View>
    </SafeAreaProvider>
  )
}

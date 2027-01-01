import { Redirect, Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { useStore } from '../../state/store'
import { font, usePalette } from '../../ui/theme'

/** Solid shapes, drawn for this app: a target, a pawn, a scoresheet, rising bars. */
const SHAPES = {
  train: 'M12 2 A10 10 0 1 0 12 22 A10 10 0 1 0 12 2 Z M12 5.4 A6.6 6.6 0 1 1 12 18.6 A6.6 6.6 0 1 1 12 5.4 Z M12 8.6 A3.4 3.4 0 1 0 12 15.4 A3.4 3.4 0 1 0 12 8.6 Z',
  play: 'M12 2.5 A4.2 4.2 0 0 1 14.9 9.8 H16.5 V12 H14.4 C14.6 14.8 15.8 16.6 18 18 V21.5 H6 V18 C8.2 16.6 9.4 14.8 9.6 12 H7.5 V9.8 H9.1 A4.2 4.2 0 0 1 12 2.5 Z',
  games: 'M4 2.5 H20 V21.5 H4 Z M7 6.5 V8.7 H11 V6.5 Z M13 6.5 V8.7 H17 V6.5 Z M7 11 V13.2 H11 V11 Z M13 11 V13.2 H17 V11 Z M7 15.5 V17.7 H11 V15.5 Z',
  progress: 'M3 21.5 V14 H7.6 V21.5 Z M9.7 21.5 V9 H14.3 V21.5 Z M16.4 21.5 V3 H21 V21.5 Z',
}

const icon = (shape: keyof typeof SHAPES) =>
  function TabIcon({ color }: { color: unknown }) {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d={SHAPES[shape]} fill={color as string} fillRule="evenodd" />
      </Svg>
    )
  }

export default function TabsLayout() {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  const started = useStore((s) => !!s.settings.username || !!s.settings.seenTips?.welcome)
  if (!started) return <Redirect href="/welcome" />
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: p.ground },
        tabBarStyle: { backgroundColor: p.card, borderTopColor: p.rule, height: 62 + insets.bottom, paddingTop: 6 },
        tabBarActiveTintColor: p.brandText,
        tabBarInactiveTintColor: p.inkSoft,
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Train', tabBarIcon: icon('train') }} />
      <Tabs.Screen name="play" options={{ title: 'Play', tabBarIcon: icon('play') }} />
      <Tabs.Screen name="games" options={{ title: 'Games', tabBarIcon: icon('games') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('progress') }} />
    </Tabs>
  )
}

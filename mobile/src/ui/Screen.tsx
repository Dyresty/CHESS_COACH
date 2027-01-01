import type { ReactNode } from 'react'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ICON, IconButton, T } from './kit'
import { space, usePalette } from './theme'

/** Top line of every screen that isn't a tab: a way out on the left, something small on the right. */
export function TopBar({ title, right, close, onBack }: { title?: string; right?: ReactNode; close?: boolean; onBack?: () => void }) {
  const p = usePalette()
  const leave = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, marginLeft: -8, minHeight: 40 }}>
      <IconButton label={close ? 'Close' : 'Back'} path={close ? ICON.close : ICON.back} onPress={leave} color={p.ink} />
      {title ? (
        <T weight="bold" size={17} numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </T>
      ) : null}
      {right}
    </View>
  )
}

/**
 * Standard page. `top` and `footer` stay put while the middle scrolls, so the next step is always on screen.
 * `tab` pages leave the bottom inset to the tab bar; `centre` puts a short page in the middle, for exercises.
 */
export function Screen({ children, top, footer, tab, centre }: { children: ReactNode; top?: ReactNode; footer?: ReactNode; tab?: boolean; centre?: boolean }) {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: p.ground }}>
      {top && <View style={{ paddingTop: insets.top + space.xs, paddingHorizontal: space.m + 4 }}>{top}</View>}
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: centre ? 'center' : undefined, paddingTop: top ? space.s : insets.top + space.l, paddingHorizontal: space.m + 4, paddingBottom: footer || tab ? space.l : insets.bottom + space.xl, gap: space.l }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer && <View style={{ paddingHorizontal: space.m + 4, paddingBottom: insets.bottom + space.m, paddingTop: space.m, gap: space.s, backgroundColor: p.card, borderTopWidth: 1, borderTopColor: p.rule }}>{footer}</View>}
    </View>
  )
}

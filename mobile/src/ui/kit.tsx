import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { CLASS_INFO, type MoveClass } from '../../../core/review'
import { Piece } from './Piece'
import { font, radius, space, usePalette } from './theme'

type Tone = 'ink' | 'soft' | 'good' | 'blunder' | 'mistake' | 'brand' | 'onBrand' | 'onBrandSoft'

export function T({
  children,
  size = 16,
  weight = 'text',
  tone = 'ink',
  style,
  numberOfLines,
}: {
  children: ReactNode
  size?: number
  weight?: keyof typeof font
  tone?: Tone
  style?: StyleProp<TextStyle>
  numberOfLines?: number
}) {
  const p = usePalette()
  const color = { ink: p.ink, soft: p.inkSoft, good: p.good, blunder: p.blunder, mistake: p.mistake, brand: p.brandText, onBrand: p.onBrand, onBrandSoft: p.onBrandSoft }[tone]
  return (
    <Text
      numberOfLines={numberOfLines}
      accessibilityRole={weight === 'display' && size >= 26 ? 'header' : undefined}
      style={[{ fontFamily: font[weight], fontSize: size, lineHeight: Math.round(size * (weight === 'display' ? 1.08 : 1.38)), color }, style]}
    >
      {children}
    </Text>
  )
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <T size={38} weight="display">
        {children}
      </T>
      {sub ? <T tone="soft">{sub}</T> : null}
    </View>
  )
}

/** A heading inside a page. */
export function Heading({ children }: { children: ReactNode }) {
  return (
    <T size={24} weight="display">
      {children}
    </T>
  )
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
  danger,
  onBlue,
  style,
}: {
  label: string
  onPress: () => void
  /** accent is the one yellow button on a blue area. */
  kind?: 'primary' | 'accent' | 'secondary' | 'quiet'
  danger?: boolean
  /** For a quiet button on a blue area. */
  onBlue?: boolean
  disabled?: boolean
  busy?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const p = usePalette()
  const bg = { primary: p.brand, accent: p.accent, secondary: p.card, quiet: 'transparent' }[kind]
  const fg = onBlue ? p.onBrand : danger ? p.blunder : { primary: p.onBrand, accent: p.onAccent, secondary: p.ink, quiet: p.brandText }[kind]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        kind === 'quiet' && styles.quiet,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? p.rule : 'transparent', opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <T size={17} weight="bold" numberOfLines={1} style={{ color: fg }}>
          {label}
        </T>
      )}
    </Pressable>
  )
}

export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  const p = usePalette()
  return <View style={[{ height: 1, backgroundColor: p.rule }, style]} />
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.s }, style]}>{children}</View>
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePalette()
  return <View style={[{ backgroundColor: p.card, borderRadius: radius, padding: space.m + 4, gap: space.s }, style]}>{children}</View>
}

export function ProgressBar({ value, height = 8, color, track }: { value: number; height?: number; color?: string; track?: string }) {
  const p = usePalette()
  return (
    <View style={{ height, backgroundColor: track ?? p.rule, borderRadius: height / 2, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, height: '100%', borderRadius: height / 2, backgroundColor: color ?? p.brand }} />
    </View>
  )
}

/** Pick one of a few options. */
export function Choice<V extends string | number>({ value, options, onChange }: { value: V; options: readonly (readonly [V, string])[]; onChange: (v: V) => void }) {
  const p = usePalette()
  return (
    <View style={{ flexDirection: 'row', borderRadius: radius, backgroundColor: p.rule, padding: 3, gap: 3 }}>
      {options.map(([v, label]) => {
        const on = v === value
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={{ flex: 1, minHeight: 44, borderRadius: radius - 3, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.card : 'transparent' }}
          >
            <T size={15} weight={on ? 'bold' : 'medium'} tone={on ? 'ink' : 'soft'} numberOfLines={1}>
              {label}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A piece on its square. Stacked in a list, the squares alternate like a file on the board. */
export function PieceSquare({ code, dark, size = 64 }: { code: string; dark?: boolean; size?: number }) {
  const p = usePalette()
  return (
    <View style={{ width: size, alignSelf: 'stretch', minHeight: size, backgroundColor: dark ? p.boardDark : p.boardLight, alignItems: 'center', justifyContent: 'center' }}>
      <Piece code={code} size={size * 0.82} />
    </View>
  )
}

/** A tappable list whose left edge is a strip of board squares. */
export function BoardList({ items }: { items: { key: string; piece: string; title: string; text: string; side?: ReactNode; onPress: () => void }[] }) {
  const p = usePalette()
  return (
    <View style={{ borderRadius: radius, overflow: 'hidden', backgroundColor: p.card }}>
      {items.map((item, i) => (
        <Pressable
          key={item.key}
          onPress={item.onPress}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${item.text}`}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.7 : 1 })}
        >
          <PieceSquare code={item.piece} dark={i % 2 === 1} />
          <View style={{ flex: 1, paddingVertical: 10, paddingLeft: 14, paddingRight: 8 }}>
            <T size={17} weight="bold">
              {item.title}
            </T>
            <T size={14} tone="soft">
              {item.text}
            </T>
          </View>
          {item.side}
          <View style={{ paddingHorizontal: space.s }}>
            <Chevron />
          </View>
        </Pressable>
      ))}
    </View>
  )
}

export function Chevron({ back, color }: { back?: boolean; color?: string }) {
  const p = usePalette()
  return (
    <Svg width={20} height={20} viewBox="0 0 20 20">
      <Path d={back ? 'M12.5 4 L6.5 10 L12.5 16' : 'M7.5 4 L13.5 10 L7.5 16'} stroke={color ?? p.inkSoft} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

export function IconButton({ label, path, onPress, color, fill }: { label: string; path: string; onPress: () => void; color?: string; fill?: boolean }) {
  const p = usePalette()
  const c = color ?? p.inkSoft
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={({ pressed }) => ({ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d={path} stroke={fill ? 'none' : c} fill={fill ? c : 'none'} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  )
}

export const ICON = {
  close: 'M5 5 L19 19 M19 5 L5 19',
  back: 'M15 4 L7 12 L15 20',
  sliders: 'M4 7 H11 M17 7 H20 M14 4.5 V9.5 M4 17 H7 M13 17 H20 M10 14.5 V19.5',
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.l },
  quiet: { minHeight: 44, paddingHorizontal: space.s },
})

/** The colour for a Game Review move label. */
export function useClassColor() {
  const p = usePalette()
  return (cls: MoveClass): string =>
    ({
      brilliant: p.brilliant,
      great: p.great,
      best: p.good,
      excellent: p.excellent,
      good: p.okay,
      book: p.book,
      forced: p.inkSoft,
      inaccuracy: p.inaccuracy,
      mistake: p.mistake,
      miss: p.miss,
      blunder: p.blunder,
    })[cls]
}

/** A round badge with the label's glyph. */
export function ClassBadge({ cls, size = 20 }: { cls: MoveClass; size?: number }) {
  const color = useClassColor()(cls)
  const p = usePalette()
  const glyph = CLASS_INFO[cls].glyph
  return (
    <View
      accessible
      accessibilityLabel={CLASS_INFO[cls].label}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text allowFontScaling={false} style={{ color: p.card, fontFamily: font.bold, fontSize: Math.round(size * (glyph.length > 1 ? 0.55 : 0.64)), lineHeight: Math.round(size * 0.82) }}>
        {glyph}
      </Text>
    </View>
  )
}

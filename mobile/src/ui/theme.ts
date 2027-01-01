import { useColorScheme } from 'react-native'

const light = {
  ground: '#EEF2F8',
  card: '#FFFFFF',
  ink: '#12203A',
  inkSoft: '#56657F',
  rule: '#D3DCE9',
  brand: '#2347C5',
  onBrand: '#FFFFFF',
  onBrandSoft: '#C9D5FA',
  brandText: '#2347C5',
  brandWash: '#DEE6FB',
  accent: '#FFC72C',
  onAccent: '#12203A',
  boardLight: '#E9EFF7',
  boardDark: '#7F9DC8',
  lastMove: 'rgba(255, 199, 44, 0.55)',
  selected: 'rgba(35, 71, 197, 0.45)',
  blunder: '#C9302C',
  mistake: '#C46A00',
  good: '#17804F',
  blunderWash: '#FBE3E1',
  goodWash: '#D9F0E4',
  mistakeWash: '#FDEBCF',
  brilliant: '#0B8A94',
  great: '#3563C9',
  excellent: '#4B9A55',
  okay: '#6E8A62',
  book: '#8A6B4F',
  inaccuracy: '#A67F00',
  miss: '#D9572B',
}

export type Palette = typeof light

const dark: Palette = {
  ground: '#0D1524',
  card: '#182338',
  ink: '#EAF0FA',
  inkSoft: '#9DACC6',
  rule: '#2B3A56',
  brand: '#2F55DA',
  onBrand: '#FFFFFF',
  onBrandSoft: '#CBD6FB',
  brandText: '#9DB4FF',
  brandWash: '#1E2F5C',
  accent: '#FFC72C',
  onAccent: '#12203A',
  boardLight: '#CBD7E8',
  boardDark: '#5E7DAC',
  lastMove: 'rgba(255, 199, 44, 0.6)',
  selected: 'rgba(35, 71, 197, 0.55)',
  blunder: '#FF7B73',
  mistake: '#FFB04D',
  good: '#58CC93',
  blunderWash: '#40211F',
  goodWash: '#143526',
  mistakeWash: '#3D2C12',
  brilliant: '#45C6D0',
  great: '#8AAEFF',
  excellent: '#8BD08F',
  okay: '#AEC6A2',
  book: '#CBA98A',
  inaccuracy: '#E8C444',
  miss: '#FF9370',
}

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light
}

export const font = {
  /** Titles and big numbers. */
  display: 'BarlowCondensed_700Bold',
  text: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  bold: 'Barlow_700Bold',
}

export const space = { xs: 4, s: 8, m: 12, l: 20, xl: 32 }
export const radius = 10
/** Board corners stay nearly square, like a real board. */
export const boardRadius = 4

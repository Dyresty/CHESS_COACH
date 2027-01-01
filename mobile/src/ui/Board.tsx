import { Chess, type Square } from 'chess.js'
import * as Haptics from 'expo-haptics'
import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Animated, Easing, Platform, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native'
import Svg, { Line, Polygon } from 'react-native-svg'
import type { MoveClass } from '../../../core/review'
import type { Color } from '../../../core/types'
import { ClassBadge } from './kit'
import { Piece } from './Piece'
import { boardRadius, font, usePalette } from './theme'

export interface BoardArrow {
  from: string
  to: string
  color: string
}

interface Props {
  fen: string
  orientation: Color
  onMove?: (uci: string) => void
  /** Plain square taps, for "point at the piece" exercises. Takes the place of moving. */
  onTapSquare?: (square: string) => void
  disabled?: boolean
  highlight?: string[]
  /** Coloured frames around squares. */
  rings?: { square: string; color: string }[]
  arrows?: BoardArrow[]
  badge?: { square: string; cls: MoveClass }
  /** Fixed size; otherwise the board fills the width it's given. */
  size?: number
  coordinates?: boolean
}

const FILES = 'abcdefgh'
const NATIVE = Platform.OS !== 'web'
const NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

interface Placed {
  id: number
  code: string
  square: string
}

let nextId = 1

function placed(fen: string): Omit<Placed, 'id'>[] {
  const out: Omit<Placed, 'id'>[] = []
  fen.split(' ')[0].split('/').forEach((row, r) => {
    let file = 0
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') file += Number(ch)
      else {
        out.push({ code: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase(), square: FILES[file] + (8 - r) })
        file++
      }
    }
  })
  return out
}

/** Carries piece identities from one position to the next, so a moved piece slides instead of jumping. */
function follow(prev: Placed[], fen: string): Placed[] {
  const pool = [...prev]
  const take = (test: (p: Placed) => boolean) => {
    const i = pool.findIndex(test)
    return i < 0 ? undefined : pool.splice(i, 1)[0].id
  }
  const next = placed(fen)
  const ids = next.map((n) => take((p) => p.code === n.code && p.square === n.square))
  return next.map((n, i) => ({ ...n, id: ids[i] ?? take((p) => p.code === n.code) ?? nextId++ }))
}

function position(square: string, orientation: Color, cell: number) {
  const file = FILES.indexOf(square[0])
  const rank = Number(square[1])
  return orientation === 'w' ? { x: file * cell, y: (8 - rank) * cell } : { x: (7 - file) * cell, y: (rank - 1) * cell }
}

const MovingPiece = memo(function MovingPiece({ code, square, x, y, size, lifted, dropped }: { code: string; square: string; x: number; y: number; size: number; lifted: boolean; dropped: RefObject<string | null> }) {
  const [at] = useState(() => new Animated.ValueXY({ x, y }))
  const was = useRef(size)
  useEffect(() => {
    // A piece you dragged is already there, and a resized board should not animate.
    if (dropped.current === square || was.current !== size) {
      at.setValue({ x, y })
      if (dropped.current === square) dropped.current = null
    } else Animated.timing(at, { toValue: { x, y }, duration: 170, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start()
    was.current = size
  }, [x, y, size, square, at, dropped])
  return (
    <Animated.View style={{ position: 'absolute', width: size, height: size, opacity: lifted ? 0.25 : 1, transform: at.getTranslateTransform() }}>
      <Piece code={code} size={size} />
    </Animated.View>
  )
})

/** Drag a piece, or tap it and then tap where it goes. */
export const Board = memo(function Board({ fen, orientation, onMove, onTapSquare, disabled, highlight = [], rings = [], arrows = [], badge, size, coordinates = true }: Props) {
  const p = usePalette()
  const [measured, setMeasured] = useState(0)
  const width = Math.floor((size ?? measured) / 8) * 8
  const cell = width / 8
  const chess = useMemo(() => new Chess(fen), [fen])

  const [track, setTrack] = useState(() => ({ fen, pieces: follow([], fen) }))
  const [selected, setSelected] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  if (track.fen !== fen) {
    setTrack({ fen, pieces: follow(track.pieces, fen) })
    setSelected(null)
    setDragging(null)
  }
  const [finger] = useState(() => new Animated.ValueXY())
  const touch = useRef({ x: 0, y: 0, pageX: 0, pageY: 0, square: '', wasSelected: false, moved: false })
  const dropped = useRef<string | null>(null)

  const targets = useMemo(() => (selected ? chess.moves({ square: selected as Square, verbose: true }).map((m) => m.to as string) : []), [chess, selected])
  const interactive = !disabled && !!(onMove || onTapSquare)

  const squareAt = (x: number, y: number) => {
    const col = Math.max(0, Math.min(7, Math.floor(x / cell)))
    const row = Math.max(0, Math.min(7, Math.floor(y / cell)))
    return orientation === 'w' ? FILES[col] + (8 - row) : FILES[7 - col] + (row + 1)
  }

  const canMove = (square: string) => chess.get(square as Square)?.color === chess.turn()

  function tryMove(from: string, to: string): boolean {
    const move = chess.moves({ square: from as Square, verbose: true }).find((m) => m.to === to)
    if (!move || !onMove) return false
    setSelected(null)
    void Haptics.selectionAsync()
    onMove(move.from + move.to + (move.promotion ? 'q' : ''))
    return true
  }

  /** A full tap on one square, also used by screen readers. */
  function tap(square: string) {
    if (!interactive) return
    if (onTapSquare) return onTapSquare(square)
    if (selected && targets.includes(square)) tryMove(selected, square)
    else setSelected(canMove(square) && square !== selected ? square : null)
  }

  function grant(e: GestureResponderEvent) {
    const { locationX, locationY, pageX, pageY } = e.nativeEvent
    const square = squareAt(locationX, locationY)
    touch.current = { x: locationX, y: locationY, pageX, pageY, square, wasSelected: selected === square, moved: false }
    if (!onTapSquare && canMove(square) && !(selected && targets.includes(square))) setSelected(square)
    // Keeps a surrounding scroll view from taking the drag.
    return true
  }

  function move(e: GestureResponderEvent) {
    const t = touch.current
    if (onTapSquare || !canMove(t.square)) return
    const dx = e.nativeEvent.pageX - t.pageX
    const dy = e.nativeEvent.pageY - t.pageY
    if (!t.moved && Math.hypot(dx, dy) < 6) return
    // The piece rides above the finger so you can see the square under it.
    finger.setValue({ x: t.x + dx - cell * 0.85, y: t.y + dy - cell * 1.35 })
    if (!t.moved) {
      t.moved = true
      setSelected(t.square)
      setDragging(t.square)
    }
  }

  function release(e: GestureResponderEvent) {
    const t = touch.current
    setDragging(null)
    if (t.moved) {
      const x = t.x + e.nativeEvent.pageX - t.pageX
      const y = t.y + e.nativeEvent.pageY - t.pageY
      const to = squareAt(x, y)
      const inside = x >= 0 && y >= 0 && x <= width && y <= width
      dropped.current = to
      if (!inside || !tryMove(t.square, to)) dropped.current = null
    } else if (onTapSquare || !canMove(t.square) || t.wasSelected || (selected && targets.includes(t.square))) tap(t.square)
  }

  const dragPiece = dragging ? track.pieces.find((x) => x.square === dragging) : undefined

  return (
    <View
      onLayout={size ? undefined : (e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.width)}
      style={{ width: size ?? '100%', height: width || undefined, aspectRatio: width ? undefined : 1, alignItems: 'center' }}
    >
      {width > 0 && (
        <View style={{ width, height: width }}>
          <View style={[StyleSheet.absoluteFill, { borderRadius: boardRadius, overflow: 'hidden' }]}>
            {Array.from({ length: 64 }, (_, i) => {
              const row = Math.floor(i / 8)
              const col = i % 8
              const square = orientation === 'w' ? FILES[col] + (8 - row) : FILES[7 - col] + (row + 1)
              const dark = (row + col) % 2 === 1
              const piece = chess.get(square as Square)
              const coord = { color: dark ? p.boardLight : p.boardDark, fontSize: cell * 0.22, fontFamily: font.bold, position: 'absolute' as const }
              const tint = square === selected ? p.selected : highlight.includes(square) ? p.lastMove : null
              return (
                <View
                  key={square}
                  testID={`sq-${square}`}
                  accessible
                  accessibilityRole={interactive ? 'button' : undefined}
                  accessibilityLabel={piece ? `${square}, ${piece.color === 'w' ? 'white' : 'black'} ${NAMES[piece.type]}` : square}
                  onAccessibilityTap={() => tap(square)}
                  style={{ position: 'absolute', left: col * cell, top: row * cell, width: cell, height: cell, backgroundColor: dark ? p.boardDark : p.boardLight }}
                >
                  {tint && <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />}
                  {coordinates && col === 0 && <Text style={[coord, { top: 1, left: 3 }]}>{square[1]}</Text>}
                  {coordinates && row === 7 && <Text style={[coord, { bottom: 0, right: 3 }]}>{square[0]}</Text>}
                </View>
              )
            })}
          </View>

          {rings.map((r) => {
            const { x, y } = position(r.square, orientation, cell)
            return <View key={`ring${r.square}`} pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: cell, height: cell, borderWidth: 4, borderColor: r.color, borderRadius: 4 }} />
          })}

          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {track.pieces.map((piece) => {
              const { x, y } = position(piece.square, orientation, cell)
              return <MovingPiece key={piece.id} code={piece.code} square={piece.square} x={x} y={y} size={cell} lifted={piece.square === dragging} dropped={dropped} />
            })}
            {targets.map((square) => {
              const { x, y } = position(square, orientation, cell)
              const taken = !!chess.get(square as Square)
              return (
                <View key={square} style={{ position: 'absolute', left: x, top: y, width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
                  <View
                    style={
                      taken
                        ? { width: cell, height: cell, borderRadius: cell / 2, borderWidth: cell * 0.09, borderColor: 'rgba(18,32,58,0.45)' }
                        : { width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: 'rgba(18,32,58,0.35)' }
                    }
                  />
                </View>
              )
            })}
          </View>

          {arrows.length > 0 && (
            <Svg width={width} height={width} style={StyleSheet.absoluteFill} pointerEvents="none">
              {arrows.map((a) => {
                const s = position(a.from, orientation, cell)
                const e = position(a.to, orientation, cell)
                const h = cell / 2
                const angle = Math.atan2(e.y - s.y, e.x - s.x)
                const head = cell * 0.42
                const tip = { x: e.x + h - Math.cos(angle) * cell * 0.1, y: e.y + h - Math.sin(angle) * cell * 0.1 }
                const base = { x: tip.x - Math.cos(angle) * head, y: tip.y - Math.sin(angle) * head }
                const side = (sign: number) => `${base.x + Math.cos(angle + (sign * Math.PI) / 2) * head * 0.6},${base.y + Math.sin(angle + (sign * Math.PI) / 2) * head * 0.6}`
                return [
                  <Line key={`${a.from}${a.to}l`} x1={s.x + h} y1={s.y + h} x2={base.x} y2={base.y} stroke={a.color} strokeWidth={cell * 0.17} strokeLinecap="round" opacity={0.85} />,
                  <Polygon key={`${a.from}${a.to}h`} points={`${tip.x},${tip.y} ${side(1)} ${side(-1)}`} fill={a.color} opacity={0.85} />,
                ]
              })}
            </Svg>
          )}

          {badge && (
            <View pointerEvents="none" style={{ position: 'absolute', left: Math.min(width - cell * 0.5, position(badge.square, orientation, cell).x + cell * 0.66), top: Math.max(0, position(badge.square, orientation, cell).y - cell * 0.16) }}>
              <ClassBadge cls={badge.cls} size={Math.round(cell * 0.5)} />
            </View>
          )}

          {interactive && (
            <View
              testID="board-touch"
              importantForAccessibility="no"
              style={StyleSheet.absoluteFill}
              onStartShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={grant}
              onResponderMove={move}
              onResponderRelease={release}
              onResponderTerminate={() => setDragging(null)}
            />
          )}

          {dragPiece && (
            <Animated.View pointerEvents="none" style={{ position: 'absolute', zIndex: 10, transform: finger.getTranslateTransform() }}>
              <Piece code={dragPiece.code} size={cell * 1.7} />
            </Animated.View>
          )}
        </View>
      )}
    </View>
  )
})

import type { Card } from 'ts-fsrs'
import type { GameReview } from './review'

export type Color = 'w' | 'b'

export type PatternTag =
  | 'hung-piece'
  | 'missed-threat'
  | 'missed-free-piece'
  | 'missed-mate'
  | 'allowed-mate'
  | 'other'

/** Engine score from the side to move's point of view. */
export interface Score {
  cp?: number
  mate?: number
}

export interface EvalResult {
  score: Score
  bestmove: string
  /** Principal variation in UCI notation, starting with bestmove. */
  pv: string[]
}

export interface EvalOptions {
  depth?: number
  movetime?: number
}

export type Evaluator = (fen: string, opts?: EvalOptions) => Promise<EvalResult>

export interface ImportedGame {
  id: string
  url: string
  pgn: string
  endTime: number
  timeClass: string
  userColor: Color
  opponent: string
  result: 'win' | 'loss' | 'draw'
  userRating?: number
}

/** A move from your own games, for the "Safe or not?" drill. */
export interface SafetyItem {
  fen: string
  uci: string
  san: string
  moveNumber: number
}

export interface GameSummary {
  id: string
  url: string
  pgn?: string
  /** Your winning chances after each ply, 0 to 100, for the game graph. */
  curve?: number[]
  /** A label for every move by both players, and each side's accuracy. */
  review?: GameReview
  /** A few of your good moves from this game, used as the "safe" answers. */
  safeMoves?: SafetyItem[]
  endTime: number
  opponent: string
  result: 'win' | 'loss' | 'draw'
  userColor: Color
  userRating?: number
  userMoves: number
  mistakes: number
  blunders: number
  tags: Partial<Record<PatternTag, number>>
}

export interface Mistake {
  id: string
  gameId: string
  gameUrl: string
  /** Position before the user's move; the user is to move. */
  fen: string
  userColor: Color
  moveNumber: number
  /** The opponent's previous move (UCI), shown as a hint. */
  lastMove?: string
  lastMoveSan?: string
  played: string
  playedUci: string
  best: string
  bestUci: string
  bestLine: string[]
  severity: 'mistake' | 'blunder'
  /** Drop in the user's winning chances, 0 to 1. */
  winDrop: number
  tag: PatternTag
  card: Card
  createdAt: number
}

export interface Settings {
  username: string
  timeClass: string
  /** Blunder guard in Second Chance, plus the before-you-move reminder. */
  safetyCheck: boolean
  newPerDay: number
  botLevel?: 'gentle' | 'easy' | 'medium' | 'hard'
  /** Set once the How it works guide has been shown. */
  seenGuide?: boolean | number
  /** Exercises per daily training. */
  dailySize?: number
  /** First-time explanations already shown, by name. */
  seenTips?: Record<string, boolean>
}

/** An unfinished game against the bot. */
export interface BotGame {
  startFen: string
  moves: string[]
  userColor: Color
  /** Shown above the board when the game started from one of your own positions. */
  from?: string
  startedAt: number
}

export interface State {
  settings: Settings
  games: Record<string, GameSummary>
  mistakes: Record<string, Mistake>
  /** yyyy-mm-dd -> number of new mistakes introduced that day */
  newIntroduced: Record<string, number>
  /** Your chess.com games as downloaded, newest first, analysed or not. */
  library?: Record<string, ImportedGame>
  /** yyyy-mm-dd -> positions trained that day */
  activity?: Record<string, number>
  /** Today's training: how many exercises are finished. */
  daily?: { day: string; done: number }
  /** How many puzzles you've worked through on each ladder. */
  ladder?: Partial<Record<PuzzleTheme, number>>
  botGame?: BotGame
  /** Playing on from a position in one of your games. Kept apart so it never replaces an unfinished full game. */
  practice?: BotGame
  lastSync?: number
}

export type PuzzleTheme = 'mate1' | 'mate2' | 'free'

export interface Puzzle {
  fen: string
  /** Your moves and the forced replies, in UCI, starting with yours. */
  line: string[]
}

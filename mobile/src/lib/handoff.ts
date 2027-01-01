import { router } from 'expo-router'
import type { Exercise } from '../../../core/plan'

export interface SessionSetup {
  title: string
  exercises: Exercise[]
  /** Counts towards today's training. */
  daily?: boolean
  /** Ends with a link to chess.com. */
  warmup?: boolean
}

// Exercises are passed between screens in memory; route params would have to serialise whole positions.
let current: SessionSetup | null = null

export function startSession(setup: SessionSetup) {
  if (!setup.exercises.length) return
  current = setup
  router.push('/session')
}

export const takeSession = () => current

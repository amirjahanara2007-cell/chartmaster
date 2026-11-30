export interface Candle {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export type Direction = 'UP' | 'FLAT' | 'DOWN';

export type GamePhase = 'register' | 'story' | 'ready' | 'playing' | 'paused' | 'gameover';

export interface ChartItem {
  id: string;
  assetName: string;
  period: string;
  history: Candle[];
  future: Candle[];
  pctChange: number;
  actualDirection: Direction;
}

export interface PlayerProfile {
  studentId: string;
  name: string;
  displayName: string;
  telegram: string;
  bestScore?: number;
}

export interface HistoryItem {
  score: number;
  correct?: number;
  wrong?: number;
  skipped?: number;
  accuracy: string;
  date: string;
}

export interface LeaderboardEntry {
  studentId: string;
  name: string;
  displayName: string;
  telegram?: string;
  bestScore: number;
  accuracy?: string;
}

export interface PredictionOutcome {
  userChoice: Direction;
  actualDirection: Direction;
  isCorrect: boolean;
  earnedPoints: number;
  speedBonus: number;
  multiplier: number;
  timeDelta: number;
  newScore: number;
  newStreak: number;
  newTimeLeft: number;
  pctChange: number;
  reactionSec: number;
  takeaway: string;
}

export interface RoundLog {
  chartNumber: number;
  outcome: 'correct' | 'wrong' | 'skipped';
  pctChange?: number;
  earnedPoints: number;
  reactionSec?: number;
}

export interface AnalystRank {
  label: string;
  tier: 'novice' | 'apprentice' | 'active' | 'analyst' | 'strategist' | 'master';
  accentClass: string;
}

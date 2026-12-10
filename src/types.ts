export type AppPage = 'home' | 'courses' | 'trainer' | 'games' | 'scores';

export type DesignTemplate = 'obsidian' | 'phosphor' | 'aurora';

export interface AppSettings {
  typingSound: boolean;
  errorSound: boolean;
  resultSound: boolean;
  volume: number; // 0 to 1
  cursorAnim: boolean;
  resultAnim: boolean;
  bgMotion: boolean;
  funnyErrorPopups: boolean;
  designTemplate: DesignTemplate;
}

export interface GameScores {
  castleWins: number;
  castleMatches: number;
  castleBestWpm: number;
  defenseBestScore: number;
  defenseBestWave: number;
  vector3dBestScore: number;
  vector3dBestWave: number;
}

export interface KeyStat {
  hits: number;
  misses: number;
  totalMs: number;
}

export type KeyAnalyticsMap = Record<string, KeyStat>;

export interface LessonProgress {
  completed: boolean;
  bestWpm: number;
  bestAccuracy: number;
  stars: number; // 0 to 3
  attempts: number;
}

export type CourseProgressMap = Record<string, LessonProgress>;

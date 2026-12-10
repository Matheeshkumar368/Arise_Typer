import type { AppSettings, CourseProgressMap, GameScores, KeyAnalyticsMap, LessonProgress } from '../types';

const SETTINGS_KEY = 'arisetyper_settings';
const COINS_KEY = 'arisetyper_coins';
const PARAGRAPH_KEY = 'arisetyper_paragraph';
const GAME_SCORES_KEY = 'arisetyper_game_scores';
const KEY_ANALYTICS_KEY = 'arisetyper_key_analytics';
const COURSE_PROGRESS_KEY = 'arisetyper_course_progress';
const BEST_PREFIX = 'arisetyper_best_';

export const DEFAULT_SETTINGS: AppSettings = {
  typingSound: true,
  errorSound: true,
  resultSound: true,
  volume: 0.7,
  cursorAnim: true,
  resultAnim: true,
  bgMotion: true,
  funnyErrorPopups: true,
  designTemplate: 'obsidian',
};

export const DEFAULT_GAME_SCORES: GameScores = {
  castleWins: 0,
  castleMatches: 0,
  castleBestWpm: 0,
  defenseBestScore: 0,
  defenseBestWave: 1,
  vector3dBestScore: 0,
  vector3dBestWave: 1,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadCoins(): number {
  const val = Number(localStorage.getItem(COINS_KEY));
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

export function saveCoins(coins: number): void {
  localStorage.setItem(COINS_KEY, String(Math.max(0, Math.floor(coins))));
}

export function getBestWpmKey(mode: string, submode: string | null): string {
  return `${BEST_PREFIX}${mode}_${submode || 'paragraph'}`;
}

export function getBestWpm(mode: string, submode: string | null): number {
  const val = Number(localStorage.getItem(getBestWpmKey(mode, submode)) || 0);
  return Number.isFinite(val) ? val : 0;
}

export function saveBestWpm(mode: string, submode: string | null, wpm: number): number {
  const prev = getBestWpm(mode, submode);
  if (wpm > prev) {
    localStorage.setItem(getBestWpmKey(mode, submode), String(wpm));
    return wpm;
  }
  return prev;
}

export function getAllBestWpms(): Array<{ key: string; label: string; wpm: number }> {
  const rows: Array<{ key: string; label: string; wpm: number }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(BEST_PREFIX)) {
      const wpm = Number(localStorage.getItem(key) || 0);
      if (wpm > 0) {
        const clean = key.slice(BEST_PREFIX.length).replace(/_/g, ' · ');
        rows.push({ key, label: clean, wpm });
      }
    }
  }
  return rows.sort((a, b) => b.wpm - a.wpm);
}

export function clearAllBestWpms(): void {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(BEST_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}

export function loadSavedParagraph(): string {
  return localStorage.getItem(PARAGRAPH_KEY) || '';
}

export function saveParagraph(text: string): void {
  localStorage.setItem(PARAGRAPH_KEY, text);
}

export function clearSavedParagraph(): void {
  localStorage.removeItem(PARAGRAPH_KEY);
}

export function loadGameScores(): GameScores {
  try {
    const raw = localStorage.getItem(GAME_SCORES_KEY);
    if (!raw) return { ...DEFAULT_GAME_SCORES };
    return { ...DEFAULT_GAME_SCORES, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_GAME_SCORES };
  }
}

export function saveGameScores(scores: GameScores): void {
  localStorage.setItem(GAME_SCORES_KEY, JSON.stringify(scores));
}

export function loadKeyAnalytics(): KeyAnalyticsMap {
  try {
    const raw = localStorage.getItem(KEY_ANALYTICS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as KeyAnalyticsMap;
  } catch {
    return {};
  }
}

export function recordKeyAttempt(expectedChar: string, correct: boolean, reactionMs: number): void {
  if (!expectedChar) return;
  const key = expectedChar === ' ' ? ' ' : expectedChar.toLowerCase();
  const map = loadKeyAnalytics();
  const prev = map[key] || { hits: 0, misses: 0, totalMs: 0 };
  const clampedMs = Math.max(30, Math.min(2500, Math.round(reactionMs)));
  map[key] = {
    hits: prev.hits + (correct ? 1 : 0),
    misses: prev.misses + (correct ? 0 : 1),
    totalMs: prev.totalMs + clampedMs,
  };
  localStorage.setItem(KEY_ANALYTICS_KEY, JSON.stringify(map));
}

export function clearKeyAnalytics(): void {
  localStorage.removeItem(KEY_ANALYTICS_KEY);
}

export function loadCourseProgress(): CourseProgressMap {
  try {
    const raw = localStorage.getItem(COURSE_PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as CourseProgressMap;
  } catch {
    return {};
  }
}

export function saveLessonResult(
  lessonId: string,
  wpm: number,
  accuracy: number,
  stars: number,
): CourseProgressMap {
  const map = loadCourseProgress();
  const prev: LessonProgress = map[lessonId] || {
    completed: false,
    bestWpm: 0,
    bestAccuracy: 0,
    stars: 0,
    attempts: 0,
  };
  map[lessonId] = {
    completed: prev.completed || stars >= 1,
    bestWpm: Math.max(prev.bestWpm, wpm),
    bestAccuracy: Math.max(prev.bestAccuracy, accuracy),
    stars: Math.max(prev.stars, stars),
    attempts: prev.attempts + 1,
  };
  localStorage.setItem(COURSE_PROGRESS_KEY, JSON.stringify(map));
  return map;
}

export function clearCourseProgress(): void {
  localStorage.removeItem(COURSE_PROGRESS_KEY);
}

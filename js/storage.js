const SETTINGS_KEY = 'arisetyper_settings';
const COINS_KEY = 'arisetyper_coins';
const PARAGRAPH_KEY = 'arisetyper_paragraph';
const GAME_SCORES_KEY = 'arisetyper_game_scores';
const KEY_ANALYTICS_KEY = 'arisetyper_key_analytics';
const COURSE_PROGRESS_KEY = 'arisetyper_course_progress';
const BEST_PREFIX = 'arisetyper_best_';

export const DEFAULT_SETTINGS = {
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

export const DEFAULT_GAME_SCORES = {
  castleWins: 0,
  castleMatches: 0,
  castleBestWpm: 0,
  defenseBestScore: 0,
  defenseBestWave: 1,
  vector3dBestScore: 0,
  vector3dBestWave: 1,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadCoins() {
  const val = Number(localStorage.getItem(COINS_KEY));
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

export function saveCoins(coins) {
  localStorage.setItem(COINS_KEY, String(Math.max(0, Math.floor(coins))));
}

export function getBestWpmKey(mode, submode) {
  return `${BEST_PREFIX}${mode}_${submode || 'paragraph'}`;
}

export function getBestWpm(mode, submode) {
  const val = Number(localStorage.getItem(getBestWpmKey(mode, submode)) || 0);
  return Number.isFinite(val) ? val : 0;
}

export function saveBestWpm(mode, submode, wpm) {
  const prev = getBestWpm(mode, submode);
  if (wpm > prev) {
    localStorage.setItem(getBestWpmKey(mode, submode), String(wpm));
    return wpm;
  }
  return prev;
}

export function getAllBestWpms() {
  const rows = [];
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

export function clearAllBestWpms() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(BEST_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}

export function loadSavedParagraph() {
  return localStorage.getItem(PARAGRAPH_KEY) || '';
}

export function saveParagraph(text) {
  localStorage.setItem(PARAGRAPH_KEY, text);
}

export function clearSavedParagraph() {
  localStorage.removeItem(PARAGRAPH_KEY);
}

export function loadGameScores() {
  try {
    const raw = localStorage.getItem(GAME_SCORES_KEY);
    if (!raw) return { ...DEFAULT_GAME_SCORES };
    return { ...DEFAULT_GAME_SCORES, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_GAME_SCORES };
  }
}

export function saveGameScores(scores) {
  localStorage.setItem(GAME_SCORES_KEY, JSON.stringify(scores));
}

export function loadKeyAnalytics() {
  try {
    const raw = localStorage.getItem(KEY_ANALYTICS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function recordKeyAttempt(expectedChar, correct, reactionMs) {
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

export function clearKeyAnalytics() {
  localStorage.removeItem(KEY_ANALYTICS_KEY);
}

export function loadCourseProgress() {
  try {
    const raw = localStorage.getItem(COURSE_PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveLessonResult(lessonId, wpm, accuracy, stars) {
  const map = loadCourseProgress();
  const prev = map[lessonId] || {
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

export function clearCourseProgress() {
  localStorage.removeItem(COURSE_PROGRESS_KEY);
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

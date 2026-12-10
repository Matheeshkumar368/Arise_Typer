import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Play, Shuffle, X } from 'lucide-react';
import type { AppSettings } from '../types';
import {
  clearSavedParagraph,
  getBestWpm,
  loadSavedParagraph,
  recordKeyAttempt,
  saveBestWpm,
  saveParagraph,
} from '../utils/storage';
import {
  playCountdownSound,
  playDefeatSound,
  playErrorSound,
  playResultSound,
  playStartSound,
  playTypingSound,
  playVictorySound,
} from '../utils/sound';
import { emitFunnyError, resetErrorStreak } from '../utils/funnyErrors';

type TrainerMode = 'letters' | 'numbers' | 'symbols' | 'paragraph' | 'timed' | 'ai';

interface SubOption {
  label: string;
  gen: (len: number) => string;
}

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = LOWER.toUpperCase();
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()_+{}[]:;<>,.?/-=';

function sequential(set: string, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += set[i % set.length];
  return out;
}

function randomFrom(set: string, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += set[Math.floor(Math.random() * set.length)];
  return out;
}

function randomCaseMix(set: string, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const ch = set[Math.floor(Math.random() * set.length)];
    out += Math.random() < 0.5 ? ch.toUpperCase() : ch;
  }
  return out;
}

function chunkGroups(raw: string, groupSize = 5): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    out += raw[i];
    if ((i + 1) % groupSize === 0 && i !== raw.length - 1) out += ' ';
  }
  return out;
}

function sanitizeParagraph(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

const BASE_LENGTH: Record<string, number> = {
  letters: LOWER.length,
  numbers: DIGITS.length,
  symbols: SYMBOLS.length,
  ai: 35,
};

const MODE_CONFIG: Record<
  TrainerMode,
  {
    label: string;
    subbar: boolean;
    loader: boolean;
    defaultSub: string | null;
    options: Record<string, SubOption>;
  }
> = {
  letters: {
    label: 'Letters',
    subbar: true,
    loader: false,
    defaultSub: 'lower',
    options: {
      lower: { label: 'a-z', gen: (len) => sequential(LOWER, len) },
      upper: { label: 'A-Z', gen: (len) => sequential(UPPER, len) },
      reverse: { label: 'z-a', gen: (len) => sequential([...LOWER].reverse().join(''), len) },
      random: { label: 'random', gen: (len) => randomFrom(LOWER, len) },
      mixed: { label: 'MiXeD', gen: (len) => randomCaseMix(LOWER, len) },
    },
  },
  numbers: {
    label: 'Numbers',
    subbar: true,
    loader: false,
    defaultSub: 'sequential',
    options: {
      sequential: { label: '0-9', gen: (len) => sequential(DIGITS, len) },
      reverse: { label: '9-0', gen: (len) => sequential([...DIGITS].reverse().join(''), len) },
      random: { label: 'random', gen: (len) => randomFrom(DIGITS, len) },
    },
  },
  symbols: {
    label: 'Symbols',
    subbar: true,
    loader: false,
    defaultSub: 'random',
    options: {
      sequential: { label: 'in order', gen: (len) => sequential(SYMBOLS, len) },
      reverse: { label: 'reversed', gen: (len) => sequential([...SYMBOLS].reverse().join(''), len) },
      random: { label: 'random', gen: (len) => randomFrom(SYMBOLS, len) },
    },
  },
  paragraph: {
    label: 'Paragraph',
    subbar: false,
    loader: true,
    defaultSub: null,
    options: {},
  },
  timed: {
    label: 'Timed Challenge',
    subbar: true,
    loader: false,
    defaultSub: 'easy',
    options: {
      easy: { label: 'Easy', gen: (len) => randomFrom(LOWER, len) },
      medium: { label: 'Medium', gen: (len) => randomFrom(LOWER + DIGITS, len) },
      hard: { label: 'Hard', gen: (len) => randomFrom(LOWER + DIGITS + SYMBOLS, len) },
    },
  },
  ai: {
    label: 'Arise AI Typer',
    subbar: true,
    loader: false,
    defaultSub: 'easy',
    options: {
      easy: { label: 'Easy', gen: () => '' },
      medium: { label: 'Medium', gen: () => '' },
      hard: { label: 'Hard', gen: () => '' },
    },
  },
};

const TIMED_POOL_LENGTH = 4000;
const TIMED_DURATIONS: Record<string, number[]> = {
  easy: [30, 60, 90],
  medium: [30, 60, 120],
  hard: [30, 60, 180],
};

const AI_DIFFICULTY: Record<
  string,
  { minWpm: number; maxWpm: number; mistakeRate: number; pauseChance: number; pauseMs: [number, number] }
> = {
  easy: { minWpm: 25, maxWpm: 40, mistakeRate: 0.05, pauseChance: 0.05, pauseMs: [250, 900] },
  medium: { minWpm: 40, maxWpm: 70, mistakeRate: 0.01, pauseChance: 0.01, pauseMs: [100, 300] },
  hard: { minWpm: 80, maxWpm: 120, mistakeRate: 0, pauseChance: 0, pauseMs: [0, 0] },
};

const AI_WORD_POOL = [
  'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog', 'time', 'people',
  'world', 'life', 'hand', 'part', 'child', 'eye', 'woman', 'place', 'work', 'week',
  'case', 'point', 'government', 'company', 'number', 'group', 'problem', 'fact',
  'system', 'program', 'question', 'during', 'water', 'room', 'school', 'story',
  'since', 'might', 'family', 'student', 'country', 'study', 'book', 'idea',
  'moment', 'area', 'money', 'month', 'lot', 'right', 'job', 'word', 'business',
  'issue', 'side', 'kind', 'head', 'house', 'service', 'friend', 'power', 'hour',
  'game', 'line', 'end', 'member', 'law', 'car', 'city', 'community', 'name',
  'team', 'minute', 'play', 'run', 'light', 'sound', 'music', 'color', 'garden',
  'river', 'mountain', 'ocean',
];

const AI_ROASTS = [
  'You need more practice.',
  'I was already at the finish.',
  'Your fingers need warming up.',
  'Nice effort. Try another round.',
  'Keep practicing and you will beat me.',
];

const PLAYER_WIN_MESSAGES = [
  'Excellent typing!',
  'You defeated Arise AI!',
  'Outstanding speed!',
  'Clean victory at the keyboard.',
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

interface CharSlot {
  ch: string;
  el: HTMLSpanElement;
  status: 'pending' | 'correct' | 'incorrect';
  attempted: boolean;
  missed: boolean;
}

interface ResultsSummary {
  icon: string;
  title: string;
  sub: string;
  stars: number;
  wpm: number;
  rpm: number;
  accuracy: number;
  timeStr: string;
  score: number;
  errors: number;
  bestWpm: number;
  totalChars: number;
  correctChars: number;
  incorrectChars: number;
  missedChars: number;
  aiCompare?: {
    playerWpm: number;
    playerAcc: number;
    playerErr: number;
    aiWpm: number;
    aiAcc: number;
    aiErr: number;
    message: string;
    coinsText: string;
  };
}

interface TypingTrainerProps {
  coins: number;
  settings: AppSettings;
  weakKeysDrill?: string[] | null;
  onClearWeakKeysDrill?: () => void;
  onAddCoins: (amount: number) => void;
  onSpendCoin: () => boolean;
}

export default function TypingTrainer({
  coins,
  settings,
  weakKeysDrill,
  onClearWeakKeysDrill,
  onAddCoins,
  onSpendCoin,
}: TypingTrainerProps) {
  const [mode, setMode] = useState<TrainerMode>('letters');
  const [submode, setSubmode] = useState<string | null>('lower');
  const [practiceMult, setPracticeMult] = useState(1);
  const [customLength, setCustomLength] = useState(100);
  const [timedDuration, setTimedDuration] = useState(60);

  const [paragraphText, setParagraphText] = useState(() => loadSavedParagraph());
  const [loaderHint, setLoaderHint] = useState('Last saved paragraph loads automatically.');

  const [hud, setHud] = useState({
    time: '00:00',
    wpm: 0,
    acc: 100,
    rpm: 0,
    score: 0,
    highWpm: 0,
    errors: 0,
    typed: 0,
    remaining: 0,
  });

  const [bestWpm, setBestWpm] = useState<number>(() => getBestWpm('letters', 'lower'));
  const [isFocused, setIsFocused] = useState(true);

  const [aiActive, setAiActive] = useState(false);
  const [aiLiveWpm, setAiLiveWpm] = useState(0);
  const [results, setResults] = useState<ResultsSummary | null>(null);

  // Imperative refs for O(1) zero-lag keystroke performance
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const aiTrackRef = useRef<HTMLDivElement | null>(null);

  const engineRef = useRef({
    chars: [] as CharSlot[],
    lineOf: [] as number[],
    lineHeight: 42,
    currentIndex: null as number | null,
    pointer: 0,
    startTime: null as number | null,
    finished: false,
    correctKeystrokes: 0,
    incorrectKeystrokes: 0,
    backspaces: 0,
    missedCount: 0,
    score: 0,
    highWpm: 0,
    timerHandle: null as number | null,
    lastCountdownSec: null as number | null,
    lastKeyAt: null as number | null,
  });

  const aiRef = useRef({
    active: false,
    finished: false,
    difficulty: 'easy',
    targetWpm: 35,
    chars: [] as Array<{ ch: string; el: HTMLSpanElement }>,
    pointer: 0,
    correct: 0,
    incorrect: 0,
    startTime: null as number | null,
    stepHandle: null as number | null,
    hudHandle: null as number | null,
  });

  const modeRef = useRef({ mode, submode, timedDuration, practiceMult, customLength });
  modeRef.current = { mode, submode, timedDuration, practiceMult, customLength };

  const stopTimer = useCallback(() => {
    if (engineRef.current.timerHandle !== null) {
      clearInterval(engineRef.current.timerHandle);
      engineRef.current.timerHandle = null;
    }
  }, []);

  const stopAiEngine = useCallback(() => {
    if (aiRef.current.stepHandle !== null) {
      clearTimeout(aiRef.current.stepHandle);
      aiRef.current.stepHandle = null;
    }
    if (aiRef.current.hudHandle !== null) {
      clearInterval(aiRef.current.hudHandle);
      aiRef.current.hudHandle = null;
    }
    aiRef.current.active = false;
    setAiActive(false);
  }, []);

  const computeLines = useCallback(() => {
    const track = trackRef.current;
    const eng = engineRef.current;
    eng.lineOf = new Array(eng.chars.length);
    if (!track || eng.chars.length === 0) return;

    const lineHeight = parseFloat(getComputedStyle(track).lineHeight) || 42;
    eng.lineHeight = lineHeight;
    for (let i = 0; i < eng.chars.length; i++) {
      eng.lineOf[i] = Math.round(eng.chars[i].el.offsetTop / lineHeight);
    }
  }, []);

  const updateCaret = useCallback((index: number) => {
    const eng = engineRef.current;
    const cursor = cursorRef.current;
    const track = trackRef.current;
    if (!cursor || !track) return;

    let x = 0;
    let y = 0;
    if (index < eng.chars.length) {
      const span = eng.chars[index].el;
      x = span.offsetLeft;
      y = span.offsetTop;
    } else if (eng.chars.length > 0) {
      const last = eng.chars[eng.chars.length - 1].el;
      x = last.offsetLeft + last.offsetWidth;
      y = last.offsetTop;
    }
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    if (eng.currentIndex !== null && eng.chars[eng.currentIndex]) {
      eng.chars[eng.currentIndex].el.classList.remove('text-cyan-300');
    }
    if (index < eng.chars.length) {
      eng.chars[index].el.classList.add('text-cyan-300');
      eng.currentIndex = index;
    } else {
      eng.currentIndex = null;
    }

    const line =
      eng.lineOf.length === 0
        ? 0
        : index < eng.lineOf.length
          ? eng.lineOf[index]
          : eng.lineOf[eng.lineOf.length - 1];
    const offset = Math.max(0, line) * (eng.lineHeight || 42);
    track.style.transform = `translate3d(0, -${offset}px, 0)`;
  }, []);

  const computeMetrics = useCallback(() => {
    const eng = engineRef.current;
    const ms = eng.startTime === null ? 0 : Date.now() - eng.startTime;
    const minutes = Math.max(ms / 60000, 1 / 600);
    const wpm = Math.round(eng.correctKeystrokes / 5 / minutes);
    const totalActions = eng.correctKeystrokes + eng.incorrectKeystrokes + eng.backspaces;
    const rpm = Math.round(totalActions / 5 / minutes);
    const judged = eng.correctKeystrokes + eng.incorrectKeystrokes;
    const accuracy = judged === 0 ? 100 : Math.round((eng.correctKeystrokes / judged) * 100);
    return { ms, wpm, rpm, accuracy };
  }, []);

  const syncHud = useCallback(() => {
    const eng = engineRef.current;
    const { mode: curMode, timedDuration: curDur } = modeRef.current;
    const { ms, wpm, rpm, accuracy } = computeMetrics();
    if (wpm > eng.highWpm) eng.highWpm = wpm;

    let timeText = formatTime(ms);
    if (curMode === 'timed') {
      const rem = Math.max(0, curDur * 1000 - ms);
      timeText = eng.startTime === null ? formatTime(curDur * 1000) : formatTime(rem);
    }

    setHud({
      time: timeText,
      wpm,
      acc: accuracy,
      rpm,
      score: eng.score,
      highWpm: eng.highWpm,
      errors: eng.incorrectKeystrokes,
      typed: Math.min(eng.pointer, eng.chars.length),
      remaining: Math.max(0, eng.chars.length - eng.pointer),
    });
  }, [computeMetrics]);

  const renderText = useCallback(
    (text: string) => {
      const track = trackRef.current;
      if (!track) return;

      track.querySelectorAll('.word, .char-space').forEach((n) => n.remove());

      const frag = document.createDocumentFragment();
      const slots: CharSlot[] = [];
      const words = text.length ? text.split(' ') : [];

      words.forEach((word, wIndex) => {
        if (word.length > 0) {
          const wordSpan = document.createElement('span');
          wordSpan.className = 'word inline-block whitespace-nowrap';
          for (let i = 0; i < word.length; i++) {
            const ch = word[i];
            const charSpan = document.createElement('span');
            charSpan.className = 'char text-slate-500 rounded px-[0.5px] transition-colors';
            charSpan.textContent = ch;
            wordSpan.appendChild(charSpan);
            slots.push({ ch, el: charSpan, status: 'pending', attempted: false, missed: false });
          }
          frag.appendChild(wordSpan);
        }

        if (wIndex < words.length - 1) {
          const spaceSpan = document.createElement('span');
          spaceSpan.className = 'char-space text-slate-500 whitespace-pre';
          spaceSpan.textContent = ' ';
          frag.appendChild(spaceSpan);
          slots.push({ ch: ' ', el: spaceSpan, status: 'pending', attempted: false, missed: false });
        }
      });

      track.appendChild(frag);

      const eng = engineRef.current;
      eng.chars = slots;
      eng.pointer = 0;
      eng.startTime = null;
      eng.finished = false;
      eng.correctKeystrokes = 0;
      eng.incorrectKeystrokes = 0;
      eng.backspaces = 0;
      eng.missedCount = 0;
      eng.score = 0;
      eng.highWpm = 0;
      eng.currentIndex = null;
      eng.lastCountdownSec = null;

      stopTimer();
      setResults(null);
      computeLines();
      updateCaret(0);
      syncHud();
      setBestWpm(getBestWpm(modeRef.current.mode, modeRef.current.submode));
    },
    [computeLines, stopTimer, syncHud, updateCaret],
  );

  const renderAiText = useCallback((text: string) => {
    const track = aiTrackRef.current;
    if (!track) return;
    track.innerHTML = '';
    const slots: Array<{ ch: string; el: HTMLSpanElement }> = [];
    const words = text.length ? text.split(' ') : [];
    const frag = document.createDocumentFragment();

    words.forEach((word, wIndex) => {
      if (word.length > 0) {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'word inline-block whitespace-nowrap';
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const charSpan = document.createElement('span');
          charSpan.className = 'text-slate-500';
          charSpan.textContent = ch;
          wordSpan.appendChild(charSpan);
          slots.push({ ch, el: charSpan });
        }
        frag.appendChild(wordSpan);
      }
      if (wIndex < words.length - 1) {
        const spaceSpan = document.createElement('span');
        spaceSpan.className = 'whitespace-pre text-slate-500';
        spaceSpan.textContent = ' ';
        frag.appendChild(spaceSpan);
        slots.push({ ch: ' ', el: spaceSpan });
      }
    });

    track.appendChild(frag);
    aiRef.current.chars = slots;
  }, []);

  const finishSet = useCallback(() => {
    const eng = engineRef.current;
    if (eng.finished) return;
    eng.finished = true;
    stopTimer();

    const { ms, wpm, rpm, accuracy } = computeMetrics();
    const stars = accuracy >= 98 ? 3 : accuracy >= 90 ? 2 : accuracy >= 75 ? 1 : 0;
    const praise =
      stars === 3
        ? 'Excellent Typing!'
        : stars === 2
          ? 'Great Typing!'
          : stars === 1
            ? 'Nice Effort!'
            : 'Keep Practicing!';

    const { mode: curMode, submode: curSub } = modeRef.current;
    const prevBest = getBestWpm(curMode, curSub);
    const updatedBest = saveBestWpm(curMode, curSub, wpm);
    setBestWpm(updatedBest);

    let coinsEarned = 1;
    if (accuracy > 95) coinsEarned += 2;
    if (prevBest > 0 && wpm > prevBest) coinsEarned += 3;
    onAddCoins(coinsEarned);

    setResults({
      icon: '🏆',
      title: 'Session Complete',
      sub: `${praise} ${wpm} WPM at ${accuracy}% accuracy. +${coinsEarned} coin${coinsEarned === 1 ? '' : 's'} earned!`,
      stars,
      wpm,
      rpm,
      accuracy,
      timeStr: formatTime(ms),
      score: eng.score,
      errors: eng.incorrectKeystrokes,
      bestWpm: updatedBest,
      totalChars: eng.chars.length,
      correctChars: eng.correctKeystrokes,
      incorrectChars: eng.incorrectKeystrokes,
      missedChars: eng.missedCount,
    });
    syncHud();
    playResultSound();
  }, [computeMetrics, onAddCoins, stopTimer, syncHud]);

  const finishAiRace = useCallback(
    (winnerSide: 'player' | 'ai') => {
      const ai = aiRef.current;
      const eng = engineRef.current;
      if (ai.finished) return;
      ai.finished = true;
      stopAiEngine();

      eng.finished = true;
      stopTimer();

      const playerMetrics = computeMetrics();
      const aiMinutes = Math.max((Date.now() - (ai.startTime || Date.now())) / 60000, 1 / 600);
      const aiWpm = Math.round(ai.correct / 5 / aiMinutes);
      const aiJudged = ai.correct + ai.incorrect;
      const aiAcc = aiJudged === 0 ? 100 : Math.round((ai.correct / aiJudged) * 100);

      const playerWon = winnerSide === 'player';
      const coinsEarned = playerWon ? 2 : 0;
      if (coinsEarned > 0) onAddCoins(coinsEarned);

      const { mode: curMode, submode: curSub } = modeRef.current;
      const updatedBest = playerWon ? saveBestWpm(curMode, curSub, playerMetrics.wpm) : getBestWpm(curMode, curSub);
      setBestWpm(updatedBest);

      const stars =
        playerMetrics.accuracy >= 98
          ? 3
          : playerMetrics.accuracy >= 90
            ? 2
            : playerMetrics.accuracy >= 75
              ? 1
              : 0;

      setResults({
        icon: playerWon ? '🏆' : '🤖',
        title: playerWon ? 'You Beat Arise AI!' : 'Arise AI Wins',
        sub: `${playerMetrics.wpm} WPM at ${playerMetrics.accuracy}% accuracy.`,
        stars,
        wpm: playerMetrics.wpm,
        rpm: playerMetrics.rpm,
        accuracy: playerMetrics.accuracy,
        timeStr: formatTime(playerMetrics.ms),
        score: eng.score,
        errors: eng.incorrectKeystrokes,
        bestWpm: updatedBest || playerMetrics.wpm,
        totalChars: eng.chars.length,
        correctChars: eng.correctKeystrokes,
        incorrectChars: eng.incorrectKeystrokes,
        missedChars: eng.missedCount,
        aiCompare: {
          playerWpm: playerMetrics.wpm,
          playerAcc: playerMetrics.accuracy,
          playerErr: eng.incorrectKeystrokes,
          aiWpm,
          aiAcc,
          aiErr: ai.incorrect,
          message: playerWon ? pickRandom(PLAYER_WIN_MESSAGES) : pickRandom(AI_ROASTS),
          coinsText: coinsEarned > 0 ? `+${coinsEarned} coins earned!` : 'No coins earned this time.',
        },
      });

      syncHud();
      if (playerWon) playVictorySound();
      else playDefeatSound();
    },
    [computeMetrics, onAddCoins, stopAiEngine, stopTimer, syncHud],
  );

  const startTimer = useCallback(() => {
    const eng = engineRef.current;
    eng.startTime = Date.now();
    eng.timerHandle = window.setInterval(() => {
      const { mode: curMode, timedDuration: curDur } = modeRef.current;
      if (curMode === 'timed' && eng.startTime !== null && !eng.finished) {
        const remainingMs = curDur * 1000 - (Date.now() - eng.startTime);
        const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
        if (remainingSec <= 5 && remainingSec !== eng.lastCountdownSec) {
          eng.lastCountdownSec = remainingSec;
          if (remainingSec > 0) playCountdownSound();
        }
        if (remainingMs <= 0) {
          syncHud();
          finishSet();
          return;
        }
      }
      syncHud();
    }, 100);
  }, [finishSet, syncHud]);

  const getGenLength = useCallback(
    (m: TrainerMode, sub: string | null, mult: number, custLen: number) => {
      if (m === 'timed') return TIMED_POOL_LENGTH;
      if (sub === 'random') return custLen;
      return (BASE_LENGTH[m] || 26) * mult;
    },
    [],
  );

  const loadDrill = useCallback(
    (m: TrainerMode, sub: string | null, mult: number, custLen: number) => {
      stopAiEngine();
      if (m === 'ai') {
        aiRef.current.finished = false;
        renderAiText('');
        renderText('Choose a difficulty above, then press Start to race Arise AI.');
        return;
      }
      if (m === 'paragraph') {
        const cleaned = sanitizeParagraph(paragraphText);
        renderText(
          cleaned.length
            ? cleaned
            : 'Paste your paragraph above and press Load paragraph to begin.',
        );
        return;
      }
      const cfg = MODE_CONFIG[m];
      const opt = sub ? cfg.options[sub] : undefined;
      if (!opt) return;
      const raw = opt.gen(getGenLength(m, sub, mult, custLen));
      renderText(chunkGroups(raw));
    },
    [getGenLength, paragraphText, renderAiText, renderText, stopAiEngine],
  );

  // Initial load (or weak-keys targeted drill)
  useEffect(() => {
    if (weakKeysDrill && weakKeysDrill.length > 0) {
      const pool = weakKeysDrill.join('');
      const raw = randomFrom(pool, 90);
      setMode('letters');
      setSubmode('random');
      modeRef.current = {
        mode: 'letters',
        submode: 'random',
        timedDuration,
        practiceMult,
        customLength: 90,
      };
      renderText(chunkGroups(raw));
      onClearWeakKeysDrill?.();
    } else {
      loadDrill('letters', 'lower', 1, 100);
    }
    return () => {
      stopTimer();
      stopAiEngine();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recompute lines on resize
  useEffect(() => {
    let handle = 0;
    const onResize = () => {
      clearTimeout(handle);
      handle = window.setTimeout(() => {
        computeLines();
        updateCaret(engineRef.current.pointer);
      }, 100);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(handle);
      window.removeEventListener('resize', onResize);
    };
  }, [computeLines, updateCaret]);

  const handleCharacter = useCallback(
    (typedChar: string) => {
      const eng = engineRef.current;
      if (eng.finished || eng.pointer >= eng.chars.length) return;
      if (modeRef.current.mode === 'ai' && !aiRef.current.active) return;

      if (eng.startTime === null) startTimer();

      const slot = eng.chars[eng.pointer];
      const isCorrect = typedChar === slot.ch;
      const now = performance.now();
      const deltaMs = eng.lastKeyAt !== null ? now - eng.lastKeyAt : 260;
      eng.lastKeyAt = now;
      recordKeyAttempt(slot.ch, isCorrect, deltaMs);

      slot.el.classList.remove('text-emerald-400', 'text-red-400', 'bg-red-500/20', 'text-slate-500');

      if (!slot.attempted) {
        slot.attempted = true;
        if (!isCorrect) {
          slot.missed = true;
          eng.missedCount++;
        }
      }

      if (isCorrect) {
        slot.status = 'correct';
        slot.el.classList.add('text-emerald-400');
        eng.correctKeystrokes++;
        eng.score += 10;
        resetErrorStreak();
        playTypingSound();
      } else {
        slot.status = 'incorrect';
        slot.el.classList.add('text-red-400', 'bg-red-500/20');
        eng.incorrectKeystrokes++;
        eng.score = Math.max(0, eng.score - 5);
        playErrorSound();
        emitFunnyError(slot.ch, typedChar);
      }

      eng.pointer++;
      updateCaret(eng.pointer);

      const complete =
        eng.chars.length > 0 &&
        eng.pointer >= eng.chars.length &&
        eng.chars.every((c) => c.status === 'correct');

      if (complete) {
        if (modeRef.current.mode === 'ai' && aiRef.current.active) {
          finishAiRace('player');
        } else {
          finishSet();
        }
        return;
      }

      syncHud();
    },
    [finishAiRace, finishSet, startTimer, syncHud, updateCaret],
  );

  const handleBackspace = useCallback(() => {
    const eng = engineRef.current;
    if (eng.finished || eng.pointer === 0 || eng.startTime === null) return;
    if (modeRef.current.mode === 'ai' && !aiRef.current.active) return;

    eng.pointer--;
    const slot = eng.chars[eng.pointer];
    slot.status = 'pending';
    slot.el.classList.remove('text-emerald-400', 'text-red-400', 'bg-red-500/20');
    slot.el.classList.add('text-slate-500');

    eng.backspaces++;
    eng.score = Math.max(0, eng.score - 3);
    updateCaret(eng.pointer);
    syncHud();
  }, [syncHud, updateCaret]);

  // Global keyboard handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(targetEl.tagName) &&
        targetEl !== mobileInputRef.current
      ) {
        return;
      }
      if (targetEl === mobileInputRef.current && e.key.length === 1) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        loadDrill(modeRef.current.mode, modeRef.current.submode, modeRef.current.practiceMult, modeRef.current.customLength);
        return;
      }

      if (engineRef.current.finished) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        handleCharacter(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleCharacter, loadDrill]);

  const startAiChallenge = () => {
    const ai = aiRef.current;
    if (ai.active) return;
    if (!onSpendCoin()) return;

    const diff = submode || 'easy';
    const cfg = AI_DIFFICULTY[diff] || AI_DIFFICULTY.easy;
    ai.difficulty = diff;
    ai.targetWpm = cfg.minWpm + Math.random() * (cfg.maxWpm - cfg.minWpm);
    ai.correct = 0;
    ai.incorrect = 0;
    ai.pointer = 0;
    ai.finished = false;
    ai.active = true;
    setAiActive(true);
    setAiLiveWpm(0);

    const wordCount = Math.max(8, Math.round(getGenLength('ai', diff, practiceMult, customLength) / 5));
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) words.push(pickRandom(AI_WORD_POOL));
    const text = words.join(' ');

    renderText(text);
    renderAiText(text);

    ai.startTime = Date.now();
    if (ai.chars.length) ai.chars[0].el.classList.add('text-cyan-400', 'underline');

    playStartSound();

    ai.hudHandle = window.setInterval(() => {
      if (!ai.startTime) return;
      const mins = Math.max((Date.now() - ai.startTime) / 60000, 1 / 600);
      setAiLiveWpm(Math.round(ai.correct / 5 / mins));
    }, 200);

    const step = () => {
      if (!ai.active) return;
      if (ai.pointer >= ai.chars.length) {
        finishAiRace('ai');
        return;
      }

      let delay = 60000 / (ai.targetWpm * 5);
      delay *= 0.8 + Math.random() * 0.4;
      if (Math.random() < cfg.pauseChance) {
        delay += cfg.pauseMs[0] + Math.random() * (cfg.pauseMs[1] - cfg.pauseMs[0]);
      }

      ai.stepHandle = window.setTimeout(() => {
        if (!ai.active) return;
        const slot = ai.chars[ai.pointer];
        if (Math.random() < cfg.mistakeRate) ai.incorrect++;
        else ai.correct++;

        slot.el.classList.remove('text-cyan-400', 'underline', 'text-slate-500');
        slot.el.classList.add('text-slate-300');

        ai.pointer++;
        if (ai.pointer < ai.chars.length) {
          const nextEl = ai.chars[ai.pointer].el;
          nextEl.classList.add('text-cyan-400', 'underline');
          nextEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        step();
      }, delay);
    };

    step();
    viewportRef.current?.focus();
  };

  const handleModeSwitch = (nextMode: TrainerMode) => {
    const cfg = MODE_CONFIG[nextMode];
    const nextSub = cfg.defaultSub;
    let nextDur = timedDuration;
    if (nextMode === 'timed' && nextSub) {
      const durations = TIMED_DURATIONS[nextSub] || TIMED_DURATIONS.easy;
      if (!durations.includes(nextDur)) nextDur = durations[0];
      setTimedDuration(nextDur);
    }
    setMode(nextMode);
    setSubmode(nextSub);
    modeRef.current = {
      mode: nextMode,
      submode: nextSub,
      timedDuration: nextDur,
      practiceMult,
      customLength,
    };
    loadDrill(nextMode, nextSub, practiceMult, customLength);
  };

  const handleSubmodeSwitch = (nextSub: string) => {
    setSubmode(nextSub);
    let nextDur = timedDuration;
    if (mode === 'timed') {
      const durations = TIMED_DURATIONS[nextSub] || TIMED_DURATIONS.easy;
      if (!durations.includes(nextDur)) {
        nextDur = durations[0];
        setTimedDuration(nextDur);
      }
    }
    modeRef.current = {
      mode,
      submode: nextSub,
      timedDuration: nextDur,
      practiceMult,
      customLength,
    };
    if (mode !== 'ai') {
      loadDrill(mode, nextSub, practiceMult, customLength);
    }
  };

  const handleLoadParagraph = () => {
    const cleaned = sanitizeParagraph(paragraphText);
    if (!cleaned) {
      setLoaderHint('Paste some text first — an article, notes, or practice prose.');
      return;
    }
    saveParagraph(paragraphText);
    setLoaderHint(`Loaded ${cleaned.length} characters.`);
    renderText(cleaned);
    viewportRef.current?.focus();
  };

  const handleClearParagraph = () => {
    clearSavedParagraph();
    setParagraphText('');
    setLoaderHint('Saved paragraph cleared.');
    renderText('Paste your paragraph above and press Load paragraph to begin.');
  };

  // WPM intensity accent color for active border
  const tierBorder =
    hud.wpm >= 90
      ? 'border-rose-500/60'
      : hud.wpm >= 60
        ? 'border-orange-500/50'
        : hud.wpm >= 30
          ? 'border-amber-400/50'
          : 'border-cyan-500/35';

  const cfg = MODE_CONFIG[mode];

  return (
    <div className={`mx-auto max-w-6xl px-4 py-8 sm:px-6 ${!settings.cursorAnim ? 'no-cursor-anim' : ''}`}>
      {/* Mode Bar & Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#111722] p-1">
          {(Object.keys(MODE_CONFIG) as TrainerMode[]).map((mKey) => (
            <button
              key={mKey}
              type="button"
              onClick={() => handleModeSwitch(mKey)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                mode === mKey
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {MODE_CONFIG[mKey].label}
            </button>
          ))}
        </div>

        <div className="font-mono-tabular text-xs text-slate-400">
          <span>Coins: <strong className="text-amber-400">{coins}</strong></span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Best WPM: <strong className="text-cyan-400">{bestWpm || '—'}</strong></span>
        </div>
      </div>

      {/* Sub-options & Length Controls */}
      {cfg.subbar && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(cfg.options).map(([key, opt]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSubmodeSwitch(key)}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  submode === key
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                    : 'border-white/10 bg-[#111722] text-slate-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {mode === 'timed' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Timer</span>
              {(TIMED_DURATIONS[submode || 'easy'] || TIMED_DURATIONS.easy).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setTimedDuration(sec);
                    modeRef.current.timedDuration = sec;
                    loadDrill(mode, submode, practiceMult, customLength);
                  }}
                  className={`rounded-lg border px-3 py-1.5 font-mono-tabular text-xs font-semibold transition-colors ${
                    timedDuration === sec
                      ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-[#111722] text-slate-400 hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          ) : submode === 'random' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Length</span>
              {[25, 50, 100, 200, 500].map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => {
                    setCustomLength(len);
                    modeRef.current.customLength = len;
                    loadDrill(mode, submode, practiceMult, len);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs font-semibold transition-colors ${
                    customLength === len
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                      : 'border-white/10 bg-[#111722] text-slate-400 hover:text-white'
                  }`}
                >
                  {len}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Laps</span>
              {[1, 2, 3, 4, 5].map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => {
                    setPracticeMult(mult);
                    modeRef.current.practiceMult = mult;
                    loadDrill(mode, submode, mult, customLength);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs font-semibold transition-colors ${
                    practiceMult === mult
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                      : 'border-white/10 bg-[#111722] text-slate-400 hover:text-white'
                  }`}
                >
                  {mult}×
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Custom Paragraph Loader */}
      {cfg.loader && (
        <div className="mt-5 rounded-xl border border-white/10 bg-[#111722] p-4">
          <textarea
            value={paragraphText}
            onChange={(e) => setParagraphText(e.target.value)}
            placeholder="Paste an article, study notes, or any paragraph you want to practice..."
            className="min-h-[110px] w-full rounded-lg border border-white/10 bg-[#090d14] p-3 font-mono-tabular text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLoadParagraph}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Load Paragraph
            </button>
            <button
              type="button"
              onClick={handleClearParagraph}
              className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              Clear Saved
            </button>
            <span className="text-xs text-slate-400">{loaderHint}</span>
          </div>
        </div>
      )}

      {/* Live HUD Metrics */}
      <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-10">
        {[
          { label: 'Time', val: hud.time },
          { label: 'WPM', val: hud.wpm, accent: true },
          { label: 'Accuracy', val: `${hud.acc}%` },
          { label: 'RPM', val: hud.rpm },
          { label: 'Score', val: hud.score, accent: true },
          { label: 'Peak WPM', val: hud.highWpm },
          { label: 'Errors', val: hud.errors },
          { label: 'Typed', val: hud.typed },
          { label: 'Left', val: hud.remaining },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-white/10 bg-[#111722] px-3 py-2.5"
          >
            <div
              className={`font-mono-tabular text-lg font-bold ${
                item.accent ? 'text-cyan-400' : 'text-white'
              }`}
            >
              {item.val}
            </div>
            <div className="text-[11px] text-slate-400">{item.label}</div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => loadDrill(mode, submode, practiceMult, customLength)}
          title="Restart (Tab)"
          className="col-span-3 sm:col-span-1 flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restart</span>
        </button>
      </div>

      {/* Typing Stage */}
      <div className={`mt-6 grid gap-6 ${mode === 'ai' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {/* Player Typing Panel */}
        <div className={`relative rounded-2xl border bg-[#0f141e] p-6 sm:p-8 transition-colors ${tierBorder}`}>
          {mode === 'ai' && (
            <div className="mb-3 text-xs font-semibold text-cyan-400">Player</div>
          )}

          {/* Hidden mobile input for soft keyboards */}
          <input
            ref={mobileInputRef}
            type="text"
            value=""
            aria-label="Mobile typing input"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              const val = e.target.value;
              if (val.length > 0) {
                for (const ch of val) handleCharacter(ch);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace') {
                e.preventDefault();
                handleBackspace();
              }
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className="sr-only"
          />

          <div
            ref={viewportRef}
            tabIndex={0}
            role="textbox"
            aria-readonly="true"
            aria-label="Typing text area"
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onClick={() => {
              viewportRef.current?.focus();
              if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
                mobileInputRef.current?.focus();
              }
            }}
            className="relative h-[168px] cursor-text overflow-hidden outline-none"
          >
            <div
              ref={trackRef}
              className="relative font-mono-tabular text-xl leading-[2.6rem] tracking-wide sm:text-2xl sm:leading-[2.65rem] transition-transform duration-200 ease-out"
            >
              <div ref={cursorRef} className="typing-caret" />
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-400">
            {isFocused
              ? 'Type directly on your keyboard · Press Tab to generate a new set'
              : 'Click inside the text box above to resume typing'}
          </p>
        </div>

        {/* Arise AI Race Panel */}
        {mode === 'ai' && (
          <div className="rounded-2xl border border-cyan-500/30 bg-[#0f141e] p-6 sm:p-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={coins < 1 || aiActive}
                  onClick={startAiChallenge}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{aiActive ? 'Race in Progress' : 'Start Race (1 Coin)'}</span>
                </button>
                {coins < 1 && !aiActive && (
                  <span className="text-xs text-red-400">Complete any drill to earn 1 coin</span>
                )}
              </div>
              <div className="font-mono-tabular text-xs text-slate-300">
                AI Speed: <strong className="text-cyan-400">{aiLiveWpm} WPM</strong>
              </div>
            </div>

            <div className="relative h-[168px] overflow-hidden">
              <div
                ref={aiTrackRef}
                className="font-mono-tabular text-xl leading-[2.6rem] tracking-wide sm:text-2xl sm:leading-[2.65rem]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Results Modal */}
      {results && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResults(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#111722] p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-4xl">{results.icon}</div>
              <h2 className="mt-2 font-display text-2xl font-bold text-white">{results.title}</h2>
              <div className="mt-2 flex justify-center gap-2 text-2xl">
                {[1, 2, 3].map((i) => (
                  <span key={i} className={i <= results.stars ? 'text-amber-400' : 'text-slate-700'}>
                    ★
                  </span>
                ))}
              </div>
              <p className="mt-2 text-sm text-slate-300">{results.sub}</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: 'WPM', val: results.wpm },
                { label: 'Accuracy', val: `${results.accuracy}%` },
                { label: 'Time', val: results.timeStr },
                { label: 'RPM', val: results.rpm },
                { label: 'Score', val: results.score },
                { label: 'Best WPM', val: results.bestWpm },
                { label: 'Total Chars', val: results.totalChars },
                { label: 'Correct', val: results.correctChars },
                { label: 'Missed', val: results.missedChars },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-white/10 bg-[#090d14] p-3">
                  <div className="font-mono-tabular text-xl font-bold text-white">{stat.val}</div>
                  <div className="text-xs text-slate-400">{stat.label}</div>
                </div>
              ))}
            </div>

            {results.aiCompare && (
              <div className="mt-5 rounded-xl border border-cyan-500/30 bg-[#090d14] p-4">
                <div className="grid grid-cols-3 items-center text-center">
                  <div>
                    <div className="text-xs text-slate-400">You</div>
                    <div className="mt-1 font-mono-tabular text-base font-bold text-white">
                      {results.aiCompare.playerWpm} WPM
                    </div>
                    <div className="text-xs text-slate-400">{results.aiCompare.playerAcc}% Acc</div>
                  </div>
                  <div className="font-display text-sm font-bold text-amber-400">VS</div>
                  <div>
                    <div className="text-xs text-cyan-400">Arise AI</div>
                    <div className="mt-1 font-mono-tabular text-base font-bold text-white">
                      {results.aiCompare.aiWpm} WPM
                    </div>
                    <div className="text-xs text-slate-400">{results.aiCompare.aiAcc}% Acc</div>
                  </div>
                </div>
                <p className="mt-3 text-center text-sm font-semibold text-amber-400">
                  {results.aiCompare.message}
                </p>
                <p className="mt-1 text-center text-xs text-slate-400">
                  {results.aiCompare.coinsText}
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setResults(null);
                  loadDrill(mode, submode, practiceMult, customLength);
                  viewportRef.current?.focus();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-4 w-4" />
                <span>Practice Again</span>
              </button>
              <button
                type="button"
                onClick={() => setResults(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:text-white"
              >
                <Shuffle className="h-4 w-4" />
                <span>Change Mode</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setResults(null);
                  viewportRef.current?.focus();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

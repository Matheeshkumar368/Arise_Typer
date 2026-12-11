import { emitFunnyError, resetErrorStreak } from './funnyErrors.js';
import {
  playCountdownSound,
  playDefeatSound,
  playErrorSound,
  playResultSound,
  playStartSound,
  playTypingSound,
  playVictorySound,
} from './sound.js';
import {
  clearSavedParagraph,
  escapeHtml,
  getBestWpm,
  loadSavedParagraph,
  recordKeyAttempt,
  saveBestWpm,
  saveParagraph,
} from './storage.js';

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = LOWER.toUpperCase();
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()_+{}[]:;<>,.?/-=';

function sequential(set, length) {
  let out = '';
  for (let i = 0; i < length; i++) out += set[i % set.length];
  return out;
}

function randomFrom(set, length) {
  let out = '';
  for (let i = 0; i < length; i++) out += set[Math.floor(Math.random() * set.length)];
  return out;
}

function randomCaseMix(set, length) {
  let out = '';
  for (let i = 0; i < length; i++) {
    const ch = set[Math.floor(Math.random() * set.length)];
    out += Math.random() < 0.5 ? ch.toUpperCase() : ch;
  }
  return out;
}

function chunkGroups(raw, groupSize = 5) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    out += raw[i];
    if ((i + 1) % groupSize === 0 && i !== raw.length - 1) out += ' ';
  }
  return out;
}

function sanitizeParagraph(text) {
  return text.replace(/\s+/g, ' ').trim();
}

const BASE_LENGTH = {
  letters: LOWER.length,
  numbers: DIGITS.length,
  symbols: SYMBOLS.length,
  ai: 35,
};

const MODE_CONFIG = {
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
const TIMED_DURATIONS = {
  easy: [30, 60, 90],
  medium: [30, 60, 120],
  hard: [30, 60, 180],
};

const AI_DIFFICULTY = {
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

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function initTrainer(app) {
  const root = document.getElementById('view-trainer');

  let mode = 'letters';
  let submode = 'lower';
  let practiceMult = 1;
  let customLength = 100;
  let timedDuration = 60;
  let paragraphText = loadSavedParagraph();
  let loaderHint = 'Last saved paragraph loads automatically.';
  let bestWpm = getBestWpm('letters', 'lower');
  let isFocused = true;
  let results = null;

  const engine = {
    chars: [],
    lineOf: [],
    lineHeight: 42,
    currentIndex: null,
    pointer: 0,
    startTime: null,
    finished: false,
    correctKeystrokes: 0,
    incorrectKeystrokes: 0,
    backspaces: 0,
    missedCount: 0,
    score: 0,
    highWpm: 0,
    timerHandle: null,
    lastCountdownSec: null,
    lastKeyAt: null,
  };

  const ai = {
    active: false,
    finished: false,
    difficulty: 'easy',
    targetWpm: 35,
    chars: [],
    pointer: 0,
    correct: 0,
    incorrect: 0,
    startTime: null,
    stepHandle: null,
    hudHandle: null,
  };

  let viewportEl = null;
  let mobileInputEl = null;
  let trackEl = null;
  let cursorEl = null;
  let aiTrackEl = null;

  function stopTimer() {
    if (engine.timerHandle !== null) {
      clearInterval(engine.timerHandle);
      engine.timerHandle = null;
    }
  }

  function stopAiEngine() {
    if (ai.stepHandle !== null) {
      clearTimeout(ai.stepHandle);
      ai.stepHandle = null;
    }
    if (ai.hudHandle !== null) {
      clearInterval(ai.hudHandle);
      ai.hudHandle = null;
    }
    ai.active = false;
    const btn = document.getElementById('trainer-ai-start-btn');
    if (btn) {
      btn.disabled = app.getCoins() < 1;
      btn.textContent = '▶ Start Race (1 Coin)';
    }
  }

  function computeLines() {
    engine.lineOf = new Array(engine.chars.length);
    if (!trackEl || engine.chars.length === 0) return;
    const lineHeight = parseFloat(getComputedStyle(trackEl).lineHeight) || 42;
    engine.lineHeight = lineHeight;
    for (let i = 0; i < engine.chars.length; i++) {
      engine.lineOf[i] = Math.round(engine.chars[i].el.offsetTop / lineHeight);
    }
  }

  function updateCaret(index) {
    if (!cursorEl || !trackEl) return;
    let x = 0;
    let y = 0;
    if (index < engine.chars.length) {
      const span = engine.chars[index].el;
      x = span.offsetLeft;
      y = span.offsetTop;
    } else if (engine.chars.length > 0) {
      const last = engine.chars[engine.chars.length - 1].el;
      x = last.offsetLeft + last.offsetWidth;
      y = last.offsetTop;
    }
    cursorEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    if (engine.currentIndex !== null && engine.chars[engine.currentIndex]) {
      engine.chars[engine.currentIndex].el.classList.remove('text-accent');
    }
    if (index < engine.chars.length) {
      engine.chars[index].el.classList.add('text-accent');
      engine.currentIndex = index;
    } else {
      engine.currentIndex = null;
    }

    const line =
      engine.lineOf.length === 0
        ? 0
        : index < engine.lineOf.length
          ? engine.lineOf[index]
          : engine.lineOf[engine.lineOf.length - 1];
    const offset = Math.max(0, line) * (engine.lineHeight || 42);
    trackEl.style.transform = `translate3d(0, -${offset}px, 0)`;
  }

  function computeMetrics() {
    const ms = engine.startTime === null ? 0 : Date.now() - engine.startTime;
    const minutes = Math.max(ms / 60000, 1 / 600);
    const wpm = Math.round(engine.correctKeystrokes / 5 / minutes);
    const totalActions = engine.correctKeystrokes + engine.incorrectKeystrokes + engine.backspaces;
    const rpm = Math.round(totalActions / 5 / minutes);
    const judged = engine.correctKeystrokes + engine.incorrectKeystrokes;
    const accuracy = judged === 0 ? 100 : Math.round((engine.correctKeystrokes / judged) * 100);
    return { ms, wpm, rpm, accuracy };
  }

  function syncHud() {
    const { ms, wpm, rpm, accuracy } = computeMetrics();
    if (wpm > engine.highWpm) engine.highWpm = wpm;

    let timeText = formatTime(ms);
    if (mode === 'timed') {
      const rem = Math.max(0, timedDuration * 1000 - ms);
      timeText = engine.startTime === null ? formatTime(timedDuration * 1000) : formatTime(rem);
    }

    const setHudVal = (key, val) => {
      const el = root.querySelector(`[data-hud="${key}"]`);
      if (el) el.textContent = String(val);
    };
    setHudVal('time', timeText);
    setHudVal('wpm', wpm);
    setHudVal('acc', `${accuracy}%`);
    setHudVal('rpm', rpm);
    setHudVal('score', engine.score);
    setHudVal('highWpm', engine.highWpm);
    setHudVal('errors', engine.incorrectKeystrokes);
    setHudVal('typed', Math.min(engine.pointer, engine.chars.length));
    setHudVal('remaining', Math.max(0, engine.chars.length - engine.pointer));

    const box = document.getElementById('trainer-player-card');
    if (box) {
      box.classList.remove('tier-amber', 'tier-orange', 'tier-rose');
      if (wpm >= 90) box.classList.add('tier-rose');
      else if (wpm >= 60) box.classList.add('tier-orange');
      else if (wpm >= 30) box.classList.add('tier-amber');
    }
  }

  function renderText(text) {
    if (!trackEl) return;
    trackEl.querySelectorAll('.word, .char-space').forEach((n) => n.remove());

    const frag = document.createDocumentFragment();
    const slots = [];
    const words = text.length ? text.split(' ') : [];

    words.forEach((word, wIndex) => {
      if (word.length > 0) {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'word';
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const charSpan = document.createElement('span');
          charSpan.className = 'char ch-pending';
          charSpan.textContent = ch;
          wordSpan.appendChild(charSpan);
          slots.push({ ch, el: charSpan, status: 'pending', attempted: false, missed: false });
        }
        frag.appendChild(wordSpan);
      }

      if (wIndex < words.length - 1) {
        const spaceSpan = document.createElement('span');
        spaceSpan.className = 'char-space ch-pending';
        spaceSpan.textContent = ' ';
        frag.appendChild(spaceSpan);
        slots.push({ ch: ' ', el: spaceSpan, status: 'pending', attempted: false, missed: false });
      }
    });

    trackEl.appendChild(frag);

    engine.chars = slots;
    engine.pointer = 0;
    engine.startTime = null;
    engine.finished = false;
    engine.correctKeystrokes = 0;
    engine.incorrectKeystrokes = 0;
    engine.backspaces = 0;
    engine.missedCount = 0;
    engine.score = 0;
    engine.highWpm = 0;
    engine.currentIndex = null;
    engine.lastCountdownSec = null;

    stopTimer();
    results = null;
    renderResultsModal();
    computeLines();
    updateCaret(0);
    syncHud();
    bestWpm = getBestWpm(mode, submode);
    const bestEl = document.getElementById('trainer-best-wpm');
    if (bestEl) bestEl.textContent = bestWpm ? String(bestWpm) : '—';
  }

  function renderAiText(text) {
    if (!aiTrackEl) return;
    aiTrackEl.innerHTML = '';
    const slots = [];
    const words = text.length ? text.split(' ') : [];
    const frag = document.createDocumentFragment();

    words.forEach((word, wIndex) => {
      if (word.length > 0) {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'word';
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const charSpan = document.createElement('span');
          charSpan.className = 'ch-pending';
          charSpan.textContent = ch;
          wordSpan.appendChild(charSpan);
          slots.push({ ch, el: charSpan });
        }
        frag.appendChild(wordSpan);
      }
      if (wIndex < words.length - 1) {
        const spaceSpan = document.createElement('span');
        spaceSpan.className = 'char-space ch-pending';
        spaceSpan.textContent = ' ';
        frag.appendChild(spaceSpan);
        slots.push({ ch: ' ', el: spaceSpan });
      }
    });

    aiTrackEl.appendChild(frag);
    ai.chars = slots;
  }

  function renderResultsModal() {
    const modal = document.getElementById('trainer-results-modal');
    if (!modal) return;
    if (!results) {
      modal.classList.add('is-hidden');
      modal.innerHTML = '';
      return;
    }

    const starsHtml = [1, 2, 3]
      .map((i) => `<span class="${i <= results.stars ? 'star-on' : 'star-off'}">★</span>`)
      .join('');

    const stats = [
      { label: 'WPM', val: results.wpm },
      { label: 'Accuracy', val: `${results.accuracy}%` },
      { label: 'Time', val: results.timeStr },
      { label: 'RPM', val: results.rpm },
      { label: 'Score', val: results.score },
      { label: 'Best WPM', val: results.bestWpm },
      { label: 'Total Chars', val: results.totalChars },
      { label: 'Correct', val: results.correctChars },
      { label: 'Missed', val: results.missedChars },
    ]
      .map(
        (st) => `
        <div class="inset-card">
          <div class="font-mono-tabular" style="font-size:1.25rem;font-weight:700;color:#fff;">${st.val}</div>
          <div style="font-size:0.75rem;color:var(--tpl-text-muted);">${st.label}</div>
        </div>
      `,
      )
      .join('');

    const aiCompareHtml = results.aiCompare
      ? `
        <div class="inset-card" style="margin-top:1.25rem;border-color:rgba(6,182,212,0.35);">
          <div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center;">
            <div>
              <div style="font-size:0.75rem;color:var(--tpl-text-muted);">You</div>
              <div class="font-mono-tabular" style="font-weight:700;color:#fff;margin-top:0.2rem;">${results.aiCompare.playerWpm} WPM</div>
              <div style="font-size:0.75rem;color:var(--tpl-text-muted);">${results.aiCompare.playerAcc}% Acc</div>
            </div>
            <div class="font-display text-amber" style="font-size:0.875rem;font-weight:700;">VS</div>
            <div>
              <div class="text-accent" style="font-size:0.75rem;">Arise AI</div>
              <div class="font-mono-tabular" style="font-weight:700;color:#fff;margin-top:0.2rem;">${results.aiCompare.aiWpm} WPM</div>
              <div style="font-size:0.75rem;color:var(--tpl-text-muted);">${results.aiCompare.aiAcc}% Acc</div>
            </div>
          </div>
          <p class="text-amber" style="margin-top:0.75rem;text-align:center;font-size:0.875rem;font-weight:600;">
            ${escapeHtml(results.aiCompare.message)}
          </p>
          <p style="margin-top:0.25rem;text-align:center;font-size:0.75rem;color:var(--tpl-text-muted);">
            ${escapeHtml(results.aiCompare.coinsText)}
          </p>
        </div>
      `
      : '';

    modal.classList.remove('is-hidden');
    modal.innerHTML = `
      <div class="modal-card modal-md">
        <div style="text-align:center;">
          <div style="font-size:2.5rem;">${results.icon}</div>
          <h2 style="margin-top:0.5rem;font-size:1.5rem;font-weight:700;color:#fff;">${escapeHtml(results.title)}</h2>
          <div class="stars-row" style="justify-content:center;font-size:1.5rem;margin-top:0.5rem;">${starsHtml}</div>
          <p class="modal-body-text">${escapeHtml(results.sub)}</p>
        </div>
        <div style="margin-top:1.25rem;display:grid;grid-template-columns:repeat(3,1fr);gap:0.75rem;">${stats}</div>
        ${aiCompareHtml}
        <div class="modal-actions is-centered">
          <button type="button" id="tr-again-btn" class="btn-primary">▶ Practice Again</button>
          <button type="button" id="tr-mode-btn" class="btn-secondary btn-sm">Change Mode</button>
          <button type="button" id="tr-close-btn" class="btn-secondary btn-sm">Close</button>
        </div>
      </div>
    `;

    document.getElementById('tr-again-btn')?.addEventListener('click', () => {
      results = null;
      renderResultsModal();
      loadDrill();
      viewportEl?.focus();
    });
    document.getElementById('tr-mode-btn')?.addEventListener('click', () => {
      results = null;
      renderResultsModal();
    });
    document.getElementById('tr-close-btn')?.addEventListener('click', () => {
      results = null;
      renderResultsModal();
      viewportEl?.focus();
    });
  }

  function finishSet() {
    if (engine.finished) return;
    engine.finished = true;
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

    const prevBest = getBestWpm(mode, submode);
    const updatedBest = saveBestWpm(mode, submode, wpm);
    bestWpm = updatedBest;

    let coinsEarned = 1;
    if (accuracy > 95) coinsEarned += 2;
    if (prevBest > 0 && wpm > prevBest) coinsEarned += 3;
    app.addCoins(coinsEarned);

    results = {
      icon: '🏆',
      title: 'Session Complete',
      sub: `${praise} ${wpm} WPM at ${accuracy}% accuracy. +${coinsEarned} coin${coinsEarned === 1 ? '' : 's'} earned!`,
      stars,
      wpm,
      rpm,
      accuracy,
      timeStr: formatTime(ms),
      score: engine.score,
      errors: engine.incorrectKeystrokes,
      bestWpm: updatedBest,
      totalChars: engine.chars.length,
      correctChars: engine.correctKeystrokes,
      incorrectChars: engine.incorrectKeystrokes,
      missedChars: engine.missedCount,
    };
    syncHud();
    renderResultsModal();
    playResultSound();
  }

  function finishAiRace(winnerSide) {
    if (ai.finished) return;
    ai.finished = true;
    stopAiEngine();

    engine.finished = true;
    stopTimer();

    const playerMetrics = computeMetrics();
    const aiMinutes = Math.max((Date.now() - (ai.startTime || Date.now())) / 60000, 1 / 600);
    const aiWpm = Math.round(ai.correct / 5 / aiMinutes);
    const aiJudged = ai.correct + ai.incorrect;
    const aiAcc = aiJudged === 0 ? 100 : Math.round((ai.correct / aiJudged) * 100);

    const playerWon = winnerSide === 'player';
    const coinsEarned = playerWon ? 2 : 0;
    if (coinsEarned > 0) app.addCoins(coinsEarned);

    const updatedBest = playerWon
      ? saveBestWpm(mode, submode, playerMetrics.wpm)
      : getBestWpm(mode, submode);
    bestWpm = updatedBest;

    const stars =
      playerMetrics.accuracy >= 98
        ? 3
        : playerMetrics.accuracy >= 90
          ? 2
          : playerMetrics.accuracy >= 75
            ? 1
            : 0;

    results = {
      icon: playerWon ? '🏆' : '🤖',
      title: playerWon ? 'You Beat Arise AI!' : 'Arise AI Wins',
      sub: `${playerMetrics.wpm} WPM at ${playerMetrics.accuracy}% accuracy.`,
      stars,
      wpm: playerMetrics.wpm,
      rpm: playerMetrics.rpm,
      accuracy: playerMetrics.accuracy,
      timeStr: formatTime(playerMetrics.ms),
      score: engine.score,
      errors: engine.incorrectKeystrokes,
      bestWpm: updatedBest || playerMetrics.wpm,
      totalChars: engine.chars.length,
      correctChars: engine.correctKeystrokes,
      incorrectChars: engine.incorrectKeystrokes,
      missedChars: engine.missedCount,
      aiCompare: {
        playerWpm: playerMetrics.wpm,
        playerAcc: playerMetrics.accuracy,
        aiWpm,
        aiAcc,
        message: playerWon ? pickRandom(PLAYER_WIN_MESSAGES) : pickRandom(AI_ROASTS),
        coinsText: coinsEarned > 0 ? `+${coinsEarned} coins earned!` : 'No coins earned this time.',
      },
    };

    syncHud();
    renderResultsModal();
    if (playerWon) playVictorySound();
    else playDefeatSound();
  }

  function startTimer() {
    engine.startTime = Date.now();
    engine.timerHandle = window.setInterval(() => {
      if (mode === 'timed' && engine.startTime !== null && !engine.finished) {
        const remainingMs = timedDuration * 1000 - (Date.now() - engine.startTime);
        const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
        if (remainingSec <= 5 && remainingSec !== engine.lastCountdownSec) {
          engine.lastCountdownSec = remainingSec;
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
  }

  function getGenLength(m, sub) {
    if (m === 'timed') return TIMED_POOL_LENGTH;
    if (sub === 'random') return customLength;
    return (BASE_LENGTH[m] || 26) * practiceMult;
  }

  function loadDrill() {
    stopAiEngine();
    if (mode === 'ai') {
      ai.finished = false;
      renderAiText('');
      renderText('Choose a difficulty above, then press Start to race Arise AI.');
      return;
    }
    if (mode === 'paragraph') {
      const cleaned = sanitizeParagraph(paragraphText);
      renderText(
        cleaned.length ? cleaned : 'Paste your paragraph above and press Load paragraph to begin.',
      );
      return;
    }
    const cfg = MODE_CONFIG[mode];
    const opt = submode ? cfg.options[submode] : undefined;
    if (!opt) return;
    const raw = opt.gen(getGenLength(mode, submode));
    renderText(chunkGroups(raw));
  }

  function handleCharacter(typedChar) {
    if (engine.finished || engine.pointer >= engine.chars.length) return;
    if (mode === 'ai' && !ai.active) return;

    if (engine.startTime === null) startTimer();

    const slot = engine.chars[engine.pointer];
    const isCorrect = typedChar === slot.ch;
    const now = performance.now();
    const deltaMs = engine.lastKeyAt !== null ? now - engine.lastKeyAt : 260;
    engine.lastKeyAt = now;
    recordKeyAttempt(slot.ch, isCorrect, deltaMs);

    slot.el.classList.remove('ch-correct', 'ch-incorrect', 'ch-pending');

    if (!slot.attempted) {
      slot.attempted = true;
      if (!isCorrect) {
        slot.missed = true;
        engine.missedCount++;
      }
    }

    if (isCorrect) {
      slot.status = 'correct';
      slot.el.classList.add('ch-correct');
      engine.correctKeystrokes++;
      engine.score += 10;
      resetErrorStreak();
      playTypingSound();
    } else {
      slot.status = 'incorrect';
      slot.el.classList.add('ch-incorrect');
      engine.incorrectKeystrokes++;
      engine.score = Math.max(0, engine.score - 5);
      playErrorSound();
      emitFunnyError(slot.ch, typedChar);
    }

    engine.pointer++;
    updateCaret(engine.pointer);

    const complete =
      engine.chars.length > 0 &&
      engine.pointer >= engine.chars.length &&
      engine.chars.every((c) => c.status === 'correct');

    if (complete) {
      if (mode === 'ai' && ai.active) finishAiRace('player');
      else finishSet();
      return;
    }

    syncHud();
  }

  function handleBackspace() {
    if (engine.finished || engine.pointer === 0 || engine.startTime === null) return;
    if (mode === 'ai' && !ai.active) return;

    engine.pointer--;
    const slot = engine.chars[engine.pointer];
    slot.status = 'pending';
    slot.el.classList.remove('ch-correct', 'ch-incorrect');
    slot.el.classList.add('ch-pending');

    engine.backspaces++;
    engine.score = Math.max(0, engine.score - 3);
    updateCaret(engine.pointer);
    syncHud();
  }

  function startAiChallenge() {
    if (ai.active) return;
    if (!app.spendCoin()) return;

    const diff = submode || 'easy';
    const cfg = AI_DIFFICULTY[diff] || AI_DIFFICULTY.easy;
    ai.difficulty = diff;
    ai.targetWpm = cfg.minWpm + Math.random() * (cfg.maxWpm - cfg.minWpm);
    ai.correct = 0;
    ai.incorrect = 0;
    ai.pointer = 0;
    ai.finished = false;
    ai.active = true;

    const btn = document.getElementById('trainer-ai-start-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Race in Progress';
    }
    const aiWpmEl = document.getElementById('trainer-ai-wpm');
    if (aiWpmEl) aiWpmEl.textContent = '0 WPM';

    const wordCount = Math.max(8, Math.round(getGenLength('ai', diff) / 5));
    const words = [];
    for (let i = 0; i < wordCount; i++) words.push(pickRandom(AI_WORD_POOL));
    const text = words.join(' ');

    renderText(text);
    renderAiText(text);

    ai.startTime = Date.now();
    if (ai.chars.length) {
      ai.chars[0].el.classList.remove('ch-pending');
      ai.chars[0].el.classList.add('text-accent');
      ai.chars[0].el.style.textDecoration = 'underline';
    }
    playStartSound();

    ai.hudHandle = window.setInterval(() => {
      if (!ai.startTime) return;
      const mins = Math.max((Date.now() - ai.startTime) / 60000, 1 / 600);
      if (aiWpmEl) aiWpmEl.textContent = `${Math.round(ai.correct / 5 / mins)} WPM`;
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

        slot.el.classList.remove('text-accent', 'ch-pending');
        slot.el.style.textDecoration = 'none';
        slot.el.style.color = '#cbd5e1';

        ai.pointer++;
        if (ai.pointer < ai.chars.length) {
          const nextEl = ai.chars[ai.pointer].el;
          nextEl.classList.remove('ch-pending');
          nextEl.classList.add('text-accent');
          nextEl.style.textDecoration = 'underline';
          nextEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        step();
      }, delay);
    };

    step();
    viewportEl?.focus();
  }

  window.addEventListener('keydown', (e) => {
    if (app.getActivePage() !== 'trainer') return;
    if (app.isAnyModalOpen()) return;
    if (
      e.target instanceof HTMLElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) &&
      e.target !== mobileInputEl
    ) {
      return;
    }
    if (e.target === mobileInputEl && e.key.length === 1) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      loadDrill();
      return;
    }

    if (engine.finished) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      handleCharacter(e.key);
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    if (app.getActivePage() !== 'trainer') return;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      computeLines();
      updateCaret(engine.pointer);
    }, 100);
  });

  function render() {
    const cfg = MODE_CONFIG[mode];
    const modeBtnsHtml = Object.keys(MODE_CONFIG)
      .map(
        (mKey) => `
        <button type="button" class="mode-btn ${mode === mKey ? 'is-active' : ''}" data-mode="${mKey}">
          ${MODE_CONFIG[mKey].label}
        </button>
      `,
      )
      .join('');

    let subbarHtml = '';
    if (cfg.subbar) {
      const subBtns = Object.entries(cfg.options)
        .map(
          ([k, opt]) => `
          <button type="button" class="sub-pill ${submode === k ? 'is-active' : ''}" data-submode="${k}">
            ${escapeHtml(opt.label)}
          </button>
        `,
        )
        .join('');

      let rightControls = '';
      if (mode === 'timed') {
        const durations = TIMED_DURATIONS[submode || 'easy'] || TIMED_DURATIONS.easy;
        rightControls = `
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <span style="font-size:0.75rem;color:var(--tpl-text-muted);">Timer</span>
            ${durations
              .map(
                (sec) => `
              <button type="button" class="sub-pill is-amber font-mono-tabular ${timedDuration === sec ? 'is-active' : ''}" data-timed="${sec}">
                ${sec}s
              </button>
            `,
              )
              .join('')}
          </div>
        `;
      } else if (submode === 'random') {
        rightControls = `
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <span style="font-size:0.75rem;color:var(--tpl-text-muted);">Length</span>
            ${[25, 50, 100, 200, 500]
              .map(
                (len) => `
              <button type="button" class="sub-pill font-mono-tabular ${customLength === len ? 'is-active' : ''}" data-custlen="${len}">
                ${len}
              </button>
            `,
              )
              .join('')}
          </div>
        `;
      } else {
        rightControls = `
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <span style="font-size:0.75rem;color:var(--tpl-text-muted);">Laps</span>
            ${[1, 2, 3, 4, 5]
              .map(
                (mult) => `
              <button type="button" class="sub-pill font-mono-tabular ${practiceMult === mult ? 'is-active' : ''}" data-mult="${mult}">
                ${mult}×
              </button>
            `,
              )
              .join('')}
          </div>
        `;
      }

      subbarHtml = `
        <div class="subbar">
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">${subBtns}</div>
          ${rightControls}
        </div>
      `;
    }

    const loaderHtml = cfg.loader
      ? `
        <div class="surface-card" style="margin-top:1.25rem;padding:1rem;">
          <textarea id="trainer-para-input" class="paragraph-box" placeholder="Paste an article, study notes, or any paragraph you want to practice...">${escapeHtml(paragraphText)}</textarea>
          <div style="margin-top:0.75rem;display:flex;flex-wrap:wrap;align-items:center;gap:0.75rem;">
            <button type="button" id="trainer-load-para" class="btn-primary btn-sm">Load Paragraph</button>
            <button type="button" id="trainer-clear-para" class="btn-secondary btn-sm">Clear Saved</button>
            <span id="trainer-loader-hint" style="font-size:0.75rem;color:var(--tpl-text-muted);">${escapeHtml(loaderHint)}</span>
          </div>
        </div>
      `
      : '';

    const aiPanelHtml =
      mode === 'ai'
        ? `
          <div class="typing-box-card" style="border-color:rgba(6,182,212,0.3);">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:1rem;">
              <div style="display:flex;align-items:center;gap:0.75rem;">
                <button type="button" id="trainer-ai-start-btn" class="btn-amber btn-sm" ${app.getCoins() < 1 ? 'disabled' : ''}>
                  ▶ Start Race (1 Coin)
                </button>
                ${
                  app.getCoins() < 1
                    ? '<span class="text-rose" style="font-size:0.75rem;">Complete any drill to earn 1 coin</span>'
                    : ''
                }
              </div>
              <div class="font-mono-tabular" style="font-size:0.75rem;color:#cbd5e1;">
                AI Speed: <strong id="trainer-ai-wpm" class="text-accent">0 WPM</strong>
              </div>
            </div>
            <div style="position:relative;height:168px;overflow:hidden;">
              <div id="trainer-ai-track" class="typing-track"></div>
            </div>
          </div>
        `
        : '';

    root.innerHTML = `
      <div class="container page-wrap ${!app.getSettings().cursorAnim ? 'no-cursor-anim' : ''}">
        <div class="page-header">
          <div class="mode-bar">${modeBtnsHtml}</div>
          <div class="header-stats font-mono-tabular">
            <span>Coins: <strong class="text-amber" id="trainer-coins-val">${app.getCoins()}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Best WPM: <strong class="text-accent" id="trainer-best-wpm">${bestWpm || '—'}</strong></span>
          </div>
        </div>

        ${subbarHtml}
        ${loaderHtml}

        <div class="hud-grid">
          <div class="hud-tile"><div class="hud-val" data-hud="time">00:00</div><div class="hud-lbl">Time</div></div>
          <div class="hud-tile"><div class="hud-val is-accent" data-hud="wpm">0</div><div class="hud-lbl">WPM</div></div>
          <div class="hud-tile"><div class="hud-val" data-hud="acc">100%</div><div class="hud-lbl">Accuracy</div></div>
          <div class="hud-tile"><div class="hud-val" data-hud="rpm">0</div><div class="hud-lbl">RPM</div></div>
          <div class="hud-tile"><div class="hud-val is-accent" data-hud="score">0</div><div class="hud-lbl">Score</div></div>
          <div class="hud-tile"><div class="hud-val" data-hud="highWpm">0</div><div class="hud-lbl">Peak WPM</div></div>
          <div class="hud-tile"><div class="hud-val" data-hud="errors">0</div><div class="hud-lbl">Errors</div></div>
          <div class="hud-tile"><div class="hud-val" data-hud="typed">0</div><div class="hud-lbl">Typed</div></div>
          <div class="hud-tile"><div class="hud-val" data-hud="remaining">0</div><div class="hud-lbl">Left</div></div>
          <button type="button" id="trainer-restart-btn" class="btn-secondary btn-sm" title="Restart (Tab)">
            ↻ Restart
          </button>
        </div>

        <div class="trainer-stage-grid ${mode === 'ai' ? 'is-ai' : ''}">
          <div id="trainer-player-card" class="typing-box-card">
            ${mode === 'ai' ? '<div class="text-accent" style="margin-bottom:0.75rem;font-size:0.75rem;font-weight:600;">Player</div>' : ''}
            <input type="text" id="trainer-mobile-input" class="sr-only" aria-label="Mobile typing input" autocomplete="off" autocapitalize="none" spellcheck="false" />
            <div id="trainer-viewport" class="typing-viewport" tabindex="0" role="textbox" aria-readonly="true" aria-label="Typing text area">
              <div id="trainer-track" class="typing-track">
                <div id="trainer-cursor" class="typing-caret"></div>
              </div>
            </div>
            <p id="trainer-focus-hint" style="margin-top:1rem;font-size:0.75rem;color:var(--tpl-text-muted);">
              Type directly on your keyboard · Press Tab to generate a new set
            </p>
          </div>
          ${aiPanelHtml}
        </div>

        <div id="trainer-results-modal" class="modal-backdrop is-hidden"></div>
      </div>
    `;

    viewportEl = document.getElementById('trainer-viewport');
    mobileInputEl = document.getElementById('trainer-mobile-input');
    trackEl = document.getElementById('trainer-track');
    cursorEl = document.getElementById('trainer-cursor');
    aiTrackEl = document.getElementById('trainer-ai-track');

    const focusHint = document.getElementById('trainer-focus-hint');
    const updateFocusHint = (focused) => {
      isFocused = focused;
      if (focusHint) {
        focusHint.textContent = isFocused
          ? 'Type directly on your keyboard · Press Tab to generate a new set'
          : 'Click inside the text box above to resume typing';
      }
    };

    viewportEl?.addEventListener('focus', () => updateFocusHint(true));
    viewportEl?.addEventListener('blur', () => updateFocusHint(false));
    viewportEl?.addEventListener('click', () => {
      viewportEl?.focus();
      if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
        mobileInputEl?.focus();
      }
    });

    mobileInputEl?.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length > 0) {
        for (const ch of val) handleCharacter(ch);
        e.target.value = '';
      }
    });
    mobileInputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    });

    root.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-mode');
        const nextCfg = MODE_CONFIG[nextMode];
        mode = nextMode;
        submode = nextCfg.defaultSub;
        if (mode === 'timed' && submode) {
          const durs = TIMED_DURATIONS[submode] || TIMED_DURATIONS.easy;
          if (!durs.includes(timedDuration)) timedDuration = durs[0];
        }
        render();
        loadDrill();
      });
    });

    root.querySelectorAll('[data-submode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        submode = btn.getAttribute('data-submode');
        if (mode === 'timed') {
          const durs = TIMED_DURATIONS[submode] || TIMED_DURATIONS.easy;
          if (!durs.includes(timedDuration)) timedDuration = durs[0];
        }
        render();
        if (mode !== 'ai') loadDrill();
        else {
          renderAiText('');
          renderText('Choose a difficulty above, then press Start to race Arise AI.');
        }
      });
    });

    root.querySelectorAll('[data-timed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        timedDuration = Number(btn.getAttribute('data-timed'));
        render();
        loadDrill();
      });
    });

    root.querySelectorAll('[data-custlen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        customLength = Number(btn.getAttribute('data-custlen'));
        render();
        loadDrill();
      });
    });

    root.querySelectorAll('[data-mult]').forEach((btn) => {
      btn.addEventListener('click', () => {
        practiceMult = Number(btn.getAttribute('data-mult'));
        render();
        loadDrill();
      });
    });

    const paraInput = document.getElementById('trainer-para-input');
    paraInput?.addEventListener('input', (e) => {
      paragraphText = e.target.value;
    });

    document.getElementById('trainer-load-para')?.addEventListener('click', () => {
      const cleaned = sanitizeParagraph(paragraphText);
      const hintEl = document.getElementById('trainer-loader-hint');
      if (!cleaned) {
        loaderHint = 'Paste some text first — an article, notes, or practice prose.';
        if (hintEl) hintEl.textContent = loaderHint;
        return;
      }
      saveParagraph(paragraphText);
      loaderHint = `Loaded ${cleaned.length} characters.`;
      if (hintEl) hintEl.textContent = loaderHint;
      renderText(cleaned);
      viewportEl?.focus();
    });

    document.getElementById('trainer-clear-para')?.addEventListener('click', () => {
      clearSavedParagraph();
      paragraphText = '';
      loaderHint = 'Saved paragraph cleared.';
      if (paraInput) paraInput.value = '';
      const hintEl = document.getElementById('trainer-loader-hint');
      if (hintEl) hintEl.textContent = loaderHint;
      renderText('Paste your paragraph above and press Load paragraph to begin.');
    });

    document.getElementById('trainer-restart-btn')?.addEventListener('click', () => loadDrill());
    document.getElementById('trainer-ai-start-btn')?.addEventListener('click', startAiChallenge);

    document.getElementById('trainer-results-modal')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        results = null;
        renderResultsModal();
      }
    });
  }

  function startWeakKeysDrill(keys) {
    mode = 'letters';
    submode = 'random';
    customLength = 90;
    render();
    const raw = randomFrom(keys.join(''), 90);
    renderText(chunkGroups(raw));
  }

  function onEnter() {
    render();
    loadDrill();
  }

  function onLeave() {
    stopTimer();
    stopAiEngine();
  }

  function syncCoins() {
    const coinsEl = document.getElementById('trainer-coins-val');
    if (coinsEl) coinsEl.textContent = String(app.getCoins());
  }

  render();

  return { render, onEnter, onLeave, startWeakKeysDrill, syncCoins };
}

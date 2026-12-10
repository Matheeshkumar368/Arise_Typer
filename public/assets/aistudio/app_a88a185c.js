/* =========================================================================
   Arise Typer — typing trainer engine
   Pure vanilla JS. No frameworks, no CDNs, no build step.
   Open index.html with VS Code Live Server and go.
   ========================================================================= */

(() => {
  "use strict";

  /* ----------------------------------------------------------------------
   * 1. CONFIG — character sets and per-mode sub-options
   * -------------------------------------------------------------------- */

  const LOWER   = "abcdefghijklmnopqrstuvwxyz";
  const UPPER   = LOWER.toUpperCase();
  const DIGITS  = "0123456789";
  const SYMBOLS = "!@#$%^&*()_+{}[]:;<>,.?/-=";

  // Base "one lap" length per mode — this is what the Practice Length
  // multiplier (1x-5x) multiplies against for every non-random
  // sub-option. Random sub-options ignore this entirely and instead use
  // the Custom Length selector (see FEATURE 4 / state.customLength).
  const BASE_LENGTH = {
    letters: LOWER.length,
    numbers: DIGITS.length,
    symbols: SYMBOLS.length,
    ai: 35,
  };

  // Sub-option definitions per mode. Each option has a label and a
  // generator function that takes the raw character count to produce
  // (spacing/grouping happens once, afterwards, in chunkGroups()).
  const MODE_CONFIG = {
    letters: {
      subbar: true,
      loader: false,
      options: {
        lower:   { label: "a-z",        gen: (len) => sequential(LOWER, len) },
        upper:   { label: "A-Z",        gen: (len) => sequential(UPPER, len) },
        reverse: { label: "z-a",        gen: (len) => sequential([...LOWER].reverse().join(""), len) },
        random:  { label: "random",     gen: (len) => randomFrom(LOWER, len) },
        mixed:   { label: "MiXeD",      gen: (len) => randomCaseMix(LOWER, len) },
      },
      default: "lower",
    },
    numbers: {
      subbar: true,
      loader: false,
      options: {
        sequential: { label: "0-9",     gen: (len) => sequential(DIGITS, len) },
        reverse:    { label: "9-0",     gen: (len) => sequential([...DIGITS].reverse().join(""), len) },
        random:     { label: "random",  gen: (len) => randomFrom(DIGITS, len) },
      },
      default: "sequential",
    },
    symbols: {
      subbar: true,
      loader: false,
      options: {
        sequential: { label: "in order", gen: (len) => sequential(SYMBOLS, len) },
        reverse:    { label: "reversed", gen: (len) => sequential([...SYMBOLS].reverse().join(""), len) },
        random:     { label: "random",   gen: (len) => randomFrom(SYMBOLS, len) },
      },
      default: "random",
    },
    paragraph: {
      subbar: false,
      loader: true,
      options: {},
      default: null,
    },
    // FEATURE 1 — Timed Challenge. The subbar here doubles as the
    // difficulty selector (Easy/Medium/Hard); each difficulty just uses
    // a progressively larger character set. The actual timer duration
    // options are rendered separately in the timerbar (see renderTimerBar).
    timed: {
      subbar: true,
      loader: false,
      options: {
        easy:   { label: "Easy",   gen: (len) => randomFrom(LOWER, len) },
        medium: { label: "Medium", gen: (len) => randomFrom(LOWER + DIGITS, len) },
        hard:   { label: "Hard",   gen: (len) => randomFrom(LOWER + DIGITS + SYMBOLS, len) },
      },
      default: "easy",
    },
    // FEATURE 3 — Arise AI Typer. The subbar doubles as the AI's
    // difficulty selector. Text generation is handled entirely by
    // startAiChallenge()/genAiParagraph(), not by these gen functions —
    // they exist only so the subbar's normal rendering code has
    // something harmless to fall back on.
    ai: {
      subbar: true,
      loader: false,
      options: {
        easy:   { label: "Easy",   gen: () => "" },
        medium: { label: "Medium", gen: () => "" },
        hard:   { label: "Hard",   gen: () => "" },
      },
      default: "easy",
    },
    game: {
      subbar: false,
      loader: false,
      options: {},
      default: null,
    },
  };

  /* ----------------------------------------------------------------------
   * 2. GENERATORS
   * -------------------------------------------------------------------- */

  // Cycles through `set` forward, repeating until `length` raw chars exist.
  function sequential(set, length) {
    let out = "";
    for (let i = 0; i < length; i++) out += set[i % set.length];
    return out;
  }

  // Picks `length` random characters from `set`.
  function randomFrom(set, length) {
    let out = "";
    for (let i = 0; i < length; i++) out += set[Math.floor(Math.random() * set.length)];
    return out;
  }

  // Random characters from `set`, each independently upper/lower cased.
  function randomCaseMix(set, length) {
    let out = "";
    for (let i = 0; i < length; i++) {
      const ch = set[Math.floor(Math.random() * set.length)];
      out += Math.random() < 0.5 ? ch.toUpperCase() : ch;
    }
    return out;
  }

  // Groups a raw character run into chunks of 5 separated by a single
  // space — this is what gives the drill a typeable "word" rhythm
  // instead of one long unbroken run of characters.
  function chunkGroups(raw, groupSize = 5) {
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      out += raw[i];
      if ((i + 1) % groupSize === 0 && i !== raw.length - 1) out += " ";
    }
    return out;
  }

  // Custom paragraph text is used mostly as-is: we only collapse
  // runs of whitespace/newlines into single spaces so every "gap"
  // in the source text becomes exactly one typeable space character.
  function sanitizeParagraph(text) {
    return text.replace(/\s+/g, " ").trim();
  }

  /* ----------------------------------------------------------------------
   * 3. STATE
   * -------------------------------------------------------------------- */

  const state = {
    mode: "letters",
    submode: "lower",
    chars: [],           // flat array of { ch, el, status, attempted, missed } — pre-rendered, pointer-indexed
    lineOf: [],           // lineOf[i] = which wrapped line character i sits on
    lineHeight: 0,         // px, read from computed CSS once per render
    totalLines: 0,
    currentIndex: null,    // index currently carrying the .current highlight
    pointer: 0,            // index of the character currently expected
    startTime: null,       // ms timestamp of the first keystroke (null until typing begins)
    finished: false,
    correctKeystrokes: 0,
    incorrectKeystrokes: 0,
    backspaces: 0,
    missedCount: 0,        // FEATURE 1 — expected chars not typed correctly on the first attempt
    score: 0,
    highWpm: 0,            // FEATURE 8 — highest WPM reached so far this session
    timerHandle: null,
    practiceMultiplier: 1, // FEATURE 3 — 1x..5x lap multiplier for sequential/reverse/mixed drills
    customLength: 100,     // FEATURE 4 — exact character count used by "random" sub-options
    timedActive: false,    // TIMED CHALLENGE — true while state.mode === "timed"
    timedDuration: 60,     // TIMED CHALLENGE — selected countdown length in seconds
    lastCountdownSec: null, // TIMED CHALLENGE — dedupes the countdown beep per whole second
  };

  // TIMED CHALLENGE — character pool generated per session. Sized well
  // above what even a very fast typist could exhaust during the longest
  // available timer (180s), so the countdown — not running out of text —
  // is always what ends the session.
  const TIMED_POOL_LENGTH = 4000;

  // TIMED CHALLENGE — available countdown lengths per difficulty.
  const TIMED_DURATIONS = {
    easy:   [30, 60, 90],
    medium: [30, 60, 120],
    hard:   [30, 60, 180],
  };

  // ARISE AI TYPER — simulated opponent speed/behavior per difficulty.
  const AI_DIFFICULTY_CONFIG = {
    easy:   { minWpm: 25, maxWpm: 40,  mistakeRate: 0.05, pauseChance: 0.05, pauseMs: [250, 900] },
    medium: { minWpm: 40, maxWpm: 70,  mistakeRate: 0.01, pauseChance: 0.01, pauseMs: [100, 300] },
    hard:   { minWpm: 80, maxWpm: 120, mistakeRate: 0,    pauseChance: 0,    pauseMs: [0, 0] },
  };

  // ARISE AI TYPER — shared paragraph pool. Player and AI race through
  // an identically generated sentence built from common words, so the
  // race is a fair, readable typing test rather than raw noise.
  const AI_WORD_POOL = [
    "the","quick","brown","fox","jumps","over","lazy","dog","time","people",
    "world","life","hand","part","child","eye","woman","place","work","week",
    "case","point","government","company","number","group","problem","fact",
    "system","program","question","during","water","room","school","story",
    "since","might","family","student","country","study","book","idea",
    "moment","area","money","story","fact","month","lot","right","study",
    "book","eye","job","word","business","issue","side","kind","head","house",
    "service","friend","father","power","hour","game","line","end","member",
    "law","car","city","community","name","president","team","minute","play",
    "run","light","sound","music","color","garden","river","mountain","ocean",
  ];

  const AI_ROASTS = [
    "You need more practice.",
    "I was already at the finish.",
    "Your fingers need warming up.",
    "Nice effort. Let's try again.",
    "Keep practicing and you'll beat me.",
  ];

  const PLAYER_WIN_MESSAGES = [
    "Excellent typing!",
    "You defeated Arise AI!",
    "Outstanding speed!",
    "You've earned bragging rights.",
  ];

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // ARISE AI TYPER — runtime state for the simulated opponent. Kept
  // separate from `state` (the player's engine) so the two can never
  // step on each other's pointers/timers.
  const aiState = {
    active: false,
    finished: false,
    difficulty: "easy",
    targetWpm: 0,
    chars: [],       // flat array of { ch, el } mirroring the shared paragraph
    pointer: 0,
    correct: 0,
    incorrect: 0,
    startTime: null,
    stepHandle: null,
    hudHandle: null,
  };

  const SCORE = {
    CORRECT: 10,
    INCORRECT: -5,
    BACKSPACE: -3,
  };

  /* ----------------------------------------------------------------------
   * 3b. SETTINGS — persisted to localStorage (FEATURE 6)
   * -------------------------------------------------------------------- */

  const SETTINGS_KEY = "arisetyper_settings";
  const DEFAULT_SETTINGS = {
    typingSound: true,
    errorSound: true,
    resultSound: true,
    volume: 0.7,
    cursorAnim: true,
    resultAnim: true,
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  const settings = loadSettings();

  /* ----------------------------------------------------------------------
   * 3d. COIN SYSTEM (FEATURE 2) — persisted to localStorage
   * -------------------------------------------------------------------- */

  const COINS_KEY = "arisetyper_coins";

  function loadCoins() {
    const raw = Number(localStorage.getItem(COINS_KEY));
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  }

  let coins = loadCoins();

  function saveCoins() {
    localStorage.setItem(COINS_KEY, String(coins));
    refreshCoinsUI();
  }

  function addCoins(amount) {
    if (amount <= 0) return;
    coins += amount;
    saveCoins();
    playCoinSound();
  }

  // Returns true and deducts 1 coin if the player can afford it,
  // otherwise leaves the balance untouched and returns false.
  function spendCoin() {
    if (coins < 1) return false;
    coins -= 1;
    saveCoins();
    return true;
  }

  function refreshCoinsUI() {
    if (el.coinCount) el.coinCount.textContent = coins;
    updateAiStartButton();
  }

  function applyAnimationSettings() {
    document.body.classList.toggle("no-cursor-anim", !settings.cursorAnim);
    document.body.classList.toggle("no-result-anim", !settings.resultAnim);
  }

  /* ----------------------------------------------------------------------
   * 3c. SOUND ENGINE (FEATURE 5)
   *
   * Every sound is synthesized on the fly with the Web Audio API —
   * short oscillator envelopes, no audio files to fetch. That means
   * there is nothing to preload and nothing that can lag: the very
   * first correct/incorrect keystroke produces sound with effectively
   * zero latency. The AudioContext itself is created lazily on the
   * first keystroke, which also satisfies the browser's
   * "must start from a user gesture" autoplay rule.
   * -------------------------------------------------------------------- */

  let audioCtx = null;
  let currentLiveWpm = 0;
  function ensureAudioCtx() {
    if (audioCtx) return audioCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    return audioCtx;
  }

  function playTone({ freq, duration, type = "sine", gainStart = 0.2, when = 0 }) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const startAt = ctx.currentTime + when;
    gain.gain.setValueAtTime(Math.max(0.0001, gainStart * settings.volume), startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  let lastTypingSoundAt = 0;
  function playTypingSound() {
    if (!settings.typingSound) return;
    const now = performance.now();
    if (now - lastTypingSoundAt < 16) return; // avoid excessive overlap on fast typing
    lastTypingSoundAt = now;

    // Dual-tone mechanical key thud
    const randPitch = (Math.random() - 0.5) * 120;
    playTone({ freq: 1100 + randPitch, duration: 0.03, type: "square", gainStart: 0.09 });
    playTone({ freq: 280 + randPitch * 0.5, duration: 0.04, type: "triangle", gainStart: 0.12 });
  }

  function playErrorSound() {
    if (!settings.errorSound) return;
    playTone({ freq: 190, duration: 0.12, type: "sawtooth", gainStart: 0.18 });
    playTone({ freq: 140, duration: 0.15, type: "square", gainStart: 0.14, when: 0.02 });
  }

  function playResultSound() {
    if (!settings.resultSound) return;
    playTone({ freq: 523.25, duration: 0.14, gainStart: 0.16 });
    playTone({ freq: 659.25, duration: 0.16, gainStart: 0.16, when: 0.08 });
    playTone({ freq: 783.99, duration: 0.22, gainStart: 0.16, when: 0.16 });
    playTone({ freq: 1046.50, duration: 0.30, gainStart: 0.18, when: 0.24 });
  }

  function playStartSound() {
    if (!settings.resultSound) return;
    playTone({ freq: 330, duration: 0.10, type: "sine", gainStart: 0.14 });
    playTone({ freq: 660, duration: 0.14, type: "triangle", gainStart: 0.14, when: 0.06 });
  }

  function playCountdownSound() {
    if (!settings.resultSound) return;
    playTone({ freq: 360, duration: 0.07, type: "square", gainStart: 0.12 });
  }

  function playVictorySound() {
    if (!settings.resultSound) return;
    playTone({ freq: 523.25, duration: 0.12, gainStart: 0.18 }); // C5
    playTone({ freq: 659.25, duration: 0.12, gainStart: 0.18, when: 0.09 }); // E5
    playTone({ freq: 783.99, duration: 0.14, gainStart: 0.18, when: 0.18 }); // G5
    playTone({ freq: 1046.50, duration: 0.35, gainStart: 0.22, when: 0.27 }); // C6
  }

  function playDefeatSound() {
    if (!settings.resultSound) return;
    playTone({ freq: 240, duration: 0.16, type: "sawtooth", gainStart: 0.15 });
    playTone({ freq: 180, duration: 0.20, type: "sawtooth", gainStart: 0.15, when: 0.12 });
    playTone({ freq: 130, duration: 0.28, type: "sawtooth", gainStart: 0.15, when: 0.24 });
  }

  function playCoinSound() {
    if (!settings.resultSound) return;
    playTone({ freq: 988, duration: 0.07, type: "square", gainStart: 0.14 });
    playTone({ freq: 1318.5, duration: 0.12, type: "square", gainStart: 0.16, when: 0.05 });
  }

  /* ----------------------------------------------------------------------
   * 4. DOM REFS
   * -------------------------------------------------------------------- */

  const el = {
    tabs: document.getElementById("tabs"),
    subbar: document.getElementById("subbar"),
    loaderPanel: document.getElementById("loaderPanel"),
    paragraphInput: document.getElementById("paragraphInput"),
    loadParagraphBtn: document.getElementById("loadParagraphBtn"),
    clearParagraphBtn: document.getElementById("clearParagraphBtn"),
    loaderHint: document.getElementById("loaderHint"),
    textViewport: document.getElementById("textViewport"),
    textTrack: document.getElementById("textTrack"),
    cursor: document.getElementById("cursor"),
    focusHint: document.getElementById("focusHint"),
    restartBtn: document.getElementById("restartBtn"),
    bestWpm: document.getElementById("bestWpm"),
    settingsBtn: document.getElementById("settingsBtn"),
    statTime: document.getElementById("statTime"),
    statWpm: document.getElementById("statWpm"),
    statAcc: document.getElementById("statAcc"),
    statRpm: document.getElementById("statRpm"),
    statScore: document.getElementById("statScore"),
    statHighWpm: document.getElementById("statHighWpm"),
    statErrors: document.getElementById("statErrors"),
    statCharsTyped: document.getElementById("statCharsTyped"),
    statCharsRemaining: document.getElementById("statCharsRemaining"),
    overlay: document.getElementById("resultsOverlay"),
    resultsIcon: document.getElementById("resultsIcon"),
    resultsTitle: document.getElementById("resultsTitle"),
    resultsSub: document.getElementById("resultsSub"),
    starsRow: document.getElementById("starsRow"),
    resWpm: document.getElementById("resWpm"),
    resAcc: document.getElementById("resAcc"),
    resTime: document.getElementById("resTime"),
    resRpm: document.getElementById("resRpm"),
    resScore: document.getElementById("resScore"),
    resErrors: document.getElementById("resErrors"),
    resBest: document.getElementById("resBest"),
    resTotalChars: document.getElementById("resTotalChars"),
    resCorrectChars: document.getElementById("resCorrectChars"),
    resIncorrectChars: document.getElementById("resIncorrectChars"),
    resMissedChars: document.getElementById("resMissedChars"),
    nextSetBtn: document.getElementById("nextSetBtn"),
    backToModesBtn: document.getElementById("backToModesBtn"),
    closeResultsBtn: document.getElementById("closeResultsBtn"),
    // length selectors
    lengthbarWrap: document.getElementById("lengthbarWrap"),
    practiceLengthGroup: document.getElementById("practiceLengthGroup"),
    customLengthGroup: document.getElementById("customLengthGroup"),
    practiceLengthOptions: document.getElementById("practiceLengthOptions"),
    customLengthOptions: document.getElementById("customLengthOptions"),
    // settings overlay
    settingsOverlay: document.getElementById("settingsOverlay"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    setTypingSound: document.getElementById("setTypingSound"),
    setErrorSound: document.getElementById("setErrorSound"),
    setResultSound: document.getElementById("setResultSound"),
    setVolume: document.getElementById("setVolume"),
    setCursorAnim: document.getElementById("setCursorAnim"),
    setResultAnim: document.getElementById("setResultAnim"),
    resetBestBtn: document.getElementById("resetBestBtn"),
    // FEATURE 2 — coin display
    coinCount: document.getElementById("coinCount"),
    // FEATURE 1 — timed challenge duration selector
    timerbarWrap: document.getElementById("timerbarWrap"),
    timerbarOptions: document.getElementById("timerbarOptions"),
    // FEATURE 3 — Arise AI Typer
    stage: document.getElementById("stage"),
    aiPanelWrap: document.getElementById("aiPanelWrap"),
    aiStartBtn: document.getElementById("aiStartBtn"),
    aiCoinHint: document.getElementById("aiCoinHint"),
    aiAiWpmLive: document.getElementById("aiAiWpmLive"),
    aiViewport: document.getElementById("aiViewport"),
    aiTrack: document.getElementById("aiTrack"),
    aiCompareBlock: document.getElementById("aiCompareBlock"),
    aiCompareMessage: document.getElementById("aiCompareMessage"),
    aiCompareCoins: document.getElementById("aiCompareCoins"),
    aiCmpPlayerWpm: document.getElementById("aiCmpPlayerWpm"),
    aiCmpPlayerAcc: document.getElementById("aiCmpPlayerAcc"),
    aiCmpPlayerErr: document.getElementById("aiCmpPlayerErr"),
    aiCmpAiWpm: document.getElementById("aiCmpAiWpm"),
    aiCmpAiAcc: document.getElementById("aiCmpAiAcc"),
    aiCmpAiErr: document.getElementById("aiCmpAiErr"),
  };

  /* ----------------------------------------------------------------------
   * 5. RENDER — word-wrapped, scrollable typing engine
   *
   * Instead of one endless horizontal line, text is rendered as
   * inline-block "word" units so the browser wraps it naturally into
   * multiple lines inside a fixed-height viewport (--visible-lines
   * tall). As the pointer advances onto a new line, the track is
   * translated upward with translate3d so completed lines scroll out
   * of view and upcoming lines scroll in — same feel as Typing.com /
   * Monkeytype. The keystroke loop never queries the DOM tree: every
   * lookup is an O(1) array read from state.chars / state.lineOf.
   * -------------------------------------------------------------------- */

  function renderText(text) {
    // Wipe previous spans but keep the cursor element itself.
    el.textTrack.querySelectorAll(".word, .char.space").forEach((n) => n.remove());

    const frag = document.createDocumentFragment();
    state.chars = [];

    const words = text.length ? text.split(" ") : [];

    words.forEach((word, wIndex) => {
      if (word.length > 0) {
        const wordSpan = document.createElement("span");
        wordSpan.className = "word";
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const charSpan = document.createElement("span");
          charSpan.className = "char";
          charSpan.textContent = ch;
          wordSpan.appendChild(charSpan);
          state.chars.push({ ch, el: charSpan, status: "pending", attempted: false, missed: false });
        }
        frag.appendChild(wordSpan);
      }

      // The space between words is itself a typeable character and
      // lives OUTSIDE the word wrapper so the browser is free to wrap
      // the line right after it (never mid-word).
      if (wIndex < words.length - 1) {
        const spaceSpan = document.createElement("span");
        spaceSpan.className = "char space";
        spaceSpan.textContent = " ";
        frag.appendChild(spaceSpan);
        state.chars.push({ ch: " ", el: spaceSpan, status: "pending", attempted: false, missed: false });
      }
    });

    el.textTrack.appendChild(frag);

    state.pointer = 0;
    state.startTime = null;
    state.finished = false;
    state.correctKeystrokes = 0;
    state.incorrectKeystrokes = 0;
    state.backspaces = 0;
    state.missedCount = 0;
    state.score = 0;
    state.highWpm = 0;
    state.currentIndex = null;
    state.lastCountdownSec = null;

    stopTimer();
    updateHUD();
    computeLines();
    updateCaret(0);
    el.overlay.classList.remove("visible");
    el.overlay.classList.add("hidden");
    refreshBestWpm();
  }

  // Measures which wrapped line every character landed on. Called once
  // per render and again on resize (line breaks can shift when the
  // viewport width changes).
  function computeLines() {
    state.lineOf = new Array(state.chars.length);

    if (state.chars.length === 0) {
      state.lineHeight = parseFloat(getComputedStyle(el.textTrack).lineHeight) || 0;
      state.totalLines = 0;
      return;
    }

    const lineHeight = parseFloat(getComputedStyle(el.textTrack).lineHeight) || 1;
    state.lineHeight = lineHeight;

    let maxLine = 0;
    for (let i = 0; i < state.chars.length; i++) {
      const top = state.chars[i].el.offsetTop;
      const line = Math.round(top / lineHeight);
      state.lineOf[i] = line;
      if (line > maxLine) maxLine = line;
    }
    state.totalLines = maxLine + 1;
  }

  function lineForIndex(index) {
    if (state.lineOf.length === 0) return 0;
    if (index < state.lineOf.length) return state.lineOf[index];
    return state.lineOf[state.lineOf.length - 1];
  }

  // Moves the caret <div> on top of the character at `index` using
  // transform: translate3d so the browser can composite the move on
  // the GPU instead of triggering layout/paint on every keystroke.
  // Also keeps the "current" highlight in sync and scrolls the track
  // so the active line is always inside the visible window.
  function updateCaret(index) {
    let x, y;
    if (index < state.chars.length) {
      const span = state.chars[index].el;
      x = span.offsetLeft;
      y = span.offsetTop;
    } else if (state.chars.length > 0) {
      // past the last character — sit right after it
      const last = state.chars[state.chars.length - 1].el;
      x = last.offsetLeft + last.offsetWidth;
      y = last.offsetTop;
    } else {
      x = 0;
      y = 0;
    }
    el.cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    if (state.currentIndex !== null && state.chars[state.currentIndex]) {
      state.chars[state.currentIndex].el.classList.remove("current");
    }
    if (index < state.chars.length) {
      state.chars[index].el.classList.add("current");
      state.currentIndex = index;
    } else {
      state.currentIndex = null;
    }

    updateScroll(lineForIndex(index));
  }

  // Translates the whole track upward so the active line stays inside
  // the fixed-height viewport — completed lines scroll away above,
  // upcoming lines wait below. Pure transform, no scrollTop().
  function updateScroll(line) {
    const offset = Math.max(0, line) * (state.lineHeight || 0);
    el.textTrack.style.transform = `translate3d(0, -${offset}px, 0)`;
  }

  /* ----------------------------------------------------------------------
   * 6. KEYSTROKE ENGINE
   *
   * Model (mirrors the way Monkeytype-style tools behave, which is what
   * makes negative marking meaningful):
   *   - A correct keystroke ADVANCES the pointer, marks the char green,
   *     and adds SCORE.CORRECT to the running score.
   *   - A WRONG keystroke also advances the pointer (so typing never
   *     physically blocks), marks the char red, counts as an error,
   *     and SUBTRACTS SCORE.INCORRECT from the score.
   *   - Backspace moves the pointer BACK one slot, clears that slot's
   *     verdict back to "pending" so it can be retyped, and subtracts
   *     SCORE.BACKSPACE — this is the "fix-up tax": correcting a
   *     mistake costs points too, so spamming backspace is never free.
   *   - The set only ends the instant the pointer reaches the end of
   *     the text AND the final character's verdict is "correct". If
   *     the last keystroke was wrong, the pointer sits past the end
   *     with no live slot to type into — the only way forward is
   *     Backspace, then a correct retype. This guarantees completion
   *     always means "the last character was actually typed correctly".
   * -------------------------------------------------------------------- */

  function handleKeyDown(e) {
    // Let normal typing happen inside the paragraph textarea untouched.
    if (e.target === el.paragraphInput) return;

    if (state.chars.length === 0) return;

    // ARISE AI TYPER — the left panel shows a placeholder/instruction
    // message before Start is pressed; it shouldn't be typeable or able
    // to trigger a session completion / coin reward on its own.
    if (state.mode === "ai" && !aiState.active) return;

    if (e.key === "Tab") {
      e.preventDefault();
      loadCurrentSet();
      return;
    }

    if (state.finished) return;

    if (e.key === "Backspace") {
      e.preventDefault();
      handleBackspace();
      return;
    }

    // Ignore modifier/navigation keys — only accept single printable
    // characters (letters, digits, symbols, space) as real input.
    if (e.key.length !== 1) return;
    e.preventDefault();

    handleCharacter(e.key);
  }

  function handleCharacter(typedChar) {
    if (state.finished) return;                        // typing is locked once a session is complete
    if (state.pointer >= state.chars.length) return; // nothing left to type into

    if (state.startTime === null) startTimer();

    const slot = state.chars[state.pointer];
    const isCorrect = typedChar === slot.ch;

    slot.el.classList.remove("correct", "incorrect");

    // "Missed" is a first-attempt-only verdict: once a slot has been
    // attempted, later backspacing and retyping never changes whether
    // it originally counted as missed (FEATURE 1 definition).
    if (!slot.attempted) {
      slot.attempted = true;
      if (!isCorrect) {
        slot.missed = true;
        state.missedCount++;
      }
    }

    if (isCorrect) {
      slot.status = "correct";
      slot.el.classList.add("correct");
      state.correctKeystrokes++;
      state.score += SCORE.CORRECT;
      playTypingSound();
    } else {
      slot.status = "incorrect";
      slot.el.classList.add("incorrect");
      state.incorrectKeystrokes++;
      state.score = Math.max(0, state.score + SCORE.INCORRECT);
      playErrorSound();
    }

    state.pointer++;
    updateCaret(state.pointer);

    // Completion is checked explicitly against the full state — not just
    // the outcome of this one keystroke — so it can never be missed
    // regardless of how the pointer got here.
    if (isSessionComplete()) {
      if (state.mode === "ai" && aiState.active) {
        finishAiRace("player");
      } else {
        finishSet();
      }
      return;
    }

    updateHUD();
  }

  // The single source of truth for "is this session done?":
  //   1. There is text loaded at all.
  //   2. The pointer has advanced past the final character.
  //   3. Every character's verdict is "correct" — i.e. there is no
  //      pending or incorrect character left anywhere in the set.
  // Because a wrong keystroke on the last character still advances the
  // pointer but leaves that slot marked "incorrect", this correctly
  // stays FALSE until the typist backspaces and retypes it correctly.
  function isSessionComplete() {
    return (
      state.chars.length > 0 &&
      state.pointer >= state.chars.length &&
      state.chars.every((c) => c.status === "correct")
    );
  }

  function handleBackspace() {
    if (state.finished) return;             // typing is locked once a session is complete
    if (state.pointer === 0) return;
    if (state.startTime === null) return; // nothing typed yet, nothing to undo

    state.pointer--;
    const slot = state.chars[state.pointer];
    slot.status = "pending";
    slot.el.classList.remove("correct", "incorrect");

    state.backspaces++;
    state.score = Math.max(0, state.score + SCORE.BACKSPACE);

    updateCaret(state.pointer);
    updateHUD();
  }

  /* ----------------------------------------------------------------------
   * 7. TIMER / STOPWATCH
   *
   * There is no countdown. The stopwatch starts the millisecond the
   * first character is typed (state.startTime = Date.now()) and ticks
   * upward on a 100ms interval purely for the on-screen display. All
   * final metrics are computed from the *actual* elapsed millisecond
   * delta at finish time, not from the tick count, so accuracy of WPM
   * never depends on interval drift.
   * -------------------------------------------------------------------- */

  function startTimer() {
    state.startTime = Date.now();
    state.timerHandle = setInterval(tick, 100);
  }

  function stopTimer() {
    if (state.timerHandle) clearInterval(state.timerHandle);
    state.timerHandle = null;
  }

  function tick() {
    // TIMED CHALLENGE — the session is bounded by the clock, not by the
    // text running out, so the tick itself is what fires the finish the
    // instant the countdown reaches zero.
    if (state.timedActive && state.startTime !== null && !state.finished) {
      const remainingMs = state.timedDuration * 1000 - elapsedMs();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      if (remainingSec <= 5 && remainingSec !== state.lastCountdownSec) {
        state.lastCountdownSec = remainingSec;
        if (remainingSec > 0) playCountdownSound();
      }
      if (remainingMs <= 0) {
        updateHUD();
        finishSet();
        return;
      }
    }
    updateHUD();
  }

  function elapsedMs() {
    if (state.startTime === null) return 0;
    return Date.now() - state.startTime;
  }

  /* ----------------------------------------------------------------------
   * 8. METRICS
   *
   *   WPM  (net)  = (correctKeystrokes / 5) / elapsedMinutes
   *                 — the industry-standard "5 chars = 1 word" measure,
   *                   counting only characters that were right.
   *   RPM  (raw)  = ((correct + incorrect + backspaces) / 5) / elapsedMinutes
   *                 — throughput including every action you made, so it
   *                   reads high if you're fast-but-sloppy and roughly
   *                   equals WPM if you're clean.
   *   Accuracy    = correctKeystrokes / (correctKeystrokes + incorrectKeystrokes)
   * -------------------------------------------------------------------- */

  function computeMetrics() {
    const ms = elapsedMs();
    const minutes = Math.max(ms / 60000, 1 / 600); // floor at 0.1s to avoid /0 spikes
    const wpm = Math.round((state.correctKeystrokes / 5) / minutes);
    const totalActions = state.correctKeystrokes + state.incorrectKeystrokes + state.backspaces;
    const rpm = Math.round((totalActions / 5) / minutes);
    const judged = state.correctKeystrokes + state.incorrectKeystrokes;
    const accuracy = judged === 0 ? 100 : Math.round((state.correctKeystrokes / judged) * 100);
    return { ms, wpm, rpm, accuracy };
  }

  function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const s = String(totalSeconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function updateHUD() {
    const { ms, wpm, rpm, accuracy } = computeMetrics();
    if (wpm > state.highWpm) state.highWpm = wpm;

    // Reactive UI: Interface color and energy state shifts dynamically with WPM
    // < 30 WPM: Cyan/Blue (default)
    // 30 - 60 WPM: Cyber Gold Glow
    // 60 - 90 WPM: Plasma Orange Energy
    // 90+ WPM: Hyper Overdrive Mode
    document.body.classList.toggle("wpm-tier-gold", wpm >= 30 && wpm < 60);
    document.body.classList.toggle("wpm-tier-orange", wpm >= 60 && wpm < 90);
    document.body.classList.toggle("wpm-tier-hyper", wpm >= 90);
    currentLiveWpm = wpm;

    if (state.timedActive) {
      const remainingMs = Math.max(0, state.timedDuration * 1000 - ms);
      el.statTime.textContent = state.startTime === null ? formatTime(state.timedDuration * 1000) : formatTime(remainingMs);
    } else {
      el.statTime.textContent = formatTime(ms);
    }
    el.statWpm.textContent = wpm;
    el.statRpm.textContent = rpm;
    el.statAcc.textContent = `${accuracy}%`;
    el.statScore.textContent = state.score;
    el.statHighWpm.textContent = state.highWpm;
    el.statErrors.textContent = state.incorrectKeystrokes;
    el.statCharsTyped.textContent = Math.min(state.pointer, state.chars.length);
    el.statCharsRemaining.textContent = Math.max(0, state.chars.length - state.pointer);
  }

  /* ----------------------------------------------------------------------
   * 9. FINISH / RESULTS
   * -------------------------------------------------------------------- */

  // 0-3 star rating purely from accuracy.
  function starsForAccuracy(accuracy) {
    if (accuracy >= 98) return 3;
    if (accuracy >= 90) return 2;
    if (accuracy >= 75) return 1;
    return 0;
  }

  function praiseForStars(stars) {
    switch (stars) {
      case 3: return "Excellent Typing!";
      case 2: return "Great Typing!";
      case 1: return "Nice Effort!";
      default: return "Keep Practicing!";
    }
  }

  // Animates a number counting up from 0 to `target`, purely as a
  // visual flourish on top of the CSS transitions used everywhere else.
  function animateNumber(targetEl, target, suffix = "", duration = 500) {
    const startTime = performance.now();
    function step(now) {
      const p = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
      targetEl.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // Respects the "Result Animation" setting: counts up when enabled,
  // otherwise sets the final value immediately.
  function setStatValue(targetEl, target, suffix = "") {
    if (settings.resultAnim) {
      animateNumber(targetEl, target, suffix);
    } else {
      targetEl.textContent = target + suffix;
    }
  }

  function showOverlay() {
    el.overlay.classList.remove("hidden");
    void el.overlay.offsetWidth; // force reflow so "visible" triggers a transition, not a snap
    requestAnimationFrame(() => el.overlay.classList.add("visible"));
  }

  function hideOverlay() {
    el.overlay.classList.remove("visible");
    setTimeout(() => el.overlay.classList.add("hidden"), 280); // matches CSS transition duration
  }

  function showSettingsOverlay() {
    el.settingsOverlay.classList.remove("hidden");
    void el.settingsOverlay.offsetWidth;
    requestAnimationFrame(() => el.settingsOverlay.classList.add("visible"));
  }

  function hideSettingsOverlay() {
    el.settingsOverlay.classList.remove("visible");
    setTimeout(() => el.settingsOverlay.classList.add("hidden"), 280);
  }

  function applySettingsToUI() {
    el.setTypingSound.checked = settings.typingSound;
    el.setErrorSound.checked = settings.errorSound;
    el.setResultSound.checked = settings.resultSound;
    el.setVolume.value = Math.round(settings.volume * 100);
    el.setCursorAnim.checked = settings.cursorAnim;
    el.setResultAnim.checked = settings.resultAnim;
  }

  function finishSet() {
    if (state.finished) return; // never finish twice
    state.finished = true;
    stopTimer();

    const { ms, wpm, rpm, accuracy } = computeMetrics();
    const stars = starsForAccuracy(accuracy);

    // FEATURE 2 — COIN SYSTEM. Capture the record BEFORE saveBestWpm()
    // overwrites it, so "beat previous Best WPM" can actually be judged
    // against the prior value instead of the one we're about to store.
    const prevBest = Number(localStorage.getItem(bestKey()) || 0);

    // Best WPM must reflect this session's result immediately if it's a
    // new record, so the record is saved BEFORE the overlay reads it back.
    saveBestWpm(wpm);
    const best = Number(localStorage.getItem(bestKey()) || wpm);

    let coinsEarned = 1;                     // complete a typing session
    if (accuracy > 95) coinsEarned += 2;      // accuracy above 95%
    if (prevBest > 0 && wpm > prevBest) coinsEarned += 3; // beat previous best WPM
    addCoins(coinsEarned);

    el.aiCompareBlock.classList.add("hidden");
    el.resultsIcon.textContent = "🏆";
    el.resultsTitle.textContent = "Session Complete";
    el.resultsSub.textContent = `${praiseForStars(stars)} ${wpm} WPM at ${accuracy}% accuracy. +${coinsEarned} coin${coinsEarned === 1 ? "" : "s"} earned!`;
    el.resTime.textContent = formatTime(ms); // mm:ss — displayed directly, not counted up

    setStatValue(el.resWpm, wpm);
    setStatValue(el.resRpm, rpm);
    setStatValue(el.resAcc, accuracy, "%");
    setStatValue(el.resScore, state.score);
    setStatValue(el.resErrors, state.incorrectKeystrokes);
    setStatValue(el.resBest, best);
    setStatValue(el.resTotalChars, state.chars.length);
    setStatValue(el.resCorrectChars, state.correctKeystrokes);
    setStatValue(el.resIncorrectChars, state.incorrectKeystrokes);
    setStatValue(el.resMissedChars, state.missedCount);

    [...el.starsRow.children].forEach((starEl, i) => {
      starEl.classList.toggle("filled", i < stars);
    });

    updateHUD();
    showOverlay();
    playResultSound();
  }

  function bestKey() {
    return `arisetyper_best_${state.mode}_${state.submode || "paragraph"}`;
  }

  function saveBestWpm(wpm) {
    const key = bestKey();
    const prev = Number(localStorage.getItem(key) || 0);
    if (wpm > prev) localStorage.setItem(key, String(wpm));
    refreshBestWpm();
  }

  function refreshBestWpm() {
    const best = localStorage.getItem(bestKey());
    el.bestWpm.textContent = best ? best : "—";
  }

  /* ----------------------------------------------------------------------
   * 10. MODE / SUB-OPTION SWITCHING
   * -------------------------------------------------------------------- */

  function renderSubbar() {
    const cfg = MODE_CONFIG[state.mode];
    el.subbar.innerHTML = "";

    if (!cfg.subbar) {
      el.subbar.classList.add("hidden");
      return;
    }
    el.subbar.classList.remove("hidden");

    Object.entries(cfg.options).forEach(([key, opt]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "subopt" + (key === state.submode ? " active" : "");
      btn.textContent = opt.label;
      btn.dataset.submode = key;
      btn.addEventListener("click", () => {
        state.submode = key;
        renderSubbar();
        renderLengthBar();
        // ARISE AI TYPER — the subbar only picks the AI's difficulty here;
        // text is generated by startAiChallenge() when Start is pressed.
        if (state.mode === "ai") {
          updateAiStartButton();
        } else {
          loadCurrentSet();
        }
      });
      el.subbar.appendChild(btn);
    });
  }

  function switchMode(mode) {
    // Leaving Arise AI Typer (or switching between any modes) always
    // tears down the AI's simulation loop so it never keeps racing in
    // the background after the player has moved on.
    stopAiEngine();

    state.mode = mode;
    const cfg = MODE_CONFIG[mode];
    state.submode = cfg.default;
    state.timedActive = mode === "timed";

    // tabs
    [...el.tabs.children].forEach((t) => t.classList.toggle("active", t.dataset.mode === mode));

    // loader panel visibility
    el.loaderPanel.classList.toggle("visible", cfg.loader);

    // Game Mode vs Standard Trainer UI
    const gameSection = document.getElementById("gameSection");
    const subbarWrap = document.querySelector(".subbar-wrap");
    const hudWrap = document.querySelector(".hud-wrap");
    const isGameMode = mode === "game";

    if (gameSection) gameSection.classList.toggle("hidden", !isGameMode);
    if (subbarWrap) subbarWrap.classList.toggle("hidden", isGameMode);
    if (hudWrap) hudWrap.classList.toggle("hidden", isGameMode);
    if (el.stage) el.stage.classList.toggle("hidden", isGameMode);

    if (isGameMode) {
      if (window.GameManager) {
        window.GameManager.showView("arena");
      }
      return;
    }

    // FEATURE 3 — dual-panel layout only applies to Arise AI Typer.
    el.stage.classList.toggle("ai-active", mode === "ai");
    el.aiPanelWrap.classList.toggle("hidden", mode !== "ai");

    renderSubbar();
    renderLengthBar();

    if (mode === "ai") {
      el.aiCompareBlock.classList.add("hidden");
      renderAiText("");
      renderText("Choose a difficulty above, then press Start to race Arise AI.");
      updateAiStartButton();
      return;
    }

    if (cfg.loader) {
      loadSavedParagraph();
      // Render whatever paragraph is currently in the textarea (or an
      // empty-state message) rather than auto-generating a drill.
      const text = sanitizeParagraph(el.paragraphInput.value);
      renderText(text.length ? text : "Paste tonight's paragraph above and press Load paragraph to begin.");
    } else {
      loadCurrentSet();
    }
  }

  // FEATURE 3 / 4 — decides how many raw characters to generate:
  //   - "random" sub-options always use the exact Custom Length count.
  //   - every other sub-option uses the mode's base "one lap" length
  //     (26 for letters, 10 for numbers, SYMBOLS.length for symbols)
  //     multiplied by the chosen Practice Length (1x-5x).
  function getGenLength() {
    if (state.mode === "timed") return TIMED_POOL_LENGTH;
    if (state.submode === "random") return state.customLength;
    const base = BASE_LENGTH[state.mode] || 26;
    return base * state.practiceMultiplier;
  }

  function loadCurrentSet() {
    const cfg = MODE_CONFIG[state.mode];
    if (cfg.loader) return; // paragraph mode is driven by the Load button instead
    if (state.mode === "ai") {
      resetAiMode();
      return;
    }
    const length = getGenLength();
    const raw = cfg.options[state.submode].gen(length);
    renderText(chunkGroups(raw));
  }

  // Shows the Practice Length selector for ordinary sub-options and
  // swaps to the Custom Length selector when "random" is active, since
  // random drills are sized by exact character count instead of laps.
  function renderLengthBar() {
    const cfg = MODE_CONFIG[state.mode];

    // FEATURE 1 — Timed Challenge swaps the practice-length selector for
    // the timer-duration selector entirely.
    if (state.mode === "timed") {
      el.lengthbarWrap.classList.add("hidden");
      renderTimerBar();
      return;
    }
    el.timerbarWrap.classList.add("hidden");

    if (!cfg.subbar) {
      el.lengthbarWrap.classList.add("hidden");
      return;
    }
    el.lengthbarWrap.classList.remove("hidden");
    const isRandom = state.submode === "random";
    el.customLengthGroup.classList.toggle("hidden", !isRandom);
    el.practiceLengthGroup.classList.toggle("hidden", isRandom);
  }

  // FEATURE 1 — builds the duration buttons (30s/60s/...) for whichever
  // difficulty is currently selected in the subbar, since each difficulty
  // offers a different set of available timer lengths.
  function renderTimerBar() {
    el.timerbarWrap.classList.remove("hidden");
    const durations = TIMED_DURATIONS[state.submode] || TIMED_DURATIONS.easy;
    if (!durations.includes(state.timedDuration)) {
      state.timedDuration = durations[0];
    }

    el.timerbarOptions.innerHTML = "";
    durations.forEach((sec) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lenopt" + (sec === state.timedDuration ? " active" : "");
      btn.textContent = `${sec}s`;
      btn.dataset.sec = String(sec);
      btn.addEventListener("click", () => {
        state.timedDuration = sec;
        [...el.timerbarOptions.children].forEach((b) => b.classList.toggle("active", b === btn));
        loadCurrentSet();
      });
      el.timerbarOptions.appendChild(btn);
    });
  }

  /* ----------------------------------------------------------------------
   * 11. CUSTOM PARAGRAPH INJECTION
   *
   * "Injection" here means: take whatever free-form text the user
   * pasted into the textarea, sanitize whitespace, and pipe it through
   * the exact same renderText() pre-rendering pass that every other
   * mode uses — one character per <span>, one flat pointer array. From
   * the engine's point of view a pasted article and a random letter
   * drill are identical once they're inside state.chars.
   * -------------------------------------------------------------------- */

  const PARAGRAPH_KEY = "arisetyper_paragraph";

  function loadSavedParagraph() {
    const saved = localStorage.getItem(PARAGRAPH_KEY);
    if (saved && !el.paragraphInput.value) {
      el.paragraphInput.value = saved;
      el.loaderHint.textContent = "Loaded last saved paragraph.";
    }
  }

  function loadParagraph() {
    const text = sanitizeParagraph(el.paragraphInput.value);
    if (!text) {
      el.loaderHint.textContent = "Paste some text first — an article, notes, anything.";
      return;
    }
    localStorage.setItem(PARAGRAPH_KEY, el.paragraphInput.value);
    el.loaderHint.textContent = `Loaded — ${text.length} characters.`;
    renderText(text);
    el.textViewport.focus();
  }

  function clearSavedParagraph() {
    localStorage.removeItem(PARAGRAPH_KEY);
    el.paragraphInput.value = "";
    el.loaderHint.textContent = "Saved paragraph cleared.";
  }

  /* ----------------------------------------------------------------------
   * 11b. ARISE AI TYPER (FEATURE 3)
   *
   * The player types the shared paragraph in the normal engine (left
   * panel, state.chars) exactly as in every other mode — nothing about
   * that engine changes. The AI is a second, fully independent
   * simulation: its own pointer, its own recursive setTimeout loop, and
   * its own read-only render into the right-hand panel. Neither side
   * ever touches the other's data, so the AI can't affect typing
   * performance and the player's keystroke loop stays untouched.
   * -------------------------------------------------------------------- */

  // Builds a readable random "paragraph" out of common words — the same
  // generator the player and the AI both race through.
  function genAiParagraph(wordCount = 45) {
    const words = [];
    for (let i = 0; i < wordCount; i++) words.push(pickRandom(AI_WORD_POOL));
    return words.join(" ");
  }

  // Pre-renders the shared text into the AI's own read-only panel —
  // mirrors renderText()'s word/char span structure but never accepts
  // input, only ever gets its classes flipped by aiStep().
  function renderAiText(text) {
    el.aiTrack.innerHTML = "";
    aiState.chars = [];

    const words = text.length ? text.split(" ") : [];
    const frag = document.createDocumentFragment();

    words.forEach((word, wIndex) => {
      if (word.length > 0) {
        const wordSpan = document.createElement("span");
        wordSpan.className = "word";
        for (let i = 0; i < word.length; i++) {
          const charSpan = document.createElement("span");
          charSpan.className = "char";
          charSpan.textContent = word[i];
          wordSpan.appendChild(charSpan);
          aiState.chars.push({ ch: word[i], el: charSpan });
        }
        frag.appendChild(wordSpan);
      }
      if (wIndex < words.length - 1) {
        const spaceSpan = document.createElement("span");
        spaceSpan.className = "char space";
        spaceSpan.textContent = " ";
        frag.appendChild(spaceSpan);
        aiState.chars.push({ ch: " ", el: spaceSpan });
      }
    });

    el.aiTrack.appendChild(frag);
  }

  // Enables/disables the Start button and shows the "need a coin" hint —
  // called on every coin change and every AI-mode difficulty pick.
  function updateAiStartButton() {
    if (!el.aiStartBtn) return;
    const enough = coins >= 1;
    el.aiStartBtn.disabled = !enough || aiState.active;
    el.aiCoinHint.textContent = enough ? "" : "You need at least 1 coin.";
  }

  // Tears down the AI's simulation loop without touching the player's
  // engine — safe to call any time (mode switches, new races, etc).
  function stopAiEngine() {
    if (aiState.stepHandle) clearTimeout(aiState.stepHandle);
    if (aiState.hudHandle) clearInterval(aiState.hudHandle);
    aiState.stepHandle = null;
    aiState.hudHandle = null;
    aiState.active = false;
  }

  function updateAiLiveStats() {
    if (aiState.startTime === null) return;
    const minutes = Math.max((Date.now() - aiState.startTime) / 60000, 1 / 600);
    const wpm = Math.round((aiState.correct / 5) / minutes);
    el.aiAiWpmLive.textContent = wpm;
  }

  // Recursive setTimeout (rather than setInterval) so each character can
  // have its own randomized delay — including the occasional pause —
  // without ever drifting out of sync or piling up ticks.
  function aiStep() {
    if (!aiState.active) return;

    if (aiState.pointer >= aiState.chars.length) {
      finishAiRace("ai");
      return;
    }

    const cfg = AI_DIFFICULTY_CONFIG[aiState.difficulty] || AI_DIFFICULTY_CONFIG.easy;
    let delay = 60000 / (aiState.targetWpm * 5);
    delay *= 0.8 + Math.random() * 0.4; // small per-character jitter
    if (Math.random() < cfg.pauseChance) {
      delay += cfg.pauseMs[0] + Math.random() * (cfg.pauseMs[1] - cfg.pauseMs[0]);
    }

    aiState.stepHandle = setTimeout(() => {
      if (!aiState.active) return;
      const idx = aiState.pointer;
      const charObj = aiState.chars[idx];
      const isMistake = Math.random() < cfg.mistakeRate;

      if (isMistake) {
        aiState.incorrect++;
      } else {
        aiState.correct++;
      }
      charObj.el.classList.remove("current");
      charObj.el.classList.add("typed");

      aiState.pointer++;
      if (aiState.pointer < aiState.chars.length) {
        const nextEl = aiState.chars[aiState.pointer].el;
        nextEl.classList.add("current");
        nextEl.scrollIntoView({ block: "nearest", inline: "nearest" });
      }

      aiStep();
    }, delay);
  }

  function resetAiMode() {
    stopAiEngine();
    aiState.finished = false;
    aiState.active = false;
    state.finished = false;
    stopTimer();
    el.aiCompareBlock.classList.add("hidden");
    renderAiText("");
    renderText("Choose a difficulty above, then press Start to race Arise AI.");
    updateAiStartButton();
  }

  // Spends 1 coin, generates a fresh shared paragraph based on chosen practice length, and starts both
  // the player's normal engine (via renderText) and the AI's simulation
  // loop at the same instant.
  function startAiChallenge() {
    if (aiState.active) return;
    if (!spendCoin()) return;

    aiState.difficulty = state.submode;
    const cfg = AI_DIFFICULTY_CONFIG[aiState.difficulty] || AI_DIFFICULTY_CONFIG.easy;
    aiState.targetWpm = cfg.minWpm + Math.random() * (cfg.maxWpm - cfg.minWpm);
    aiState.correct = 0;
    aiState.incorrect = 0;
    aiState.pointer = 0;
    aiState.finished = false;
    aiState.active = true;

    // Calculate word count dynamically from practice length / custom length multiplier
    const wordCount = Math.max(8, Math.round(getGenLength() / 5));
    const text = genAiParagraph(wordCount);
    renderText(text);      // player's normal engine, left panel
    renderAiText(text);    // AI's mirrored read-only panel, right side

    el.aiCompareBlock.classList.add("hidden");
    updateAiStartButton();

    aiState.startTime = Date.now();
    if (aiState.chars.length) aiState.chars[0].el.classList.add("current");

    playStartSound();
    aiState.hudHandle = setInterval(updateAiLiveStats, 200);
    aiStep();
    el.textViewport.focus();
  }

  // Ends the race — called the instant either side (player or AI)
  // finishes the shared paragraph first. Freezes the player's engine via
  // state.finished, stops the AI loop, and shows the results overlay
  // with a full side-by-side comparison plus a random win/roast message.
  function finishAiRace(winnerSide) {
    if (aiState.finished) return;
    aiState.finished = true;
    stopAiEngine();

    state.finished = true;
    stopTimer();

    const playerMetrics = computeMetrics();
    const aiMinutes = Math.max((Date.now() - aiState.startTime) / 60000, 1 / 600);
    const aiWpm = Math.round((aiState.correct / 5) / aiMinutes);
    const aiJudged = aiState.correct + aiState.incorrect;
    const aiAccuracy = aiJudged === 0 ? 100 : Math.round((aiState.correct / aiJudged) * 100);

    const playerWon = winnerSide === "player";
    const coinsEarned = playerWon ? 2 : 0;
    if (coinsEarned > 0) addCoins(coinsEarned);

    el.resultsIcon.textContent = playerWon ? "🏆" : "🤖";
    el.resultsTitle.textContent = playerWon ? "You Beat Arise AI!" : "Arise AI Wins";
    el.resultsSub.textContent = `${playerMetrics.wpm} WPM at ${playerMetrics.accuracy}% accuracy.`;
    el.resTime.textContent = formatTime(playerMetrics.ms);

    setStatValue(el.resWpm, playerMetrics.wpm);
    setStatValue(el.resRpm, playerMetrics.rpm);
    setStatValue(el.resAcc, playerMetrics.accuracy, "%");
    setStatValue(el.resScore, state.score);
    setStatValue(el.resErrors, state.incorrectKeystrokes);
    setStatValue(el.resBest, Number(localStorage.getItem(bestKey()) || playerMetrics.wpm));
    setStatValue(el.resTotalChars, state.chars.length);
    setStatValue(el.resCorrectChars, state.correctKeystrokes);
    setStatValue(el.resIncorrectChars, state.incorrectKeystrokes);
    setStatValue(el.resMissedChars, state.missedCount);

    const stars = starsForAccuracy(playerMetrics.accuracy);
    [...el.starsRow.children].forEach((starEl, i) => starEl.classList.toggle("filled", i < stars));

    el.aiCompareBlock.classList.remove("hidden");
    el.aiCmpPlayerWpm.textContent = playerMetrics.wpm;
    el.aiCmpPlayerAcc.textContent = playerMetrics.accuracy;
    el.aiCmpPlayerErr.textContent = state.incorrectKeystrokes;
    el.aiCmpAiWpm.textContent = aiWpm;
    el.aiCmpAiAcc.textContent = aiAccuracy;
    el.aiCmpAiErr.textContent = aiState.incorrect;
    el.aiCompareMessage.textContent = playerWon ? pickRandom(PLAYER_WIN_MESSAGES) : pickRandom(AI_ROASTS);
    el.aiCompareCoins.textContent = coinsEarned > 0 ? `+${coinsEarned} coins earned!` : "No coins earned this time.";

    updateHUD();
    showOverlay();
    if (playerWon) playVictorySound(); else playDefeatSound();
    updateAiStartButton();
  }

  /* ----------------------------------------------------------------------
   * 12. WIRING
   * -------------------------------------------------------------------- */

  el.tabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab");
    if (!btn) return;
    switchMode(btn.dataset.mode);
  });

  el.restartBtn.addEventListener("click", loadCurrentSet);

  // FEATURE 7 — RESULT BUTTONS
  // Practice Again: immediately generate another exercise in the same mode.
  el.nextSetBtn.addEventListener("click", () => {
    hideOverlay();
    if (state.mode === "ai") {
      resetAiMode();
    } else {
      loadCurrentSet();
      el.textViewport.focus();
    }
  });

  // Change Mode: just close the overlay so the mode tabs / sub-options /
  // length selectors are free to interact with — it does NOT force a
  // specific mode, it returns control to mode selection.
  el.backToModesBtn.addEventListener("click", () => {
    hideOverlay();
    if (state.mode === "ai") {
      resetAiMode();
    }
  });

  // Close: dismiss the overlay and hand focus straight back to the
  // typing viewport, leaving the current mode/text exactly as it was.
  el.closeResultsBtn.addEventListener("click", () => {
    hideOverlay();
    if (state.mode === "ai") {
      resetAiMode();
    } else {
      el.textViewport.focus();
    }
  });

  // Dismiss overlay when clicking backdrop outside results card
  el.overlay.addEventListener("click", (e) => {
    if (e.target === el.overlay) {
      hideOverlay();
      if (state.mode === "ai") {
        resetAiMode();
      } else {
        el.textViewport.focus();
      }
    }
  });

  el.loadParagraphBtn.addEventListener("click", loadParagraph);
  el.clearParagraphBtn.addEventListener("click", clearSavedParagraph);

  /* ---------------- FEATURE 3 / 4 — length selector wiring ---------------- */

  el.practiceLengthOptions.addEventListener("click", (e) => {
    const btn = e.target.closest(".lenopt");
    if (!btn) return;
    state.practiceMultiplier = Number(btn.dataset.mult);
    [...el.practiceLengthOptions.children].forEach((b) => b.classList.toggle("active", b === btn));
    loadCurrentSet();
  });

  el.customLengthOptions.addEventListener("click", (e) => {
    const btn = e.target.closest(".lenopt");
    if (!btn) return;
    state.customLength = Number(btn.dataset.len);
    [...el.customLengthOptions.children].forEach((b) => b.classList.toggle("active", b === btn));
    loadCurrentSet();
  });

  /* ---------------- FEATURE 5 / 6 — settings panel wiring ---------------- */

  el.settingsBtn.addEventListener("click", () => {
    applySettingsToUI();
    showSettingsOverlay();
  });

  el.closeSettingsBtn.addEventListener("click", hideSettingsOverlay);

  el.setTypingSound.addEventListener("change", () => {
    settings.typingSound = el.setTypingSound.checked;
    saveSettings();
  });
  el.setErrorSound.addEventListener("change", () => {
    settings.errorSound = el.setErrorSound.checked;
    saveSettings();
  });
  el.setResultSound.addEventListener("change", () => {
    settings.resultSound = el.setResultSound.checked;
    saveSettings();
  });
  el.setVolume.addEventListener("input", () => {
    settings.volume = Number(el.setVolume.value) / 100;
    saveSettings();
  });
  el.setCursorAnim.addEventListener("change", () => {
    settings.cursorAnim = el.setCursorAnim.checked;
    saveSettings();
    applyAnimationSettings();
  });
  el.setResultAnim.addEventListener("change", () => {
    settings.resultAnim = el.setResultAnim.checked;
    saveSettings();
  });

  /* ---------------- FEATURE 3 — Arise AI Typer wiring ---------------- */
  el.aiStartBtn.addEventListener("click", startAiChallenge);

  el.resetBestBtn.addEventListener("click", () => {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("arisetyper_best_"))
      .forEach((k) => localStorage.removeItem(k));
    refreshBestWpm();
  });

  el.textViewport.addEventListener("focus", () => el.focusHint.classList.remove("visible"));
  el.textViewport.addEventListener("blur", () => el.focusHint.classList.add("visible"));
  el.textViewport.addEventListener("click", () => el.textViewport.focus());

  window.addEventListener("keydown", handleKeyDown);

  // Word-wrap points can shift when the viewport is resized, so the
  // whole line map is recomputed rather than just repositioning the
  // caret in place.
  let resizeHandle = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeHandle);
    resizeHandle = setTimeout(() => {
      computeLines();
      updateCaret(state.pointer);
    }, 100);
  });

  /* ----------------------------------------------------------------------
   * 12b. BACKGROUND PARTICLE CANVAS (Speed-reactive depth grid)
   * -------------------------------------------------------------------- */
  function initAppBgCanvas() {
    const bgCanvas = document.getElementById("appBgCanvas");
    if (!bgCanvas) return;
    const bgCtx = bgCanvas.getContext("2d");
    let bgParticles = [];

    function resizeBg() {
      bgCanvas.width = window.innerWidth * devicePixelRatio;
      bgCanvas.height = window.innerHeight * devicePixelRatio;
      bgCanvas.style.width = window.innerWidth + "px";
      bgCanvas.style.height = window.innerHeight + "px";
      bgCtx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    }

    function createBgParticles() {
      const count = window.innerWidth < 700 ? 30 : 65;
      bgParticles = Array.from({ length: count }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.8 + 0.4,
        baseSpeed: Math.random() * 0.35 + 0.08,
        drift: (Math.random() - 0.5) * 0.18,
        alpha: Math.random() * 0.5 + 0.15,
      }));
    }

    function renderBg() {
      bgCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Speed boost factor based on current WPM
      const speedMult = 1 + Math.min(currentLiveWpm / 35, 3.5);

      for (const p of bgParticles) {
        p.y -= p.baseSpeed * speedMult;
        p.x += p.drift;

        if (p.y < -10) { p.y = window.innerHeight + 10; p.x = Math.random() * window.innerWidth; }
        if (p.x < -10) p.x = window.innerWidth + 10;
        if (p.x > window.innerWidth + 10) p.x = -10;

        bgCtx.beginPath();
        bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);

        let colorStr = "rgba(0, 243, 255, ";
        if (currentLiveWpm >= 90) colorStr = "rgba(255, 42, 109, ";
        else if (currentLiveWpm >= 60) colorStr = "rgba(255, 102, 0, ";
        else if (currentLiveWpm >= 30) colorStr = "rgba(255, 183, 0, ";

        bgCtx.fillStyle = `${colorStr}${p.alpha})`;
        bgCtx.shadowBlur = currentLiveWpm >= 60 ? 10 : 5;
        bgCtx.shadowColor = `${colorStr}0.7)`;
        bgCtx.fill();
      }

      requestAnimationFrame(renderBg);
    }

    window.addEventListener("resize", () => {
      resizeBg();
      createBgParticles();
    });

    resizeBg();
    createBgParticles();
    renderBg();
  }

  /* ----------------------------------------------------------------------
   * 13. INIT
   * -------------------------------------------------------------------- */

  initAppBgCanvas();
  applyAnimationSettings();
  refreshCoinsUI();
  switchMode("letters");
  el.textViewport.focus();
})();
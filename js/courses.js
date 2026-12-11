import { COURSE_UNITS, TYPING_COURSES, generateLessonDrill } from './curriculum.js';
import { emitFunnyError, resetErrorStreak } from './funnyErrors.js';
import { playErrorSound, playResultSound, playStartSound, playTypingSound } from './sound.js';
import { escapeHtml, loadCourseProgress, recordKeyAttempt, saveLessonResult } from './storage.js';

const FINGER_META = {
  l_pinky: { name: 'Left Pinky', cls: 'f-pinky', dot: '#fb7185' },
  l_ring: { name: 'Left Ring', cls: 'f-ring', dot: '#fbbf24' },
  l_middle: { name: 'Left Middle', cls: 'f-middle', dot: '#34d399' },
  l_index: { name: 'Left Index', cls: 'f-index-l', dot: '#22d3ee' },
  thumbs: { name: 'Thumb (Spacebar)', cls: 'f-thumbs', dot: '#cbd5e1' },
  r_index: { name: 'Right Index', cls: 'f-index-r', dot: '#38bdf8' },
  r_middle: { name: 'Right Middle', cls: 'f-middle', dot: '#34d399' },
  r_ring: { name: 'Right Ring', cls: 'f-ring', dot: '#fbbf24' },
  r_pinky: { name: 'Right Pinky', cls: 'f-pinky', dot: '#fb7185' },
};

const VISUAL_KEYBOARD = [
  [
    { key: '1', label: '1', finger: 'l_pinky' },
    { key: '2', label: '2', finger: 'l_ring' },
    { key: '3', label: '3', finger: 'l_middle' },
    { key: '4', label: '4', finger: 'l_index' },
    { key: '5', label: '5', finger: 'l_index' },
    { key: '6', label: '6', finger: 'r_index' },
    { key: '7', label: '7', finger: 'r_index' },
    { key: '8', label: '8', finger: 'r_middle' },
    { key: '9', label: '9', finger: 'r_ring' },
    { key: '0', label: '0', finger: 'r_pinky' },
  ],
  [
    { key: 'q', label: 'Q', finger: 'l_pinky' },
    { key: 'w', label: 'W', finger: 'l_ring' },
    { key: 'e', label: 'E', finger: 'l_middle' },
    { key: 'r', label: 'R', finger: 'l_index' },
    { key: 't', label: 'T', finger: 'l_index' },
    { key: 'y', label: 'Y', finger: 'r_index' },
    { key: 'u', label: 'U', finger: 'r_index' },
    { key: 'i', label: 'I', finger: 'r_middle' },
    { key: 'o', label: 'O', finger: 'r_ring' },
    { key: 'p', label: 'P', finger: 'r_pinky' },
  ],
  [
    { key: 'a', label: 'A', finger: 'l_pinky' },
    { key: 's', label: 'S', finger: 'l_ring' },
    { key: 'd', label: 'D', finger: 'l_middle' },
    { key: 'f', label: 'F', finger: 'l_index' },
    { key: 'g', label: 'G', finger: 'l_index' },
    { key: 'h', label: 'H', finger: 'r_index' },
    { key: 'j', label: 'J', finger: 'r_index' },
    { key: 'k', label: 'K', finger: 'r_middle' },
    { key: 'l', label: 'L', finger: 'r_ring' },
    { key: ';', label: ';', finger: 'r_pinky' },
  ],
  [
    { key: 'z', label: 'Z', finger: 'l_pinky' },
    { key: 'x', label: 'X', finger: 'l_ring' },
    { key: 'c', label: 'C', finger: 'l_middle' },
    { key: 'v', label: 'V', finger: 'l_index' },
    { key: 'b', label: 'B', finger: 'l_index' },
    { key: 'n', label: 'N', finger: 'r_index' },
    { key: 'm', label: 'M', finger: 'r_index' },
    { key: ',', label: ',', finger: 'r_middle' },
    { key: '.', label: '.', finger: 'r_ring' },
    { key: '/', label: '/', finger: 'r_pinky' },
  ],
  [{ key: ' ', label: 'Spacebar', finger: 'thumbs', wide: true }],
];

const KEY_FINGER_LOOKUP = {};
VISUAL_KEYBOARD.flat().forEach((k) => {
  KEY_FINGER_LOOKUP[k.key] = k.finger;
});

export function initCourses(app) {
  const root = document.getElementById('view-courses');
  let progress = loadCourseProgress();
  let unitFilter = 0;
  let activeLesson = null;
  let drillText = '';
  let stageBounds = { s1: 0, s2: 0 };
  let pointer = 0;
  let charStates = [];
  let wpm = 0;
  let accuracy = 100;
  let errors = 0;
  let wrongFlashKey = null;
  let summary = null;
  let metrics = { startTime: null, lastKeyAt: null, correct: 0, incorrect: 0, finished: false };
  let wpmTimer = null;

  let charEls = [];
  let keyEls = {};
  let mobileInputEl = null;

  function stopTimer() {
    if (wpmTimer !== null) {
      clearInterval(wpmTimer);
      wpmTimer = null;
    }
  }

  function getStats() {
    let completedCount = 0;
    let totalStars = 0;
    TYPING_COURSES.forEach((l) => {
      const p = progress[l.id];
      if (p?.completed) completedCount++;
      totalStars += p?.stars || 0;
    });
    const nextRecommended =
      TYPING_COURSES.find((l) => !progress[l.id]?.completed) || TYPING_COURSES[0];
    return {
      completedCount,
      totalLessons: TYPING_COURSES.length,
      totalStars,
      maxStars: TYPING_COURSES.length * 3,
      nextRecommended,
    };
  }

  function startLesson(lesson) {
    stopTimer();
    const drill = generateLessonDrill(lesson);
    activeLesson = lesson;
    drillText = drill.text;
    stageBounds = { s1: drill.stage1Length, s2: drill.stage2Length };
    charStates = new Array(drill.text.length).fill('pending');
    pointer = 0;
    wpm = 0;
    accuracy = 100;
    errors = 0;
    wrongFlashKey = null;
    summary = null;
    metrics = { startTime: null, lastKeyAt: null, correct: 0, incorrect: 0, finished: false };
    playStartSound();

    wpmTimer = window.setInterval(() => {
      if (metrics.startTime && !metrics.finished && app.getActivePage() === 'courses') {
        const mins = Math.max((Date.now() - metrics.startTime) / 60000, 1 / 600);
        wpm = Math.round(metrics.correct / 5 / mins);
        const wpmEl = root.querySelector('[data-course-wpm]');
        if (wpmEl) wpmEl.textContent = String(wpm);
      }
    }, 250);

    render();
    setTimeout(() => root.querySelector('[data-course-stage]')?.focus(), 40);
  }

  function finishLesson() {
    if (!activeLesson || metrics.finished) return;
    metrics.finished = true;
    stopTimer();

    const mins = Math.max((Date.now() - (metrics.startTime || Date.now())) / 60000, 1 / 600);
    const finalWpm = Math.round(metrics.correct / 5 / mins);
    const judged = metrics.correct + metrics.incorrect;
    const finalAcc = judged === 0 ? 100 : Math.round((metrics.correct / judged) * 100);
    const passed = finalAcc >= 80;
    const stars =
      finalAcc >= 95 && finalWpm >= activeLesson.targetWpm
        ? 3
        : finalAcc >= 90
          ? 2
          : passed
            ? 1
            : 0;

    const prevBestStars = progress[activeLesson.id]?.stars || 0;
    let coinsEarned = passed ? 1 : 0;
    if (stars === 3 && prevBestStars < 3) coinsEarned += 2;
    if (coinsEarned > 0) app.addCoins(coinsEarned);

    progress = saveLessonResult(activeLesson.id, finalWpm, finalAcc, stars);
    wpm = finalWpm;
    accuracy = finalAcc;
    summary = {
      wpm: finalWpm,
      accuracy: finalAcc,
      stars,
      coinsEarned,
      errors: metrics.incorrect,
      passed,
    };
    playResultSound();
    render();
  }

  function updateLiveStudioDom() {
    if (!activeLesson) return;

    const wpmEl = root.querySelector('[data-course-wpm]');
    const accEl = root.querySelector('[data-course-acc]');
    const errEl = root.querySelector('[data-course-err]');
    const pctEl = root.querySelector('[data-course-pct]');
    const barEl = root.querySelector('[data-course-bar]');
    if (wpmEl) wpmEl.textContent = String(wpm);
    if (accEl) accEl.textContent = `${accuracy}%`;
    if (errEl) errEl.textContent = String(errors);

    const pct = drillText.length > 0 ? Math.round((pointer / drillText.length) * 100) : 0;
    if (pctEl) pctEl.textContent = `${pct}% Complete`;
    if (barEl) barEl.style.width = `${pct}%`;

    const currentStage = pointer < stageBounds.s1 ? 1 : pointer < stageBounds.s2 ? 2 : 3;
    root.querySelectorAll('[data-stage-pill]').forEach((el) => {
      const st = Number(el.getAttribute('data-stage-pill'));
      el.classList.remove('is-active', 'is-done');
      if (currentStage === st) el.classList.add('is-active');
      else if (currentStage > st) el.classList.add('is-done');
    });

    const expectedChar = drillText[pointer] || '';
    const expectedLower = expectedChar === ' ' ? ' ' : expectedChar.toLowerCase();
    const needsShift =
      expectedChar.length === 1 &&
      expectedChar !== expectedChar.toLowerCase() &&
      expectedChar === expectedChar.toUpperCase();
    const fingerId = KEY_FINGER_LOOKUP[expectedLower] || 'thumbs';
    const fingerInfo = FINGER_META[fingerId];

    const dotEl = root.querySelector('[data-mentor-dot]');
    const mentorTextEl = root.querySelector('[data-mentor-text]');
    if (dotEl) dotEl.style.backgroundColor = fingerInfo.dot;
    if (mentorTextEl) {
      if (expectedChar) {
        const displayKey = expectedChar === ' ' ? 'SPACE' : escapeHtml(expectedChar);
        const shiftHtml = needsShift
          ? ' <span class="text-amber" style="font-weight:600;margin-left:0.35rem;">+ Shift</span>'
          : '';
        mentorTextEl.innerHTML = `Next Key: <strong class="font-mono-tabular text-accent">${displayKey}</strong>${shiftHtml} <span style="margin:0 0.4rem;color:#475569;">·</span> <strong class="text-white">${escapeHtml(fingerInfo.name)}</strong>`;
      } else {
        mentorTextEl.innerHTML = '<span class="text-emerald" style="font-weight:600;">Lesson Complete</span>';
      }
    }

    Object.entries(keyEls).forEach(([k, el]) => {
      el.classList.toggle('is-expected', expectedLower === k);
      el.classList.toggle('is-wrong', wrongFlashKey === k);
    });
  }

  function handleCharInput(typedChar) {
    if (!activeLesson || summary || metrics.finished || pointer >= drillText.length) return;
    if (metrics.startTime === null) metrics.startTime = Date.now();

    const expected = drillText[pointer];
    const isCorrect = typedChar === expected;
    const now = performance.now();
    const deltaMs = metrics.lastKeyAt !== null ? now - metrics.lastKeyAt : 260;
    metrics.lastKeyAt = now;
    recordKeyAttempt(expected, isCorrect, deltaMs);

    if (isCorrect) {
      metrics.correct++;
      resetErrorStreak();
      playTypingSound();
    } else {
      metrics.incorrect++;
      errors = metrics.incorrect;
      playErrorSound();
      emitFunnyError(expected, typedChar);
      const flashKey = typedChar === ' ' ? ' ' : typedChar.toLowerCase();
      wrongFlashKey = flashKey;
      window.setTimeout(() => {
        if (wrongFlashKey === flashKey) {
          wrongFlashKey = null;
          updateLiveStudioDom();
        }
      }, 220);
    }

    const judged = metrics.correct + metrics.incorrect;
    accuracy = judged === 0 ? 100 : Math.round((metrics.correct / judged) * 100);
    const mins = Math.max((Date.now() - metrics.startTime) / 60000, 1 / 600);
    wpm = Math.round(metrics.correct / 5 / mins);

    charStates[pointer] = isCorrect ? 'correct' : 'incorrect';
    if (charEls[pointer]) {
      charEls[pointer].className = isCorrect ? 'ch-correct' : 'ch-incorrect';
    }

    pointer += 1;
    if (charEls[pointer]) {
      charEls[pointer].className = 'ch-current';
    }

    if (pointer >= drillText.length) {
      finishLesson();
    } else {
      updateLiveStudioDom();
    }
  }

  function handleBackspace() {
    if (!activeLesson || summary || pointer <= 0) return;
    if (charEls[pointer]) charEls[pointer].className = 'ch-pending';
    pointer -= 1;
    charStates[pointer] = 'pending';
    if (charEls[pointer]) charEls[pointer].className = 'ch-current';
    updateLiveStudioDom();
  }

  window.addEventListener('keydown', (e) => {
    if (app.getActivePage() !== 'courses' || !activeLesson) return;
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
      startLesson(activeLesson);
      return;
    }
    if (summary) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      handleCharInput(e.key);
    }
  });

  function renderStudio() {
    const lesson = activeLesson;
    const expectedChar = drillText[pointer] || '';
    const expectedLower = expectedChar === ' ' ? ' ' : expectedChar.toLowerCase();
    const fingerId = KEY_FINGER_LOOKUP[expectedLower] || 'thumbs';
    const fingerInfo = FINGER_META[fingerId];
    const unlockedSet = new Set(lesson.unlockedKeys.map((k) => k.toLowerCase()));
    const newSet = new Set(lesson.newKeys.map((k) => k.toLowerCase()));
    const lessonIdx = TYPING_COURSES.findIndex((l) => l.id === lesson.id);
    const nextLesson =
      lessonIdx >= 0 && lessonIdx < TYPING_COURSES.length - 1
        ? TYPING_COURSES[lessonIdx + 1]
        : null;
    const pct = drillText.length > 0 ? Math.round((pointer / drillText.length) * 100) : 0;

    const keyboardRowsHtml = VISUAL_KEYBOARD.map((row, rIdx) => {
      const rowCls = rIdx === 1 ? 'r1' : rIdx === 2 ? 'r2' : rIdx === 3 ? 'r3' : '';
      const keysHtml = row
        .map((vk) => {
          const isNew = newSet.has(vk.key);
          const isUnlocked = unlockedSet.has(vk.key) || vk.key === ' ';
          const isBump = vk.key === 'f' || vk.key === 'j';
          const fMeta = FINGER_META[vk.finger];
          const classes = [
            'vkey',
            vk.wide ? 'is-wide' : '',
            isNew ? 'is-new' : isUnlocked ? fMeta.cls : 'is-locked',
          ]
            .filter(Boolean)
            .join(' ');
          return `
            <div class="${classes}" data-vkey="${escapeHtml(vk.key)}">
              <span>${escapeHtml(vk.label)}</span>
              ${isBump ? '<span class="home-bump" aria-hidden="true"></span>' : ''}
            </div>
          `;
        })
        .join('');
      return `<div class="kb-row ${rowCls}">${keysHtml}</div>`;
    }).join('');

    const summaryHtml = summary
      ? `
        <div class="modal-backdrop">
          <div class="modal-card modal-sm" style="text-align:center;">
            <div class="stars-row" style="justify-content:center;font-size:1.875rem;">
              ${[1, 2, 3].map((s) => `<span class="${s <= summary.stars ? 'star-on' : 'star-off'}">★</span>`).join('')}
            </div>
            <h2 style="margin-top:0.5rem;font-size:1.5rem;font-weight:700;color:#fff;">
              ${summary.passed ? `Lesson ${lesson.order} Complete` : 'Keep Practicing'}
            </h2>
            <p class="modal-body-text">
              ${
                summary.passed
                  ? `You hit ${summary.wpm} WPM at ${summary.accuracy}% accuracy.${
                      summary.coinsEarned > 0 ? ` +${summary.coinsEarned} coins earned!` : ''
                    }`
                  : 'Reach at least 80% accuracy to unlock your star rating for this key.'
              }
            </p>
            <div style="margin-top:1.25rem;display:grid;grid-template-columns:repeat(3,1fr);gap:0.75rem;">
              <div class="inset-card">
                <div class="font-mono-tabular text-accent" style="font-size:1.25rem;font-weight:700;">${summary.wpm}</div>
                <div style="font-size:0.75rem;color:var(--tpl-text-muted);">WPM</div>
              </div>
              <div class="inset-card">
                <div class="font-mono-tabular text-emerald" style="font-size:1.25rem;font-weight:700;">${summary.accuracy}%</div>
                <div style="font-size:0.75rem;color:var(--tpl-text-muted);">Accuracy</div>
              </div>
              <div class="inset-card">
                <div class="font-mono-tabular text-rose" style="font-size:1.25rem;font-weight:700;">${summary.errors}</div>
                <div style="font-size:0.75rem;color:var(--tpl-text-muted);">Errors</div>
              </div>
            </div>
            <div class="modal-actions is-centered">
              ${
                nextLesson
                  ? `<button type="button" id="course-next-btn" class="btn-primary">Next: ${escapeHtml(nextLesson.title)} →</button>`
                  : ''
              }
              <button type="button" id="course-retry-btn" class="btn-secondary btn-sm">Retry</button>
              <button type="button" id="course-map-btn" class="btn-secondary btn-sm">Course Map</button>
            </div>
          </div>
        </div>
      `
      : '';

    root.innerHTML = `
      <div class="container page-wrap ${!app.getSettings().cursorAnim ? 'no-cursor-anim' : ''}">
        <div class="page-header">
          <div>
            <button type="button" id="course-back-btn" class="back-link">
              ← All 28 Courses
            </button>
            <h1 style="font-size:1.5rem;">Lesson ${lesson.order}: ${escapeHtml(lesson.title)}</h1>
            <p style="font-size:0.75rem;">${escapeHtml(lesson.fingerTip)}</p>
          </div>
          <div class="header-stats font-mono-tabular">
            <span>WPM <strong class="text-accent" data-course-wpm>${wpm}</strong></span>
            <span>Accuracy <strong class="text-emerald" data-course-acc>${accuracy}%</strong></span>
            <span>Errors <strong class="text-rose" data-course-err>${errors}</strong></span>
            <button type="button" id="course-restart-btn" class="btn-secondary btn-sm">Restart</button>
          </div>
        </div>

        <div class="stages-grid">
          <div class="stage-pill is-active" data-stage-pill="1">Stage 1: Key Isolation</div>
          <div class="stage-pill" data-stage-pill="2">Stage 2: Unlocked Words</div>
          <div class="stage-pill" data-stage-pill="3">Stage 3: Cadence Flow</div>
        </div>

        <input
          type="text"
          id="course-mobile-input"
          class="sr-only"
          aria-label="Mobile course typing input"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
        />

        <div class="prompt-stage" tabindex="0" data-course-stage>
          <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--tpl-text-muted);margin-bottom:0.75rem;">
            <span>Target WPM: ${lesson.targetWpm} · Focus on accuracy first</span>
            <span class="font-mono-tabular" data-course-pct>${pct}% Complete</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" data-course-bar style="width:${pct}%"></div>
          </div>
          <div class="drill-stream" id="course-drill-stream"></div>
        </div>

        <section class="keyboard-deck">
          <div class="keyboard-deck-header">
            <div style="display:flex;align-items:center;gap:0.6rem;font-size:0.875rem;">
              <span class="finger-dot" data-mentor-dot style="background-color:${fingerInfo.dot};"></span>
              <span data-mentor-text></span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:1rem;font-size:0.6875rem;color:var(--tpl-text-muted);">
              <span>Cyan Ring = Next Key</span>
              <span>Amber Outline = New Lesson Key</span>
              <span>Dimmed = Not Unlocked Yet</span>
            </div>
          </div>
          <div class="keyboard-scroll">
            <div class="keyboard-rows">${keyboardRowsHtml}</div>
          </div>
        </section>

        ${summaryHtml}
      </div>
    `;

    const streamEl = document.getElementById('course-drill-stream');
    charEls = [];
    if (streamEl) {
      const frag = document.createDocumentFragment();
      for (let i = 0; i < drillText.length; i++) {
        const sp = document.createElement('span');
        sp.textContent = drillText[i];
        const st = charStates[i];
        sp.className =
          st === 'correct'
            ? 'ch-correct'
            : st === 'incorrect'
              ? 'ch-incorrect'
              : i === pointer
                ? 'ch-current'
                : 'ch-pending';
        charEls.push(sp);
        frag.appendChild(sp);
      }
      streamEl.appendChild(frag);
    }

    keyEls = {};
    root.querySelectorAll('[data-vkey]').forEach((el) => {
      keyEls[el.getAttribute('data-vkey')] = el;
    });

    mobileInputEl = document.getElementById('course-mobile-input');
    mobileInputEl?.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length > 0) {
        for (const ch of val) handleCharInput(ch);
        e.target.value = '';
      }
    });
    mobileInputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    });

    root.querySelector('[data-course-stage]')?.addEventListener('click', () => {
      root.querySelector('[data-course-stage]')?.focus();
      if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
        mobileInputEl?.focus();
      }
    });

    document.getElementById('course-back-btn')?.addEventListener('click', () => {
      stopTimer();
      activeLesson = null;
      render();
    });
    document.getElementById('course-restart-btn')?.addEventListener('click', () => startLesson(lesson));
    document.getElementById('course-retry-btn')?.addEventListener('click', () => startLesson(lesson));
    document.getElementById('course-map-btn')?.addEventListener('click', () => {
      activeLesson = null;
      render();
    });
    document.getElementById('course-next-btn')?.addEventListener('click', () => {
      if (nextLesson) startLesson(nextLesson);
    });

    updateLiveStudioDom();
  }

  function renderRoadmap() {
    progress = loadCourseProgress();
    const stats = getStats();
    const visibleLessons =
      unitFilter === 0 ? TYPING_COURSES : TYPING_COURSES.filter((l) => l.unit === unitFilter);

    const tabsHtml = `
      <button type="button" class="filter-tab ${unitFilter === 0 ? 'is-active' : ''}" data-unit="0">
        All Units (28)
      </button>
      ${COURSE_UNITS.map(
        (u) => `
          <button type="button" class="filter-tab ${unitFilter === u.id ? 'is-active' : ''}" data-unit="${u.id}">
            Unit ${u.id}
          </button>
        `,
      ).join('')}
    `;

    const cardsHtml = visibleLessons
      .map((lesson) => {
        const p = progress[lesson.id];
        const isNext = lesson.id === stats.nextRecommended.id;
        const cardCls = isNext ? 'is-next' : p?.completed ? 'is-done' : '';
        const starsHtml = [1, 2, 3]
          .map((s) => `<span class="${s <= (p?.stars || 0) ? 'star-on' : 'star-off'}">★</span>`)
          .join('');
        const keysHtml = lesson.newKeys
          .map((k) => `<span class="new-key-badge">${escapeHtml(k.toUpperCase())}</span>`)
          .join('');
        const footerLeft = p?.completed
          ? `<span class="text-emerald">✓ ${p.bestWpm} WPM · ${p.bestAccuracy}%</span>`
          : `<span>Goal ${lesson.targetWpm} WPM</span>`;

        return `
          <button type="button" class="lesson-card ${cardCls}" data-lesson-id="${lesson.id}">
            <div>
              <div class="lesson-card-top">
                <span class="font-mono-tabular">Lesson ${lesson.order}</span>
                <div class="stars-row">${starsHtml}</div>
              </div>
              <div class="key-badges-row">${keysHtml}</div>
              <h3>${escapeHtml(lesson.title)}</h3>
              <p>${escapeHtml(lesson.fingerTip)}</p>
            </div>
            <div class="lesson-card-footer font-mono-tabular">
              ${footerLeft}
              <span class="text-accent" style="font-family:var(--font-sans);font-weight:600;">Start →</span>
            </div>
          </button>
        `;
      })
      .join('');

    root.innerHTML = `
      <div class="container page-wrap">
        <div class="page-header">
          <div>
            <h1>Letter-by-Letter Typing Courses</h1>
            <p>28 progressive lessons starting from Home Row (asdf jkl;) and adding one key at a time across the entire keyboard.</p>
          </div>
          <div class="header-stats font-mono-tabular">
            <span>Mastered: <strong class="text-accent">${stats.completedCount}/${stats.totalLessons}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Stars: <strong class="text-amber">${stats.totalStars}/${stats.maxStars}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Coins: <strong class="text-amber">${app.getCoins()}</strong></span>
          </div>
        </div>

        <div class="recommended-banner">
          <div class="recommended-left">
            <div class="recommended-icon">
              <svg class="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </div>
            <div>
              <div class="text-accent" style="font-size:0.75rem;font-weight:600;">
                Recommended Next Step · Lesson ${stats.nextRecommended.order}
              </div>
              <h2 style="margin-top:0.2rem;font-size:1.25rem;font-weight:700;color:#fff;">
                ${escapeHtml(stats.nextRecommended.title)}
              </h2>
              <p style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">
                ${escapeHtml(stats.nextRecommended.fingerTip)}
              </p>
            </div>
          </div>
          <button type="button" id="start-recommended-btn" class="btn-primary">
            Start Lesson ${stats.nextRecommended.order} →
          </button>
        </div>

        <div class="unit-tabs">${tabsHtml}</div>
        <div class="courses-grid">${cardsHtml}</div>
      </div>
    `;

    document.getElementById('start-recommended-btn')?.addEventListener('click', () => {
      startLesson(stats.nextRecommended);
    });

    root.querySelectorAll('[data-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        unitFilter = Number(btn.getAttribute('data-unit'));
        render();
      });
    });

    root.querySelectorAll('[data-lesson-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-lesson-id');
        const found = TYPING_COURSES.find((l) => l.id === id);
        if (found) startLesson(found);
      });
    });
  }

  function render() {
    if (activeLesson) renderStudio();
    else renderRoadmap();
  }

  function launchLessonById(lessonId) {
    const found = TYPING_COURSES.find((l) => l.id === lessonId);
    if (found) startLesson(found);
  }

  function onEnter() {
    render();
  }

  function onLeave() {
    stopTimer();
  }

  return { render, onEnter, onLeave, launchLessonById };
}

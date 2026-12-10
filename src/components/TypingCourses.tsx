import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, ChevronLeft, GraduationCap, RotateCcw } from 'lucide-react';
import type { AppSettings, CourseProgressMap } from '../types';
import { COURSE_UNITS, TYPING_COURSES, generateLessonDrill, type CourseLesson } from '../data/typingCurriculum';
import { loadCourseProgress, recordKeyAttempt, saveLessonResult } from '../utils/storage';
import { emitFunnyError, resetErrorStreak } from '../utils/funnyErrors';
import { playErrorSound, playResultSound, playStartSound, playTypingSound } from '../utils/sound';

interface TypingCoursesProps {
  coins: number;
  settings: AppSettings;
  initialLessonId?: string | null;
  onClearInitialLesson?: () => void;
  onAddCoins: (amount: number) => void;
}

type FingerId =
  | 'l_pinky'
  | 'l_ring'
  | 'l_middle'
  | 'l_index'
  | 'thumbs'
  | 'r_index'
  | 'r_middle'
  | 'r_ring'
  | 'r_pinky';

interface VisualKey {
  key: string;
  label: string;
  finger: FingerId;
  wide?: boolean;
}

const FINGER_META: Record<FingerId, { name: string; colorClass: string; dotColor: string }> = {
  l_pinky: { name: 'Left Pinky', colorClass: 'border-rose-400/35 bg-rose-500/10', dotColor: 'bg-rose-400' },
  l_ring: { name: 'Left Ring', colorClass: 'border-amber-400/35 bg-amber-500/10', dotColor: 'bg-amber-400' },
  l_middle: { name: 'Left Middle', colorClass: 'border-emerald-400/35 bg-emerald-500/10', dotColor: 'bg-emerald-400' },
  l_index: { name: 'Left Index', colorClass: 'border-cyan-400/35 bg-cyan-500/10', dotColor: 'bg-cyan-400' },
  thumbs: { name: 'Thumb (Spacebar)', colorClass: 'border-slate-400/35 bg-slate-500/10', dotColor: 'bg-slate-300' },
  r_index: { name: 'Right Index', colorClass: 'border-sky-400/35 bg-sky-500/10', dotColor: 'bg-sky-400' },
  r_middle: { name: 'Right Middle', colorClass: 'border-emerald-400/35 bg-emerald-500/10', dotColor: 'bg-emerald-400' },
  r_ring: { name: 'Right Ring', colorClass: 'border-amber-400/35 bg-amber-500/10', dotColor: 'bg-amber-400' },
  r_pinky: { name: 'Right Pinky', colorClass: 'border-rose-400/35 bg-rose-500/10', dotColor: 'bg-rose-400' },
};

const VISUAL_KEYBOARD: VisualKey[][] = [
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

const KEY_FINGER_LOOKUP: Record<string, FingerId> = (() => {
  const map: Record<string, FingerId> = {};
  VISUAL_KEYBOARD.flat().forEach((k) => {
    map[k.key] = k.finger;
  });
  return map;
})();

interface LessonSummary {
  wpm: number;
  accuracy: number;
  stars: number;
  coinsEarned: number;
  errors: number;
  passed: boolean;
}

export default function TypingCourses({
  coins,
  settings,
  initialLessonId,
  onClearInitialLesson,
  onAddCoins,
}: TypingCoursesProps) {
  const [progress, setProgress] = useState<CourseProgressMap>(() => loadCourseProgress());
  const [unitFilter, setUnitFilter] = useState<number>(0); // 0 = all
  const [activeLesson, setActiveLesson] = useState<CourseLesson | null>(null);

  // Active lesson typing state
  const [drillText, setDrillText] = useState('');
  const [stageBounds, setStageBounds] = useState({ s1: 0, s2: 0 });
  const [pointer, setPointer] = useState(0);
  const [charStates, setCharStates] = useState<Array<'pending' | 'correct' | 'incorrect'>>([]);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [errors, setErrors] = useState(0);
  const [wrongFlashKey, setWrongFlashKey] = useState<string | null>(null);
  const [summary, setSummary] = useState<LessonSummary | null>(null);

  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const metricsRef = useRef({
    startTime: null as number | null,
    lastKeyAt: null as number | null,
    correct: 0,
    incorrect: 0,
    finished: false,
  });

  const stats = useMemo(() => {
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
  }, [progress]);

  const startLesson = useCallback((lesson: CourseLesson) => {
    const drill = generateLessonDrill(lesson);
    setActiveLesson(lesson);
    setDrillText(drill.text);
    setStageBounds({ s1: drill.stage1Length, s2: drill.stage2Length });
    setCharStates(new Array(drill.text.length).fill('pending'));
    setPointer(0);
    setWpm(0);
    setAccuracy(100);
    setErrors(0);
    setSummary(null);
    metricsRef.current = {
      startTime: null,
      lastKeyAt: null,
      correct: 0,
      incorrect: 0,
      finished: false,
    };
    playStartSound();
    setTimeout(() => stageContainerRef.current?.focus(), 40);
  }, []);

  useEffect(() => {
    if (initialLessonId) {
      const found = TYPING_COURSES.find((l) => l.id === initialLessonId);
      if (found) startLesson(found);
      onClearInitialLesson?.();
    }
  }, [initialLessonId, onClearInitialLesson, startLesson]);

  // Periodic WPM update while active
  useEffect(() => {
    if (!activeLesson || summary) return;
    const handle = window.setInterval(() => {
      const m = metricsRef.current;
      if (m.startTime && !m.finished) {
        const mins = Math.max((Date.now() - m.startTime) / 60000, 1 / 600);
        setWpm(Math.round(m.correct / 5 / mins));
      }
    }, 250);
    return () => clearInterval(handle);
  }, [activeLesson, summary]);

  const finishLesson = useCallback(
    (lesson: CourseLesson) => {
      const m = metricsRef.current;
      if (m.finished) return;
      m.finished = true;

      const mins = Math.max((Date.now() - (m.startTime || Date.now())) / 60000, 1 / 600);
      const finalWpm = Math.round(m.correct / 5 / mins);
      const judged = m.correct + m.incorrect;
      const finalAcc = judged === 0 ? 100 : Math.round((m.correct / judged) * 100);

      const passed = finalAcc >= 80;
      const stars =
        finalAcc >= 95 && finalWpm >= lesson.targetWpm
          ? 3
          : finalAcc >= 90
            ? 2
            : passed
              ? 1
              : 0;

      const prevBestStars = progress[lesson.id]?.stars || 0;
      let coinsEarned = passed ? 1 : 0;
      if (stars === 3 && prevBestStars < 3) coinsEarned += 2;
      if (coinsEarned > 0) onAddCoins(coinsEarned);

      const updated = saveLessonResult(lesson.id, finalWpm, finalAcc, stars);
      setProgress(updated);
      setWpm(finalWpm);
      setAccuracy(finalAcc);
      setSummary({
        wpm: finalWpm,
        accuracy: finalAcc,
        stars,
        coinsEarned,
        errors: m.incorrect,
        passed,
      });
      playResultSound();
    },
    [onAddCoins, progress],
  );

  const handleCharInput = useCallback(
    (typedChar: string) => {
      if (!activeLesson || summary) return;
      const m = metricsRef.current;
      if (m.finished || pointer >= drillText.length) return;

      if (m.startTime === null) m.startTime = Date.now();
      const expected = drillText[pointer];
      const isCorrect = typedChar === expected;

      const now = performance.now();
      const deltaMs = m.lastKeyAt !== null ? now - m.lastKeyAt : 260;
      m.lastKeyAt = now;
      recordKeyAttempt(expected, isCorrect, deltaMs);

      if (isCorrect) {
        m.correct++;
        resetErrorStreak();
        playTypingSound();
      } else {
        m.incorrect++;
        setErrors(m.incorrect);
        playErrorSound();
        emitFunnyError(expected, typedChar);
        const flashKey = typedChar === ' ' ? ' ' : typedChar.toLowerCase();
        setWrongFlashKey(flashKey);
        window.setTimeout(() => {
          setWrongFlashKey((cur) => (cur === flashKey ? null : cur));
        }, 220);
      }

      const judged = m.correct + m.incorrect;
      setAccuracy(judged === 0 ? 100 : Math.round((m.correct / judged) * 100));
      const mins = Math.max((Date.now() - m.startTime) / 60000, 1 / 600);
      setWpm(Math.round(m.correct / 5 / mins));

      setCharStates((prev) => {
        const next = [...prev];
        next[pointer] = isCorrect ? 'correct' : 'incorrect';
        return next;
      });

      const nextPtr = pointer + 1;
      setPointer(nextPtr);

      if (nextPtr >= drillText.length) {
        finishLesson(activeLesson);
      }
    },
    [activeLesson, drillText, finishLesson, pointer, summary],
  );

  const handleBackspace = useCallback(() => {
    if (!activeLesson || summary || pointer <= 0) return;
    const prevPtr = pointer - 1;
    setPointer(prevPtr);
    setCharStates((prev) => {
      const next = [...prev];
      next[prevPtr] = 'pending';
      return next;
    });
  }, [activeLesson, pointer, summary]);

  // Global keyboard handler when inside an active lesson
  useEffect(() => {
    if (!activeLesson) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) &&
        e.target !== mobileInputRef.current
      ) {
        return;
      }
      if (e.target === mobileInputRef.current && e.key.length === 1) return;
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
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLesson, handleBackspace, handleCharInput, startLesson, summary]);

  // ACTIVE LESSON STUDIO VIEW
  if (activeLesson) {
    const expectedChar = drillText[pointer] || '';
    const expectedLower = expectedChar === ' ' ? ' ' : expectedChar.toLowerCase();
    const needsShift =
      expectedChar.length === 1 &&
      expectedChar !== expectedChar.toLowerCase() &&
      expectedChar === expectedChar.toUpperCase();
    const fingerId = KEY_FINGER_LOOKUP[expectedLower] || 'thumbs';
    const fingerInfo = FINGER_META[fingerId];
    const unlockedSet = new Set(activeLesson.unlockedKeys.map((k) => k.toLowerCase()));
    const newSet = new Set(activeLesson.newKeys.map((k) => k.toLowerCase()));

    const currentStage =
      pointer < stageBounds.s1
        ? 1
        : pointer < stageBounds.s2
          ? 2
          : 3;

    const lessonIdx = TYPING_COURSES.findIndex((l) => l.id === activeLesson.id);
    const nextLesson = lessonIdx >= 0 && lessonIdx < TYPING_COURSES.length - 1 ? TYPING_COURSES[lessonIdx + 1] : null;
    const pct = drillText.length > 0 ? Math.round((pointer / drillText.length) * 100) : 0;

    return (
      <div className={`mx-auto max-w-6xl px-4 py-6 sm:px-6 ${!settings.cursorAnim ? 'no-cursor-anim' : ''}`}>
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <button
              type="button"
              onClick={() => setActiveLesson(null)}
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>All 28 Courses</span>
            </button>
            <h1 className="font-display text-2xl font-bold text-white">
              Lesson {activeLesson.order}: {activeLesson.title}
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">{activeLesson.fingerTip}</p>
          </div>

          <div className="flex items-center gap-4 font-mono-tabular text-xs">
            <span className="text-slate-400">
              WPM <strong className="text-cyan-400">{wpm}</strong>
            </span>
            <span className="text-slate-400">
              Accuracy <strong className="text-emerald-400">{accuracy}%</strong>
            </span>
            <span className="text-slate-400">
              Errors <strong className="text-rose-400">{errors}</strong>
            </span>
            <button
              type="button"
              onClick={() => startLesson(activeLesson)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 font-sans font-semibold text-slate-200 hover:border-cyan-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
            </button>
          </div>
        </div>

        {/* 3-Stage Lesson Progress Strip */}
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            { stage: 1, title: 'Stage 1: Key Isolation' },
            { stage: 2, title: 'Stage 2: Unlocked Words' },
            { stage: 3, title: 'Stage 3: Cadence Flow' },
          ].map((s) => (
            <div
              key={s.stage}
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                currentStage === s.stage
                  ? 'border-cyan-400/60 bg-cyan-500/10 text-cyan-300'
                  : currentStage > s.stage
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-white/10 bg-[#111722] text-slate-500'
              }`}
            >
              {s.title}
            </div>
          ))}
        </div>

        {/* Hidden mobile input for soft keyboards */}
        <input
          ref={mobileInputRef}
          type="text"
          value=""
          aria-label="Mobile course typing input"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            const val = e.target.value;
            if (val.length > 0) {
              for (const ch of val) handleCharInput(ch);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              handleBackspace();
            }
          }}
          className="sr-only"
        />

        {/* Typing Prompt Display */}
        <div
          ref={stageContainerRef}
          tabIndex={0}
          onClick={() => {
            stageContainerRef.current?.focus();
            if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
              mobileInputRef.current?.focus();
            }
          }}
          className="mt-5 cursor-text rounded-2xl border border-white/10 bg-[#0f141e] p-6 outline-none focus:border-cyan-400/60 sm:p-7"
        >
          <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
            <span>Target WPM: {activeLesson.targetWpm} · Focus on accuracy first</span>
            <span className="font-mono-tabular">{pct}% Complete</span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-cyan-400 transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="mt-5 font-mono-tabular text-xl leading-[2.5rem] tracking-wide sm:text-2xl sm:leading-[2.65rem] select-none break-words">
            {drillText.split('').map((ch, idx) => {
              const st = charStates[idx];
              const isCur = idx === pointer;
              let cls = 'text-slate-500';
              if (st === 'correct') cls = 'text-emerald-400';
              else if (st === 'incorrect') cls = 'text-rose-400 bg-rose-500/20 rounded';
              else if (isCur) cls = 'text-cyan-300 bg-cyan-500/20 border-b-2 border-cyan-400 rounded-t';
              return (
                <span key={idx} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>
        </div>

        {/* Live Finger Mentor & Interactive Keyboard Deck */}
        <section className="mt-5 rounded-2xl border border-white/10 bg-[#111722] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5 text-sm">
              <span className={`h-3 w-3 rounded-full ${fingerInfo.dotColor}`} />
              {expectedChar ? (
                <span className="text-slate-200">
                  Next Key:{' '}
                  <strong className="font-mono-tabular text-cyan-400">
                    {expectedChar === ' ' ? 'SPACE' : expectedChar}
                  </strong>
                  {needsShift && (
                    <span className="ml-2 text-amber-300 font-semibold">+ Shift</span>
                  )}
                  <span className="mx-2 text-slate-600">·</span>
                  <strong className="text-white">{fingerInfo.name}</strong>
                </span>
              ) : (
                <span className="text-emerald-400 font-semibold">Lesson Complete</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
              <span>Cyan Ring = Next Key</span>
              <span>Amber Outline = New Lesson Key</span>
              <span>Dimmed = Not Unlocked Yet</span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto pb-1">
            <div className="mx-auto flex min-w-[600px] max-w-2xl flex-col items-center gap-1.5">
              {VISUAL_KEYBOARD.map((row, rIdx) => (
                <div
                  key={rIdx}
                  className="flex w-full justify-center gap-1.5"
                  style={{
                    paddingLeft:
                      rIdx === 1 ? '0.75rem' : rIdx === 2 ? '1.5rem' : rIdx === 3 ? '2.5rem' : '0',
                  }}
                >
                  {row.map((vk) => {
                    const isExpected = expectedLower === vk.key;
                    const isFlashedWrong = wrongFlashKey === vk.key;
                    const isNewKey = newSet.has(vk.key);
                    const isUnlocked = unlockedSet.has(vk.key) || vk.key === ' ';
                    const isHomeBump = vk.key === 'f' || vk.key === 'j';
                    const fMeta = FINGER_META[vk.finger];

                    return (
                      <div
                        key={vk.key}
                        className={`relative flex items-center justify-center rounded-lg border font-mono-tabular text-sm font-bold transition-transform duration-100 ${
                          vk.wide ? 'h-11 w-60' : 'h-11 w-11 sm:w-12'
                        } ${
                          isFlashedWrong
                            ? 'scale-95 border-rose-400 bg-rose-500/40 text-white'
                            : isExpected
                              ? '-translate-y-0.5 border-cyan-300 bg-cyan-500/30 text-white ring-2 ring-cyan-400'
                              : isNewKey
                                ? 'border-amber-400/75 bg-amber-500/15 text-amber-200'
                                : isUnlocked
                                  ? `${fMeta.colorClass} text-slate-200`
                                  : 'border-white/5 bg-[#090d14] text-slate-600 opacity-50'
                        }`}
                      >
                        <span>{vk.label}</span>
                        {isHomeBump && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 h-0.5 w-3 rounded-full bg-current opacity-70"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Lesson Complete Modal */}
        {summary && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111722] p-6 text-center shadow-2xl">
              <div className="flex justify-center gap-2 text-3xl">
                {[1, 2, 3].map((s) => (
                  <span key={s} className={s <= summary.stars ? 'text-amber-400' : 'text-slate-700'}>
                    ★
                  </span>
                ))}
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-white">
                {summary.passed ? `Lesson ${activeLesson.order} Complete` : 'Keep Practicing'}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {summary.passed
                  ? `You hit ${summary.wpm} WPM at ${summary.accuracy}% accuracy.${
                      summary.coinsEarned > 0 ? ` +${summary.coinsEarned} coins earned!` : ''
                    }`
                  : 'Reach at least 80% accuracy to unlock your star rating for this key.'}
              </p>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-white/10 bg-[#090d14] p-3">
                  <div className="font-mono-tabular text-xl font-bold text-cyan-400">{summary.wpm}</div>
                  <div className="text-xs text-slate-400">WPM</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#090d14] p-3">
                  <div className="font-mono-tabular text-xl font-bold text-emerald-400">
                    {summary.accuracy}%
                  </div>
                  <div className="text-xs text-slate-400">Accuracy</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#090d14] p-3">
                  <div className="font-mono-tabular text-xl font-bold text-rose-400">{summary.errors}</div>
                  <div className="text-xs text-slate-400">Errors</div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {nextLesson && (
                  <button
                    type="button"
                    onClick={() => startLesson(nextLesson)}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <span>Next: {nextLesson.title}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startLesson(activeLesson)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:border-white/30"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLesson(null)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white"
                >
                  Course Map
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // CURRICULUM OVERVIEW ROADMAP
  const visibleLessons =
    unitFilter === 0 ? TYPING_COURSES : TYPING_COURSES.filter((l) => l.unit === unitFilter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Letter-by-Letter Typing Courses
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            28 progressive lessons starting from Home Row (asdf jkl;) and adding one key at a time across the entire keyboard.
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono-tabular text-xs text-slate-300">
          <span>
            Mastered: <strong className="text-cyan-400">{stats.completedCount}/{stats.totalLessons}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Stars: <strong className="text-amber-400">{stats.totalStars}/{stats.maxStars}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Coins: <strong className="text-amber-400">{coins}</strong>
          </span>
        </div>
      </div>

      {/* Recommended Next Lesson Banner */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-500/35 bg-[#111722] p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-cyan-400">
              Recommended Next Step · Lesson {stats.nextRecommended.order}
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-white">
              {stats.nextRecommended.title}
            </h2>
            <p className="mt-1 text-xs text-slate-400">{stats.nextRecommended.fingerTip}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => startLesson(stats.nextRecommended)}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
        >
          <span>Start Lesson {stats.nextRecommended.order}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Unit Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setUnitFilter(0)}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            unitFilter === 0
              ? 'bg-cyan-500 text-slate-950'
              : 'border border-white/10 bg-[#111722] text-slate-300 hover:text-white'
          }`}
        >
          All Units (28)
        </button>
        {COURSE_UNITS.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => setUnitFilter(u.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              unitFilter === u.id
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-white/10 bg-[#111722] text-slate-300 hover:text-white'
            }`}
          >
            Unit {u.id}
          </button>
        ))}
      </div>

      {/* Course Lesson Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visibleLessons.map((lesson) => {
          const p = progress[lesson.id];
          const isNext = lesson.id === stats.nextRecommended.id;
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => startLesson(lesson)}
              className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                isNext
                  ? 'border-cyan-400/70 bg-[#111722]'
                  : p?.completed
                    ? 'border-emerald-400/35 bg-[#111722] hover:border-emerald-400/60'
                    : 'border-white/10 bg-[#111722] hover:border-cyan-400/50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono-tabular">Lesson {lesson.order}</span>
                  <div className="flex items-center gap-0.5 text-sm">
                    {[1, 2, 3].map((s) => (
                      <span
                        key={s}
                        className={s <= (p?.stars || 0) ? 'text-amber-400' : 'text-slate-700'}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {lesson.newKeys.map((k) => (
                    <span
                      key={k}
                      className="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-md border border-amber-400/45 bg-amber-500/15 px-2 font-mono-tabular text-sm font-bold text-amber-300"
                    >
                      {k.toUpperCase()}
                    </span>
                  ))}
                </div>

                <h3 className="mt-3 font-display text-base font-bold text-white group-hover:text-cyan-300">
                  {lesson.title}
                </h3>
                <p className="mt-1 text-xs text-slate-400 line-clamp-2">{lesson.fingerTip}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 font-mono-tabular text-[11px] text-slate-400">
                {p?.completed ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {p.bestWpm} WPM · {p.bestAccuracy}%
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-slate-500" />
                    Goal {lesson.targetWpm} WPM
                  </span>
                )}
                <span className="font-sans font-semibold text-cyan-400">Start →</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

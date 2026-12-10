import { useMemo, useState } from 'react';
import { Keyboard, Target, Trash2 } from 'lucide-react';
import type { AppPage, GameScores, KeyAnalyticsMap } from '../types';
import { TYPING_COURSES } from '../data/typingCurriculum';
import { getAllBestWpms, loadCourseProgress, loadKeyAnalytics } from '../utils/storage';

interface ScoresViewProps {
  coins: number;
  gameScores: GameScores;
  onResetAll: () => void;
  onNavigate: (page: AppPage) => void;
  onPracticeWeakKeys: (keys: string[]) => void;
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

interface KeyMeta {
  key: string;
  label: string;
  finger: FingerId;
  wide?: boolean;
}

const FINGERS: Array<{ id: FingerId; name: string; hand: 'Left' | 'Center' | 'Right'; keysLabel: string }> = [
  { id: 'l_pinky', name: 'Left Pinky', hand: 'Left', keysLabel: '1 Q A Z' },
  { id: 'l_ring', name: 'Left Ring', hand: 'Left', keysLabel: '2 W S X' },
  { id: 'l_middle', name: 'Left Middle', hand: 'Left', keysLabel: '3 E D C' },
  { id: 'l_index', name: 'Left Index', hand: 'Left', keysLabel: '4 5 R T F G V B' },
  { id: 'thumbs', name: 'Thumbs', hand: 'Center', keysLabel: 'Space' },
  { id: 'r_index', name: 'Right Index', hand: 'Right', keysLabel: '6 7 Y U H J N M' },
  { id: 'r_middle', name: 'Right Middle', hand: 'Right', keysLabel: '8 I K ,' },
  { id: 'r_ring', name: 'Right Ring', hand: 'Right', keysLabel: '9 O L .' },
  { id: 'r_pinky', name: 'Right Pinky', hand: 'Right', keysLabel: "0 - = P [ ] ; ' /" },
];

const KEYBOARD_ROWS: KeyMeta[][] = [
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
    { key: '-', label: '-', finger: 'r_pinky' },
    { key: '=', label: '=', finger: 'r_pinky' },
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
    { key: '[', label: '[', finger: 'r_pinky' },
    { key: ']', label: ']', finger: 'r_pinky' },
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
    { key: "'", label: "'", finger: 'r_pinky' },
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
  [{ key: ' ', label: 'Space', finger: 'thumbs', wide: true }],
];

const KEY_TO_FINGER: Record<string, FingerId> = (() => {
  const map: Record<string, FingerId> = {};
  KEYBOARD_ROWS.flat().forEach((km) => {
    map[km.key] = km.finger;
  });
  return map;
})();

function getTier(acc: number | null) {
  if (acc === null) {
    return {
      label: 'No Data',
      tileClass: 'border-white/10 bg-[#090d14] text-slate-400',
      barClass: 'bg-slate-700',
      badgeClass: 'text-slate-400',
    };
  }
  if (acc >= 95) {
    return {
      label: 'Strong',
      tileClass: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
      barClass: 'bg-emerald-400',
      badgeClass: 'text-emerald-400',
    };
  }
  if (acc >= 85) {
    return {
      label: 'Moderate',
      tileClass: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
      barClass: 'bg-amber-400',
      badgeClass: 'text-amber-400',
    };
  }
  return {
    label: 'Weak',
    tileClass: 'border-rose-400/60 bg-rose-500/25 text-rose-200',
    barClass: 'bg-rose-500',
    badgeClass: 'text-rose-400',
  };
}

export default function ScoresView({
  coins,
  gameScores,
  onResetAll,
  onNavigate,
  onPracticeWeakKeys,
}: ScoresViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string>('f');

  const wpmRecords = useMemo(() => getAllBestWpms(), [resetVersion]);
  const keyAnalytics: KeyAnalyticsMap = useMemo(() => loadKeyAnalytics(), [resetVersion]);
  const courseStats = useMemo(() => {
    const progress = loadCourseProgress();
    let completed = 0;
    let stars = 0;
    TYPING_COURSES.forEach((l) => {
      if (progress[l.id]?.completed) completed++;
      stars += progress[l.id]?.stars || 0;
    });
    return { completed, total: TYPING_COURSES.length, stars };
  }, [resetVersion]);

  const { totalAttempts, overallAcc, fingerStats, weakKeys } = useMemo(() => {
    let hitsSum = 0;
    let totalSum = 0;

    const fingerAgg: Record<FingerId, { hits: number; misses: number; totalMs: number }> = {
      l_pinky: { hits: 0, misses: 0, totalMs: 0 },
      l_ring: { hits: 0, misses: 0, totalMs: 0 },
      l_middle: { hits: 0, misses: 0, totalMs: 0 },
      l_index: { hits: 0, misses: 0, totalMs: 0 },
      thumbs: { hits: 0, misses: 0, totalMs: 0 },
      r_index: { hits: 0, misses: 0, totalMs: 0 },
      r_middle: { hits: 0, misses: 0, totalMs: 0 },
      r_ring: { hits: 0, misses: 0, totalMs: 0 },
      r_pinky: { hits: 0, misses: 0, totalMs: 0 },
    };

    const keyList: Array<{
      key: string;
      label: string;
      hits: number;
      misses: number;
      total: number;
      acc: number;
      avgMs: number;
    }> = [];

    Object.entries(keyAnalytics).forEach(([k, stat]) => {
      const total = stat.hits + stat.misses;
      if (total <= 0) return;
      hitsSum += stat.hits;
      totalSum += total;

      const finger = KEY_TO_FINGER[k];
      if (finger) {
        fingerAgg[finger].hits += stat.hits;
        fingerAgg[finger].misses += stat.misses;
        fingerAgg[finger].totalMs += stat.totalMs;
      }

      keyList.push({
        key: k,
        label: k === ' ' ? 'Space' : k.toUpperCase(),
        hits: stat.hits,
        misses: stat.misses,
        total,
        acc: Math.round((stat.hits / total) * 100),
        avgMs: Math.round(stat.totalMs / total),
      });
    });

    const computedFingers = FINGERS.map((f) => {
      const agg = fingerAgg[f.id];
      const total = agg.hits + agg.misses;
      const acc = total > 0 ? Math.round((agg.hits / total) * 100) : null;
      const avgMs = total > 0 ? Math.round(agg.totalMs / total) : null;
      return {
        ...f,
        hits: agg.hits,
        misses: agg.misses,
        total,
        acc,
        avgMs,
      };
    });

    const weakest = keyList
      .filter((item) => item.key !== ' ' && (item.misses > 0 || item.acc < 95))
      .sort((a, b) => a.acc - b.acc || b.misses - a.misses)
      .slice(0, 6);

    return {
      totalAttempts: totalSum,
      overallAcc: totalSum > 0 ? Math.round((hitsSum / totalSum) * 100) : null,
      fingerStats: computedFingers,
      weakKeys: weakest,
    };
  }, [keyAnalytics]);

  const inspectedStat = keyAnalytics[selectedKey];
  const inspectedTotal = inspectedStat ? inspectedStat.hits + inspectedStat.misses : 0;
  const inspectedAcc =
    inspectedTotal > 0 ? Math.round((inspectedStat.hits / inspectedTotal) * 100) : null;
  const inspectedAvgMs =
    inspectedTotal > 0 ? Math.round(inspectedStat.totalMs / inspectedTotal) : null;
  const inspectedFinger =
    FINGERS.find((f) => f.id === KEY_TO_FINGER[selectedKey])?.name || 'General';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Analytics & Scoreboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Finger accuracy breakdown, keyboard heat map, and high scores saved locally.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:border-rose-400/50 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset All Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
                setResetVersion((v) => v + 1);
              }}
              className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Top Arcade & Course Metrics */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#111722] p-5">
          <div className="text-xs text-slate-400">Courses & Keystrokes</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-cyan-400">
            {courseStats.completed}/{courseStats.total}
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-slate-400">
            {totalAttempts} Keys ({overallAcc !== null ? `${overallAcc}%` : '—'}) · {coins} Coins
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#111722] p-5">
          <div className="text-xs text-slate-400">Castle Typing War</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-amber-400">
            {gameScores.castleWins} Wins
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-slate-400">
            {gameScores.castleMatches} Matches · Best {gameScores.castleBestWpm || '—'} WPM
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#111722] p-5">
          <div className="text-xs text-slate-400">Meteor Word Defense 2D</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-white">
            {gameScores.defenseBestScore}
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-slate-400">
            Best Wave {gameScores.defenseBestWave}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#111722] p-5">
          <div className="text-xs text-slate-400">Vector Type 3D</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-emerald-400">
            {gameScores.vector3dBestScore}
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-slate-400">
            Best Wave {gameScores.vector3dBestWave}
          </div>
        </div>
      </div>

      {/* QWERTY Key Heat Map */}
      <section className="mt-8 rounded-2xl border border-white/10 bg-[#111722] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">Key Accuracy Heat Map</h2>
              <p className="text-xs text-slate-400">
                Select any key to inspect hits, misses, and average response latency.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Strong ≥95%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Moderate 85–94%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Weak &lt;85%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-700" /> Untested
            </span>
          </div>
        </div>

        {totalAttempts === 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/25 bg-[#090d14] px-4 py-3 text-sm text-slate-300">
            <span>
              No keystrokes recorded yet. Type in the Typing Trainer or Castle Typing War to populate your heat map.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('trainer')}
              className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Start Typing
            </button>
          </div>
        )}

        <div className="mt-6 overflow-x-auto pb-2">
          <div className="mx-auto flex min-w-[640px] max-w-3xl flex-col items-center gap-2">
            {KEYBOARD_ROWS.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex w-full justify-center gap-1.5 sm:gap-2"
                style={{
                  paddingLeft:
                    rowIdx === 1 ? '1.25rem' : rowIdx === 2 ? '2rem' : rowIdx === 3 ? '3rem' : '0',
                }}
              >
                {row.map((km) => {
                  const st = keyAnalytics[km.key];
                  const total = st ? st.hits + st.misses : 0;
                  const acc = total > 0 ? Math.round((st.hits / total) * 100) : null;
                  const tier = getTier(acc);
                  const isSelected = selectedKey === km.key;
                  const isHomeBump = km.key === 'f' || km.key === 'j';

                  return (
                    <button
                      key={km.key}
                      type="button"
                      onClick={() => setSelectedKey(km.key)}
                      onMouseEnter={() => setSelectedKey(km.key)}
                      className={`relative flex flex-col items-center justify-center rounded-lg border font-mono-tabular transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        km.wide ? 'h-12 w-64' : 'h-12 w-12 sm:h-13 sm:w-13'
                      } ${tier.tileClass} ${isSelected ? 'ring-2 ring-white' : ''}`}
                    >
                      <span className="text-sm font-bold leading-none">{km.label}</span>
                      <span className="mt-1 text-[10px] leading-none opacity-85">
                        {acc !== null ? `${acc}%` : '—'}
                      </span>
                      {isHomeBump && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1 h-0.5 w-3 rounded-full bg-current opacity-50"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Selected Key Inspector */}
        <div className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-[#090d14] p-4 sm:grid-cols-5">
          <div>
            <div className="text-[11px] text-slate-400">Selected Key</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-white">
              {selectedKey === ' ' ? 'Space' : selectedKey.toUpperCase()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Accuracy</div>
            <div className={`mt-1 font-mono-tabular text-lg font-bold ${getTier(inspectedAcc).badgeClass}`}>
              {inspectedAcc !== null ? `${inspectedAcc}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Hits / Misses</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-white">
              {inspectedStat ? `${inspectedStat.hits} / ${inspectedStat.misses}` : '0 / 0'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Avg Latency</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-cyan-400">
              {inspectedAvgMs !== null ? `${inspectedAvgMs} ms` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Assigned Finger</div>
            <div className="mt-1 text-sm font-semibold text-slate-200">{inspectedFinger}</div>
          </div>
        </div>
      </section>

      {/* Finger Accuracy & Weak Keys Two-Column Section */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* 10-Finger Accuracy Breakdown */}
        <section className="rounded-2xl border border-white/10 bg-[#111722] p-6 lg:col-span-2">
          <h2 className="font-display text-xl font-bold text-white">Finger Accuracy Breakdown</h2>
          <p className="mt-1 text-xs text-slate-400">
            Performance grouped by standard touch-typing finger assignments.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {fingerStats.map((f) => {
              const tier = getTier(f.acc);
              return (
                <div
                  key={f.id}
                  className="rounded-xl border border-white/10 bg-[#090d14] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{f.name}</span>
                    <span className={`font-mono-tabular text-xs font-bold ${tier.badgeClass}`}>
                      {f.acc !== null ? `${f.acc}% · ${tier.label}` : tier.label}
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${tier.barClass}`}
                      style={{ width: `${f.acc ?? 0}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
                    <span>Keys: {f.keysLabel}</span>
                    <span>
                      {f.total > 0 ? `${f.total} hits/err · ${f.misses} miss` : '0 attempts'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Weak Keys Action Panel */}
        <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111722] p-6">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">Weakest Keys</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Keys with the lowest accuracy or highest error frequency.
            </p>

            {weakKeys.length === 0 ? (
              <div className="mt-6 rounded-xl border border-white/10 bg-[#090d14] p-4 text-xs leading-relaxed text-slate-400">
                {totalAttempts === 0
                  ? 'Once you complete typing drills, keys below 95% accuracy will appear here for targeted practice.'
                  : 'All tested keys are currently at 95% accuracy or higher.'}
              </div>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {weakKeys.map((wk) => {
                  const tier = getTier(wk.acc);
                  return (
                    <div key={wk.key} className="flex items-center justify-between py-2.5 text-sm">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#090d14] font-mono-tabular font-bold text-white">
                          {wk.label}
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-400">
                          {wk.misses} miss / {wk.total} tries
                        </span>
                      </div>
                      <span className={`font-mono-tabular font-bold ${tier.badgeClass}`}>
                        {wk.acc}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={weakKeys.length === 0}
            onClick={() => onPracticeWeakKeys(weakKeys.map((w) => w.key))}
            className="mt-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Practice Weak Keys
          </button>
        </section>
      </div>

      {/* Typing Trainer Personal Bests */}
      <div className="mt-8 rounded-2xl border border-white/10 bg-[#111722] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-white">Typing Speed Records</h2>
          <button
            type="button"
            onClick={() => onNavigate('trainer')}
            className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            Go to Typing Trainer →
          </button>
        </div>

        {wpmRecords.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            Complete a typing session to record your first Best WPM.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {wpmRecords.map((row) => (
              <div key={row.key} className="flex items-center justify-between py-3 text-sm">
                <span className="capitalize text-slate-200">{row.label}</span>
                <span className="font-mono-tabular font-bold text-cyan-400">{row.wpm} WPM</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

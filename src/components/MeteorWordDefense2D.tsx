import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Keyboard, Pause, Play, RotateCcw } from 'lucide-react';
import type { GameScores } from '../types';
import { recordKeyAttempt } from '../utils/storage';
import { emitFunnyError, resetErrorStreak } from '../utils/funnyErrors';
import {
  playBounceSound,
  playDefeatSound,
  playErrorSound,
  playImpactSound,
  playShootSound,
  playStartSound,
  playTypingSound,
  playVictorySound,
} from '../utils/sound';

type Difficulty = 'cadet' | 'striker' | 'overdrive';
type GameStatus = 'start' | 'playing' | 'paused' | 'gameover';

interface MeteorTarget {
  id: number;
  word: string;
  typedIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  kind: 'meteor' | 'shield' | 'freeze' | 'nova';
  vertices: number[];
}

interface LaserBolt {
  x: number;
  y: number;
  tx: number;
  ty: number;
  life: number;
  color: string;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const W = 760;
const H = 440;
const DOME_Y = H - 34;

const WORD_POOLS: Record<Difficulty, string[]> = {
  cadet: [
    'sky', 'key', 'sun', 'ray', 'orb', 'jet', 'ace', 'dot', 'aim', 'map',
    'fire', 'star', 'wind', 'fast', 'code', 'bold', 'type', 'glow', 'ring',
    'wave', 'bolt', 'safe', 'core', 'play', 'dash', 'calm', 'lock', 'beam',
  ],
  striker: [
    'orbit', 'pulse', 'laser', 'spark', 'craft', 'radar', 'shield', 'comet',
    'meteor', 'vector', 'signal', 'rocket', 'flight', 'planet', 'typing',
    'striker', 'beacon', 'charge', 'fusion', 'matrix', 'launch', 'cipher',
    'zenith', 'horizon', 'gravity', 'plasma', 'target', 'velocity',
  ],
  overdrive: [
    'trajectory', 'asteroid', 'starlight', 'hyperdrive', 'keyboard', 'atmosphere',
    'propulsion', 'deflection', 'constellation', 'accelerator', 'telemetry',
    'precision', 'supernova', 'navigation', 'interceptor', 'electromagnetic',
    'overcharge', 'shockwave', 'cybernetic', 'calibration',
  ],
};

const POWERUP_WORDS: Record<'shield' | 'freeze' | 'nova', string[]> = {
  shield: ['shield', 'armor', 'repair'],
  freeze: ['freeze', 'chill', 'slowmo'],
  nova: ['nova', 'blast', 'purge'],
};

const SPEED_CFG: Record<Difficulty, { baseVy: number; spawnInterval: number; gravity: number }> = {
  cadet: { baseVy: 34, spawnInterval: 2.1, gravity: 3.5 },
  striker: { baseVy: 46, spawnInterval: 1.65, gravity: 5.5 },
  overdrive: { baseVy: 60, spawnInterval: 1.25, gravity: 8.0 },
};

interface MeteorWordDefense2DProps {
  scores: GameScores;
  onSaveScore: (score: number, wave: number) => void;
  onAddCoins: (amount: number) => void;
  onBackToHub: () => void;
}

export default function MeteorWordDefense2D({
  scores,
  onSaveScore,
  onAddCoins,
  onBackToHub,
}: MeteorWordDefense2DProps) {
  const [status, setStatus] = useState<GameStatus>('start');
  const [difficulty, setDifficulty] = useState<Difficulty>('striker');
  const [hud, setHud] = useState({
    score: 0,
    wave: 1,
    shields: 5,
    combo: 1,
    wpm: 0,
    freezeSec: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const engineRef = useRef({
    status: 'start' as GameStatus,
    difficulty: 'striker' as Difficulty,
    score: 0,
    wave: 1,
    shields: 5,
    combo: 1,
    destroyedCount: 0,
    spawnTimer: 0.4,
    freezeTimer: 0,
    nextId: 1,
    turretAngle: -Math.PI / 2,
    lockedId: null as number | null,
    meteors: [] as MeteorTarget[],
    bolts: [] as LaserBolt[],
    waves: [] as Shockwave[],
    sparks: [] as Spark[],
    stars: Array.from({ length: 65 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.6 + 0.5,
      a: Math.random() * 0.6 + 0.2,
    })),
    startTime: 0,
    lastKeyAt: null as number | null,
    correctKeys: 0,
  });

  const spawnMeteor = useCallback(() => {
    const e = engineRef.current;
    const cfg = SPEED_CFG[e.difficulty];
    const usedFirstChars = new Set(e.meteors.map((m) => m.word[0]));

    let kind: MeteorTarget['kind'] = 'meteor';
    const roll = Math.random();
    if (roll < 0.08 && e.shields < 5) kind = 'shield';
    else if (roll < 0.14) kind = 'freeze';
    else if (roll < 0.19 && e.meteors.length >= 3) kind = 'nova';

    const rawPool = kind === 'meteor' ? WORD_POOLS[e.difficulty] : POWERUP_WORDS[kind];
    const distinctPool = rawPool.filter((w) => !usedFirstChars.has(w[0]));
    const pool = distinctPool.length > 0 ? distinctPool : rawPool;
    const word = pool[Math.floor(Math.random() * pool.length)];

    const x = 68 + Math.random() * (W - 136);
    const targetX = W / 2 + (Math.random() - 0.5) * 260;
    const vy = cfg.baseVy + (e.wave - 1) * 6 + Math.random() * 12;
    const travelTime = Math.max(2, (DOME_Y + 20) / vy);
    const vx = (targetX - x) / travelTime;

    const verts = Array.from({ length: 8 }, () => 0.78 + Math.random() * 0.36);

    e.meteors.push({
      id: e.nextId++,
      word,
      typedIndex: 0,
      x,
      y: -26,
      vx,
      vy,
      radius: kind === 'meteor' ? 18 + Math.min(8, word.length) : 16,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.4,
      kind,
      vertices: verts,
    });
  }, []);

  const syncHud = useCallback(() => {
    const e = engineRef.current;
    const mins = Math.max((Date.now() - (e.startTime || Date.now())) / 60000, 1 / 600);
    const wpm = e.correctKeys > 0 ? Math.round(e.correctKeys / 5 / mins) : 0;
    setHud({
      score: e.score,
      wave: e.wave,
      shields: e.shields,
      combo: e.combo,
      wpm,
      freezeSec: Math.ceil(e.freezeTimer),
    });
  }, []);

  const startGame = useCallback(() => {
    const e = engineRef.current;
    e.status = 'playing';
    e.difficulty = difficulty;
    e.score = 0;
    e.wave = 1;
    e.shields = 5;
    e.combo = 1;
    e.destroyedCount = 0;
    e.spawnTimer = 0.25;
    e.freezeTimer = 0;
    e.lockedId = null;
    e.meteors = [];
    e.bolts = [];
    e.waves = [];
    e.sparks = [];
    e.startTime = Date.now();
    e.lastKeyAt = null;
    e.correctKeys = 0;
    e.turretAngle = -Math.PI / 2;

    spawnMeteor();
    syncHud();
    setStatus('playing');
    playStartSound();
  }, [difficulty, spawnMeteor, syncHud]);

  const detonateMeteor = useCallback(
    (m: MeteorTarget, bonusScore = true) => {
      const e = engineRef.current;
      const color =
        m.kind === 'shield'
          ? '#10b981'
          : m.kind === 'freeze'
            ? '#38bdf8'
            : m.kind === 'nova'
              ? '#a78bfa'
              : '#f59e0b';

      e.waves.push({
        x: m.x,
        y: m.y,
        radius: 8,
        maxRadius: m.kind === 'nova' ? 180 : 62,
        alpha: 1,
        color,
      });

      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 170;
        e.sparks.push({
          x: m.x,
          y: m.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0.75,
          color,
        });
      }

      if (bonusScore) {
        e.destroyedCount++;
        e.score += m.word.length * 15 * e.combo;
        e.combo = Math.min(10, e.combo + 1);
        e.wave = 1 + Math.floor(e.destroyedCount / 8);

        if (m.kind === 'shield') {
          e.shields = Math.min(5, e.shields + 1);
          playBounceSound(820);
        } else if (m.kind === 'freeze') {
          e.freezeTimer = 5;
          playBounceSound(660);
        } else if (m.kind === 'nova') {
          playVictorySound();
          const others = e.meteors.filter((o) => o.id !== m.id);
          others.forEach((o) => {
            e.score += o.word.length * 10;
            e.waves.push({
              x: o.x,
              y: o.y,
              radius: 6,
              maxRadius: 50,
              alpha: 0.9,
              color: '#a78bfa',
            });
          });
          e.meteors = [];
          e.lockedId = null;
          return;
        }
      }
    },
    [],
  );

  const handleTypedChar = useCallback(
    (rawChar: string) => {
      const e = engineRef.current;
      if (e.status !== 'playing') return;
      const ch = rawChar.toLowerCase();
      if (!/^[a-z]$/.test(ch)) return;

      const now = performance.now();
      const deltaMs = e.lastKeyAt !== null ? now - e.lastKeyAt : 260;
      e.lastKeyAt = now;

      let target =
        e.lockedId !== null ? e.meteors.find((m) => m.id === e.lockedId) || null : null;

      if (!target) {
        // Lock onto lowest (closest to dome) meteor matching starting char
        const candidates = e.meteors
          .filter((m) => m.word[0] === ch)
          .sort((a, b) => b.y - a.y);
        if (candidates.length === 0) {
          e.combo = 1;
          playErrorSound();
          emitFunnyError(undefined, ch);
          syncHud();
          return;
        }
        target = candidates[0];
        e.lockedId = target.id;
      }

      const expected = target.word[target.typedIndex];
      const isCorrect = ch === expected;
      recordKeyAttempt(expected, isCorrect, deltaMs);

      if (!isCorrect) {
        e.combo = 1;
        playErrorSound();
        emitFunnyError(expected, ch);
        syncHud();
        return;
      }

      resetErrorStreak();
      e.correctKeys++;
      target.typedIndex++;
      e.turretAngle = Math.atan2(target.y - DOME_Y, target.x - W / 2);

      // Fire visual plasma laser bolt from turret
      e.bolts.push({
        x: W / 2 + Math.cos(e.turretAngle) * 20,
        y: DOME_Y + Math.sin(e.turretAngle) * 20,
        tx: target.x,
        ty: target.y,
        life: 0.16,
        color: target.kind === 'meteor' ? '#06b6d4' : '#10b981',
      });

      if (target.typedIndex >= target.word.length) {
        playShootSound(true);
        const idx = e.meteors.findIndex((m) => m.id === target!.id);
        if (idx >= 0) e.meteors.splice(idx, 1);
        e.lockedId = null;
        detonateMeteor(target, true);
      } else {
        playTypingSound();
      }
      syncHud();
    },
    [detonateMeteor, syncHud],
  );

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const e = engineRef.current;
      if (
        ev.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName) &&
        ev.target !== mobileInputRef.current
      ) {
        return;
      }
      if (ev.target === mobileInputRef.current && ev.key.length === 1) return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

      if (ev.key === 'Escape' || ev.key === 'Tab') {
        if (e.status === 'playing' && e.lockedId !== null) {
          ev.preventDefault();
          e.lockedId = null;
          return;
        }
        if (ev.key === 'Escape' && (e.status === 'playing' || e.status === 'paused')) {
          ev.preventDefault();
          const next = e.status === 'playing' ? 'paused' : 'playing';
          e.status = next;
          setStatus(next);
        }
        return;
      }

      if (ev.key.length === 1 && e.status === 'playing') {
        ev.preventDefault();
        handleTypedChar(ev.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTypedChar]);

  // Physics & Render Loop
  useEffect(() => {
    if (status !== 'playing' && status !== 'paused') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTick = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.033);
      lastTs = now;
      const e = engineRef.current;

      if (e.status === 'playing') {
        const cfg = SPEED_CFG[e.difficulty];

        if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        const speedMult = e.freezeTimer > 0 ? 0.35 : 1;

        e.spawnTimer -= dt * speedMult;
        if (e.spawnTimer <= 0) {
          const interval = Math.max(0.65, cfg.spawnInterval - (e.wave - 1) * 0.09);
          e.spawnTimer = interval;
          spawnMeteor();
        }

        // Update meteors with gravity + spin
        for (let i = e.meteors.length - 1; i >= 0; i--) {
          const m = e.meteors[i];
          m.vy += cfg.gravity * dt * speedMult;
          m.x += m.vx * dt * speedMult;
          m.y += m.vy * dt * speedMult;
          m.angle += m.spin * dt;
          m.x = Math.max(46, Math.min(W - 46, m.x));

          if (m.y + m.radius >= DOME_Y) {
            if (e.lockedId === m.id) e.lockedId = null;
            e.meteors.splice(i, 1);
            detonateMeteor(m, false);

            if (m.kind === 'meteor') {
              e.shields--;
              e.combo = 1;
              playImpactSound();
              if (e.shields <= 0) {
                e.status = 'gameover';
                setStatus('gameover');
                onSaveScore(e.score, e.wave);
                if (e.score >= 300) onAddCoins(Math.min(6, Math.floor(e.score / 300)));
                playDefeatSound();
              }
              syncHud();
            }
          }
        }

        // Bolts, shockwaves, sparks
        for (let i = e.bolts.length - 1; i >= 0; i--) {
          e.bolts[i].life -= dt;
          if (e.bolts[i].life <= 0) e.bolts.splice(i, 1);
        }

        for (let i = e.waves.length - 1; i >= 0; i--) {
          const wv = e.waves[i];
          wv.radius += (wv.maxRadius - wv.radius) * 7 * dt + 45 * dt;
          wv.alpha -= dt * 2.1;
          if (wv.alpha <= 0) e.waves.splice(i, 1);
        }

        for (let i = e.sparks.length - 1; i >= 0; i--) {
          const sp = e.sparks[i];
          sp.vy += 240 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt * 1.45;
          if (sp.life <= 0) e.sparks.splice(i, 1);
        }

        hudTick += dt;
        if (hudTick >= 0.25) {
          hudTick = 0;
          syncHud();
        }
      }

      // RENDER
      ctx.fillStyle = '#080c14';
      ctx.fillRect(0, 0, W, H);

      // Starfield
      e.stars.forEach((st) => {
        ctx.fillStyle = `rgba(226, 232, 240, ${st.a})`;
        ctx.fillRect(st.x, st.y, st.r, st.r);
      });

      // Freeze atmospheric tint
      if (e.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(0, 0, W, H);
      }

      // Shield Dome Horizon
      ctx.strokeStyle = e.shields <= 1 ? 'rgba(244, 63, 94, 0.7)' : 'rgba(6, 182, 212, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, DOME_Y);
      ctx.lineTo(W, DOME_Y);
      ctx.stroke();

      // Turret Base
      ctx.save();
      ctx.translate(W / 2, DOME_Y);
      ctx.rotate(e.turretAngle);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(0, -4, 24, 8);
      ctx.restore();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(W / 2, DOME_Y, 18, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Target Lock Dashed Line
      const locked = e.lockedId !== null ? e.meteors.find((m) => m.id === e.lockedId) : null;
      if (locked) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(W / 2, DOME_Y);
        ctx.lineTo(locked.x, locked.y);
        ctx.stroke();
        ctx.restore();
      }

      // Laser Bolts
      e.bolts.forEach((b) => {
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = Math.max(0, b.life / 0.16);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.tx, b.ty);
        ctx.stroke();
        ctx.restore();
      });

      // Meteors & Word Badges
      e.meteors.forEach((m) => {
        const isLocked = m.id === e.lockedId;
        const fill =
          m.kind === 'shield'
            ? '#065f46'
            : m.kind === 'freeze'
              ? '#0c4a6e'
              : m.kind === 'nova'
                ? '#4c1d95'
                : '#1e293b';
        const stroke =
          isLocked
            ? '#22d3ee'
            : m.kind === 'shield'
              ? '#10b981'
              : m.kind === 'freeze'
                ? '#38bdf8'
                : m.kind === 'nova'
                  ? '#a78bfa'
                  : '#f59e0b';

        // Polygon rock/pod
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle);
        ctx.beginPath();
        m.vertices.forEach((v, idx) => {
          const ang = (idx / m.vertices.length) * Math.PI * 2;
          const r = m.radius * v;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isLocked ? 2.5 : 1.75;
        ctx.stroke();
        ctx.restore();

        // Word Pill Label above Meteor
        ctx.font = '700 14px "JetBrains Mono", monospace';
        const textW = ctx.measureText(m.word).width;
        const boxW = textW + 16;
        const boxH = 24;
        const boxX = Math.max(8, Math.min(W - boxW - 8, m.x - boxW / 2));
        const boxY = Math.max(6, m.y - m.radius - 30);

        ctx.fillStyle = isLocked ? 'rgba(8, 51, 68, 0.95)' : 'rgba(9, 13, 20, 0.92)';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 6);
        ctx.fill();
        ctx.strokeStyle = isLocked ? '#22d3ee' : 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Draw typed prefix in emerald, next char in cyan, remainder in white
        const typedPart = m.word.slice(0, m.typedIndex);
        const remPart = m.word.slice(m.typedIndex);
        let cursorX = boxX + 8;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        if (typedPart) {
          ctx.fillStyle = '#34d399';
          ctx.fillText(typedPart, cursorX, boxY + boxH / 2);
          cursorX += ctx.measureText(typedPart).width;
        }
        if (remPart) {
          ctx.fillStyle = isLocked ? '#22d3ee' : '#f8fafc';
          ctx.fillText(remPart[0], cursorX, boxY + boxH / 2);
          cursorX += ctx.measureText(remPart[0]).width;
          if (remPart.length > 1) {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillText(remPart.slice(1), cursorX, boxY + boxH / 2);
          }
        }
      });

      // Shockwaves
      e.waves.forEach((wv) => {
        ctx.save();
        ctx.strokeStyle = wv.color;
        ctx.globalAlpha = Math.max(0, wv.alpha);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(wv.x, wv.y, wv.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Sparks
      e.sparks.forEach((sp) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
        ctx.restore();
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [detonateMeteor, onAddCoins, onSaveScore, spawnMeteor, status, syncHud]);

  if (status === 'start') {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#111722] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <button
              type="button"
              onClick={onBackToHub}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Typing Games</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Meteor Word Defense 2D
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Gravity-Accelerated Word Meteors · Laser Target Lock · Power-Up Pods
            </p>
          </div>
          <div className="font-mono-tabular text-xs text-slate-400">
            High Score: <strong className="text-amber-400">{scores.defenseBestScore}</strong>
            <span className="mx-2" aria-hidden="true">·</span>
            Best Wave: <strong className="text-cyan-400">{scores.defenseBestWave}</strong>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#090d14] p-5">
            <h3 className="font-display text-base font-bold text-white">How to Play</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>Type the first letter of any falling meteor to lock your plasma turret onto it.</li>
              <li>Finish typing the word to shatter the meteor before it breaches your shield dome.</li>
              <li>Type green Shield, blue Freeze, or violet Nova pods for special tactical boosts.</li>
              <li>Press Tab or Esc anytime to switch target lock or pause the wave.</li>
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#090d14] p-5">
            <div>
              <div className="text-xs font-semibold text-slate-400">Word & Speed Difficulty</div>
              <div className="mt-2 flex gap-2">
                {(['cadet', 'striker', 'overdrive'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-lg border px-4 py-2 text-xs font-semibold capitalize ${
                      difficulty === d
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                        : 'border-white/10 bg-[#111722] text-slate-400 hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-4 w-4" />
                <span>Launch Defense</span>
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-3 text-sm font-medium text-slate-300 hover:text-white"
              >
                Back
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#111722] px-5 py-3">
        <div className="flex flex-wrap items-center gap-5 font-mono-tabular text-sm">
          <div>
            <span className="text-slate-400">Score: </span>
            <strong className="text-cyan-400">{hud.score}</strong>
          </div>
          <div>
            <span className="text-slate-400">Wave: </span>
            <strong className="text-white">{hud.wave}</strong>
          </div>
          <div>
            <span className="text-slate-400">WPM: </span>
            <strong className="text-emerald-400">{hud.wpm}</strong>
          </div>
          <div>
            <span className="text-slate-400">Combo: </span>
            <strong className="text-amber-400">{hud.combo}×</strong>
          </div>
          <div>
            <span className="text-slate-400">Shields: </span>
            <strong className="text-rose-400">{hud.shields}/5</strong>
          </div>
          {hud.freezeSec > 0 && (
            <span className="text-xs font-semibold text-sky-300">Freeze {hud.freezeSec}s</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => mobileInputRef.current?.focus()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 sm:hidden"
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>Keyboard</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = status === 'playing' ? 'paused' : 'playing';
              engineRef.current.status = next;
              setStatus(next);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white"
          >
            {status === 'playing' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{status === 'playing' ? 'Pause' : 'Resume'}</span>
          </button>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Hidden mobile keyboard input */}
      <input
        ref={mobileInputRef}
        type="text"
        value=""
        aria-label="Mobile meteor typing input"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          const val = e.target.value;
          for (const ch of val) handleTypedChar(ch);
        }}
        className="sr-only"
      />

      {/* Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#080c14]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={() => mobileInputRef.current?.focus()}
          className="mx-auto block aspect-[760/440] w-full max-w-[760px] cursor-text"
        />

        {status === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75">
            <h3 className="font-display text-2xl font-bold text-white">Defense Paused</h3>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  engineRef.current.status = 'playing';
                  setStatus('playing');
                }}
                className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current.status = 'start';
                  setStatus('start');
                }}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-2 text-sm font-medium text-slate-200"
              >
                Quit
              </button>
            </div>
          </div>
        )}

        {status === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 p-4 text-center">
            <h3 className="font-display text-3xl font-bold text-rose-400">Dome Breached</h3>
            <p className="font-mono-tabular text-sm text-slate-300">
              Final Score: <strong className="text-cyan-400">{hud.score}</strong> · Wave {hud.wave} · {hud.wpm} WPM
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 hover:text-white"
              >
                Back to Games
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-slate-400">
        Type any meteor word directly on your keyboard · Press Tab to switch lock target
      </p>
    </div>
  );
}

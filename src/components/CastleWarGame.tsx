import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, RotateCcw, Shield, Swords } from 'lucide-react';
import type { GameScores } from '../types';
import {
  playDefeatSound,
  playErrorSound,
  playImpactSound,
  playShootSound,
  playStartSound,
  playTypingSound,
  playVictorySound,
} from '../utils/sound';
import { recordKeyAttempt } from '../utils/storage';
import { emitFunnyError, resetErrorStreak } from '../utils/funnyErrors';

const PLAYER_KING_IMG = '/src/assets/images/player_king_emblem_1796922537501.jpg';
const AI_KING_IMG = '/src/assets/images/ai_king_emblem_1796922536889.jpg';
const VICTORY_CROWN_IMG = '/src/assets/images/victory_crown_emblem_1796922537050.jpg';

type Difficulty = 'easy' | 'medium' | 'hard';
type ScreenState = 'setup' | 'playing' | 'paused' | 'ended';

const WORD_BANKS: Record<Difficulty, string[]> = {
  easy: [
    'code', 'fast', 'type', 'fire', 'king', 'blue', 'cyan', 'war', 'hero', 'game',
    'star', 'neon', 'glow', 'rule', 'win', 'cast', 'jump', 'dash', 'bold', 'dark',
    'core', 'rank', 'gold', 'iron', 'link', 'rush', 'wave', 'shield', 'power', 'storm',
  ],
  medium: [
    'knowledge', 'power', 'victory', 'castle', 'conquer', 'battle', 'warrior', 'kingdom',
    'fortress', 'defense', 'strike', 'plasma', 'fireball', 'accuracy', 'command',
    'futuristic', 'overdrive', 'champion', 'throne', 'challenge', 'tactical', 'counter',
  ],
  hard: [
    'sovereignty', 'destruction', 'annihilation', 'cybernetics', 'unstoppable',
    'architectural', 'simultaneous', 'jurisdiction', 'electrifying', 'extraordinary',
    'optimization', 'fortification', 'overwhelming', 'invincible', 'catapult',
  ],
};

const AI_CHAR_DELAY: Record<Difficulty, number> = {
  easy: 340,
  medium: 235,
  hard: 175,
};

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  targetX: number;
  rotation: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  decay: number;
  color: string;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

interface FloatingDmg {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

interface CastleWarGameProps {
  scores: GameScores;
  onRecordMatch: (won: boolean, wpm: number) => void;
  onAddCoins: (amount: number) => void;
  onBackToHub: () => void;
}

export default function CastleWarGame({
  scores,
  onRecordMatch,
  onAddCoins,
  onBackToHub,
}: CastleWarGameProps) {
  const [screen, setScreen] = useState<ScreenState>('setup');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [matchMinutes, setMatchMinutes] = useState<number>(5);

  const [playerHp, setPlayerHp] = useState(100);
  const [aiHp, setAiHp] = useState(100);
  const [timeRemaining, setTimeRemaining] = useState(300);

  const [playerWord, setPlayerWord] = useState('');
  const [playerIdx, setPlayerIdx] = useState(0);
  const [playerFlashErr, setPlayerFlashErr] = useState(false);

  const [aiWord, setAiWord] = useState('');
  const [aiIdx, setAiIdx] = useState(0);

  const [imgFallback, setImgFallback] = useState<{ p: boolean; a: boolean; c: boolean }>({
    p: false,
    a: false,
    c: false,
  });

  const [summary, setSummary] = useState<{
    won: boolean;
    wpm: number;
    acc: number;
    words: number;
    damage: number;
    duration: string;
    diff: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const gameRef = useRef({
    screen: 'setup' as ScreenState,
    difficulty: 'medium' as Difficulty,
    playerHp: 100,
    aiHp: 100,
    timeRemaining: 300,
    wordsTyped: 0,
    correctChars: 0,
    totalChars: 0,
    startTime: 0,
    playerWord: '',
    playerIdx: 0,
    aiWord: '',
    aiIdx: 0,
    projectiles: [] as Projectile[],
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    floatingDmgs: [] as FloatingDmg[],
    playerShake: 0,
    aiShake: 0,
    tick: 0,
  });

  const pickWord = useCallback((diff: Difficulty) => {
    const bank = WORD_BANKS[diff];
    return bank[Math.floor(Math.random() * bank.length)];
  }, []);

  const spawnProjectile = useCallback((fromPlayer: boolean) => {
    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth || 760 : 760;
    const h = canvas ? canvas.clientHeight || 260 : 260;

    const startX = fromPlayer ? 120 : w - 120;
    const targetX = fromPlayer ? w - 120 : 120;
    const startY = h - 95;

    // Parabolic ballistic flight: flightTime = 1.25s, gravity = 520 px/s^2
    const flightTime = 1.25;
    const gravity = 520;
    const vx = (targetX - startX) / flightTime;
    const vy = -0.5 * gravity * flightTime;

    gameRef.current.projectiles.push({
      x: startX,
      y: startY,
      vx,
      vy,
      fromPlayer,
      targetX,
      rotation: 0,
    });
    playShootSound(fromPlayer);
  }, []);

  const finishBattle = useCallback(
    (won: boolean) => {
      const g = gameRef.current;
      if (g.screen === 'ended') return;
      g.screen = 'ended';
      setScreen('ended');

      const elapsedSec = Math.max(1, Math.floor((Date.now() - g.startTime) / 1000));
      const wpm = Math.round(g.correctChars / 5 / (elapsedSec / 60)) || 0;
      const acc = g.totalChars > 0 ? Math.round((g.correctChars / g.totalChars) * 100) : 100;
      const damage = 100 - g.aiHp;
      const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const ss = String(elapsedSec % 60).padStart(2, '0');

      onRecordMatch(won, wpm);
      if (won) {
        onAddCoins(3);
        playVictorySound();
      } else {
        playDefeatSound();
      }

      setSummary({
        won,
        wpm,
        acc,
        words: g.wordsTyped,
        damage,
        duration: `${mm}:${ss}`,
        diff: g.difficulty.toUpperCase(),
      });
    },
    [onAddCoins, onRecordMatch],
  );

  const startBattle = useCallback(() => {
    const g = gameRef.current;
    const pWord = pickWord(difficulty);
    const aWord = pickWord(difficulty);

    g.screen = 'playing';
    g.difficulty = difficulty;
    g.playerHp = 100;
    g.aiHp = 100;
    g.timeRemaining = matchMinutes * 60;
    g.wordsTyped = 0;
    g.correctChars = 0;
    g.totalChars = 0;
    g.startTime = Date.now();
    g.playerWord = pWord;
    g.playerIdx = 0;
    g.aiWord = aWord;
    g.aiIdx = 0;
    g.projectiles = [];
    g.particles = [];
    g.shockwaves = [];
    g.floatingDmgs = [];
    g.playerShake = 0;
    g.aiShake = 0;

    setPlayerHp(100);
    setAiHp(100);
    setTimeRemaining(matchMinutes * 60);
    setPlayerWord(pWord);
    setPlayerIdx(0);
    setAiWord(aWord);
    setAiIdx(0);
    setSummary(null);
    setScreen('playing');
    playStartSound();
  }, [difficulty, matchMinutes, pickWord]);

  const handlePlayerChar = useCallback(
    (ch: string) => {
      const g = gameRef.current;
      if (g.screen !== 'playing' || !g.playerWord) return;
      if (ch.length !== 1) return;

      g.totalChars++;
      const expected = g.playerWord[g.playerIdx];
      const isHit = ch === expected;
      recordKeyAttempt(expected, isHit, 250);

      if (isHit) {
        g.correctChars++;
        g.playerIdx++;
        resetErrorStreak();
        playTypingSound();

        if (g.playerIdx >= g.playerWord.length) {
          g.wordsTyped++;
          spawnProjectile(true);
          g.aiHp = Math.max(0, g.aiHp - 10);
          setAiHp(g.aiHp);

          if (g.aiHp <= 0) {
            setPlayerIdx(g.playerIdx);
            finishBattle(true);
            return;
          }

          const nextW = pickWord(g.difficulty);
          g.playerWord = nextW;
          g.playerIdx = 0;
          setPlayerWord(nextW);
          setPlayerIdx(0);
        } else {
          setPlayerIdx(g.playerIdx);
        }
      } else {
        playErrorSound();
        emitFunnyError(expected, ch);
        setPlayerFlashErr(true);
        window.setTimeout(() => setPlayerFlashErr(false), 180);
      }
    },
    [finishBattle, pickWord, spawnProjectile],
  );

  // Keyboard listener during active play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameRef.current.screen !== 'playing') return;
      if (
        e.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) &&
        e.target !== mobileInputRef.current
      ) {
        return;
      }
      if (e.target === mobileInputRef.current && e.key.length === 1) return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.key === 'Tab') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        gameRef.current.screen = 'paused';
        setScreen('paused');
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        handlePlayerChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayerChar]);

  // Countdown timer & AI typing ticker
  useEffect(() => {
    if (screen !== 'playing') return;

    const timerId = window.setInterval(() => {
      const g = gameRef.current;
      if (g.screen !== 'playing') return;
      g.timeRemaining = Math.max(0, g.timeRemaining - 1);
      setTimeRemaining(g.timeRemaining);
      if (g.timeRemaining <= 0) {
        finishBattle(g.playerHp >= g.aiHp);
      }
    }, 1000);

    const aiIntervalId = window.setInterval(() => {
      const g = gameRef.current;
      if (g.screen !== 'playing' || !g.aiWord) return;
      g.aiIdx++;
      if (g.aiIdx >= g.aiWord.length) {
        spawnProjectile(false);
        g.playerHp = Math.max(0, g.playerHp - 10);
        setPlayerHp(g.playerHp);
        if (g.playerHp <= 0) {
          setAiIdx(g.aiIdx);
          finishBattle(false);
          return;
        }
        const nextAi = pickWord(g.difficulty);
        g.aiWord = nextAi;
        g.aiIdx = 0;
        setAiWord(nextAi);
        setAiIdx(0);
      } else {
        setAiIdx(g.aiIdx);
      }
    }, AI_CHAR_DELAY[difficulty]);

    return () => {
      clearInterval(timerId);
      clearInterval(aiIntervalId);
    };
  }, [difficulty, finishBattle, pickWord, screen, spawnProjectile]);

  // Canvas 2D Physics & Battlefield Render Loop
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 800;
      const h = 260;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawCastle = (x: number, groundY: number, isPlayer: boolean) => {
      const stroke = isPlayer ? '#06b6d4' : '#f43f5e';
      const banner = isPlayer ? '#0ea5e9' : '#f97316';
      ctx.save();
      ctx.translate(x, groundY - 105);

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;

      // Central Keep
      ctx.fillRect(14, 28, 56, 77);
      ctx.strokeRect(14, 28, 56, 77);
      // Side Towers
      ctx.fillRect(0, 10, 22, 95);
      ctx.strokeRect(0, 10, 22, 95);
      ctx.fillRect(62, 10, 22, 95);
      ctx.strokeRect(62, 10, 22, 95);

      // Battlements
      for (let bx = 0; bx < 84; bx += 14) {
        ctx.fillRect(bx, 0, 9, 10);
        ctx.strokeRect(bx, 0, 9, 10);
      }

      // Glowing windows
      ctx.fillStyle = stroke;
      ctx.fillRect(36, 48, 12, 20);
      ctx.fillRect(7, 28, 8, 12);
      ctx.fillRect(69, 28, 8, 12);

      // Flag
      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(42, -24);
      ctx.stroke();

      ctx.fillStyle = banner;
      ctx.beginPath();
      ctx.moveTo(42, -24);
      ctx.lineTo(64, -16);
      ctx.lineTo(42, -8);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const g = gameRef.current;
      const w = canvas.clientWidth || 760;
      const h = 260;

      if (g.screen === 'playing') {
        g.tick += dt;
        if (g.playerShake > 0) g.playerShake = Math.max(0, g.playerShake - dt * 30);
        if (g.aiShake > 0) g.aiShake = Math.max(0, g.aiShake - dt * 30);

        const gravity = 520;
        for (let i = g.projectiles.length - 1; i >= 0; i--) {
          const p = g.projectiles[i];
          p.vy += gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += dt * (p.fromPlayer ? 8 : -8);

          // Smoke/spark trail
          g.particles.push({
            x: p.x + (Math.random() - 0.5) * 4,
            y: p.y + (Math.random() - 0.5) * 4,
            vx: -p.vx * 0.08 + (Math.random() - 0.5) * 30,
            vy: (Math.random() - 0.5) * 30,
            r: 2 + Math.random() * 2.5,
            life: 0.5,
            decay: 1.8,
            color: p.fromPlayer ? '#f59e0b' : '#06b6d4',
          });

          const hitTarget = p.fromPlayer ? p.x >= w - 120 : p.x <= 120;
          if (hitTarget || p.y >= h - 30) {
            playImpactSound();
            if (p.fromPlayer) g.aiShake = 10;
            else g.playerShake = 10;

            const impactColor = p.fromPlayer ? '#f59e0b' : '#f43f5e';
            g.shockwaves.push({
              x: p.targetX,
              y: h - 90,
              r: 8,
              alpha: 0.9,
              color: impactColor,
            });
            g.floatingDmgs.push({
              x: p.targetX,
              y: h - 135,
              text: '-10 HP',
              color: impactColor,
              alpha: 1,
            });

            for (let k = 0; k < 20; k++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 60 + Math.random() * 140;
              g.particles.push({
                x: p.targetX,
                y: h - 90,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 40,
                r: 2 + Math.random() * 3.5,
                life: 1,
                decay: 1.6,
                color: k % 3 === 0 ? '#ffffff' : impactColor,
              });
            }

            g.projectiles.splice(i, 1);
          }
        }

        for (let i = g.particles.length - 1; i >= 0; i--) {
          const pt = g.particles[i];
          pt.vy += 160 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= pt.decay * dt;
          if (pt.life <= 0) g.particles.splice(i, 1);
        }

        for (let i = g.shockwaves.length - 1; i >= 0; i--) {
          const sw = g.shockwaves[i];
          sw.r += 160 * dt;
          sw.alpha -= 2.2 * dt;
          if (sw.alpha <= 0) g.shockwaves.splice(i, 1);
        }

        for (let i = g.floatingDmgs.length - 1; i >= 0; i--) {
          const fd = g.floatingDmgs[i];
          fd.y -= 35 * dt;
          fd.alpha -= 1.2 * dt;
          if (fd.alpha <= 0) g.floatingDmgs.splice(i, 1);
        }
      }

      // Draw Sky & Ground
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#090d16');
      sky.addColorStop(0.65, '#12182b');
      sky.addColorStop(1, '#0c1524');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      const stars = [
        [0.12, 0.18], [0.28, 0.35], [0.44, 0.14], [0.62, 0.28],
        [0.78, 0.16], [0.88, 0.38], [0.34, 0.52], [0.55, 0.45],
      ];
      stars.forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx * w, sy * h, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Ground line
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h - 24);
      ctx.lineTo(w, h - 24);
      ctx.stroke();

      // Castles with shake
      const pSx = g.playerShake > 0 ? (Math.random() - 0.5) * g.playerShake : 0;
      const aSx = g.aiShake > 0 ? (Math.random() - 0.5) * g.aiShake : 0;
      drawCastle(36 + pSx, h - 24, true);
      drawCastle(w - 120 + aSx, h - 24, false);

      // Projectiles
      g.projectiles.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const col = p.fromPlayer ? '#f59e0b' : '#06b6d4';
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Shockwaves
      g.shockwaves.forEach((sw) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Particles
      g.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Floating Damage Text
      g.floatingDmgs.forEach((fd) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fd.alpha);
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillStyle = fd.color;
        ctx.textAlign = 'center';
        ctx.fillText(fd.text, fd.x, fd.y);
        ctx.restore();
      });

      rafId = requestAnimationFrame(frame);
    };

    resize();
    rafId = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [screen]);

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  if (screen === 'setup') {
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
              <span>Back to 2D Games</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Castle Typing War
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Two Kings · 100 HP Castles · Ballistic Projectile Siege
            </p>
          </div>
          <div className="font-mono-tabular text-xs text-slate-400">
            Wins: <strong className="text-amber-400">{scores.castleWins}</strong>
            <span className="mx-2" aria-hidden="true">·</span>
            Best WPM: <strong className="text-cyan-400">{scores.castleBestWpm || '—'}</strong>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Commander Showcase */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#090d14] p-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center rounded-xl border border-cyan-500/25 bg-[#111722] p-4 text-center">
                {!imgFallback.p ? (
                  <img
                    src={PLAYER_KING_IMG}
                    alt="Player King Commander"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFallback((s) => ({ ...s, p: true }))}
                    className="h-24 w-24 rounded-full border-2 border-cyan-400 object-cover"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-cyan-400 bg-cyan-500/10 text-cyan-400">
                    <Shield className="h-10 w-10" />
                  </div>
                )}
                <div className="mt-3 font-display text-sm font-bold text-cyan-300">Player King</div>
                <div className="text-xs text-slate-400">100 HP · Fireball Volley</div>
              </div>

              <div className="flex flex-col items-center rounded-xl border border-rose-500/25 bg-[#111722] p-4 text-center">
                {!imgFallback.a ? (
                  <img
                    src={AI_KING_IMG}
                    alt="Rival AI Warlord"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFallback((s) => ({ ...s, a: true }))}
                    className="h-24 w-24 rounded-full border-2 border-rose-500 object-cover"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-rose-500 bg-rose-500/10 text-rose-400">
                    <Swords className="h-10 w-10" />
                  </div>
                )}
                <div className="mt-3 font-display text-sm font-bold text-rose-400">AI Warlord</div>
                <div className="text-xs text-slate-400">100 HP · Icebolt Barrage</div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-400">Match Length</div>
                <div className="flex gap-2">
                  {[2, 5, 10].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setMatchMinutes(min)}
                      className={`rounded-lg border px-3 py-1.5 font-mono-tabular text-xs font-semibold ${
                        matchMinutes === min
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                          : 'border-white/10 bg-[#111722] text-slate-400 hover:text-white'
                      }`}
                    >
                      {min} Min
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-400">Difficulty</div>
                <div className="flex gap-2">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize ${
                        difficulty === d
                          ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#111722] text-slate-400 hover:text-white'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Rules Panel */}
          <div className="rounded-xl border border-white/10 bg-[#090d14] p-5">
            <h3 className="font-display text-base font-bold text-white">Battle Rules</h3>
            <ol className="mt-3 space-y-2 text-sm text-slate-300">
              <li>1. Both castles start with 100 HP and a royal crown.</li>
              <li>2. Type the active word on your side accurately using your keyboard.</li>
              <li>3. Every completed word launches a parabolic fireball at the AI castle (-10 HP).</li>
              <li>4. The AI King types at its chosen difficulty speed and fires icebolts back.</li>
              <li>5. Destroy the enemy castle first—or hold higher HP when time expires—to win +3 coins.</li>
            </ol>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={startBattle}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <Swords className="h-4 w-4" />
                <span>Start Battle</span>
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-3 text-sm font-medium text-slate-300 hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Battle HUD */}
      <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-white/10 bg-[#111722] p-4 sm:grid-cols-[1fr_auto_1fr]">
        {/* Player Side */}
        <div className="flex items-center gap-3">
          {!imgFallback.p ? (
            <img
              src={PLAYER_KING_IMG}
              alt="Player King"
              referrerPolicy="no-referrer"
              onError={() => setImgFallback((s) => ({ ...s, p: true }))}
              className="h-12 w-12 rounded-full border-2 border-cyan-400 object-cover shrink-0"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-cyan-400 bg-cyan-500/15 text-cyan-300 shrink-0">
              <Shield className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-cyan-300">Player</span>
              <span className="font-mono-tabular text-slate-200">{playerHp} / 100 HP</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-cyan-400 transition-all duration-200"
                style={{ width: `${playerHp}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Timer & Pause */}
        <div className="flex items-center justify-center gap-3">
          <div className="rounded-xl border border-white/10 bg-[#090d14] px-4 py-2 text-center">
            <div
              className={`font-mono-tabular text-xl font-bold ${
                timeRemaining <= 30 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {formatTimer(timeRemaining)}
            </div>
            <div className="text-[10px] text-slate-400">Time Left</div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = screen === 'playing' ? 'paused' : 'playing';
              gameRef.current.screen = next;
              setScreen(next);
            }}
            aria-label={screen === 'playing' ? 'Pause battle' : 'Resume battle'}
            className="rounded-xl border border-white/15 bg-slate-900 p-3 text-slate-200 hover:text-white min-h-[44px] min-w-[44px]"
          >
            {screen === 'playing' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        </div>

        {/* AI Side */}
        <div className="flex flex-row-reverse items-center gap-3 sm:flex-row">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="font-mono-tabular text-slate-200">{aiHp} / 100 HP</span>
              <span className="text-rose-400">AI King</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-rose-500 transition-all duration-200"
                style={{ width: `${aiHp}%` }}
              />
            </div>
          </div>
          {!imgFallback.a ? (
            <img
              src={AI_KING_IMG}
              alt="AI King"
              referrerPolicy="no-referrer"
              onError={() => setImgFallback((s) => ({ ...s, a: true }))}
              className="h-12 w-12 rounded-full border-2 border-rose-500 object-cover shrink-0"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-rose-500 bg-rose-500/15 text-rose-400 shrink-0">
              <Swords className="h-5 w-5" />
            </div>
          )}
        </div>
      </div>

      {/* 2D Physics Battlefield Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#090d16]">
        <canvas ref={canvasRef} className="block h-[260px] w-full" />
        {screen === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75">
            <h3 className="font-display text-2xl font-bold text-white">Battle Paused</h3>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  gameRef.current.screen = 'playing';
                  setScreen('playing');
                }}
                className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  gameRef.current.screen = 'setup';
                  setScreen('setup');
                }}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-2 text-sm font-medium text-slate-200 hover:text-white"
              >
                Exit Match
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Typing Command Boxes */}
      <div className="grid gap-4 md:grid-cols-2">
        <div
          onClick={() => mobileInputRef.current?.focus()}
          className={`rounded-2xl border bg-[#111722] p-5 transition-colors cursor-text ${
            playerFlashErr ? 'border-rose-500' : 'border-cyan-500/35'
          }`}
        >
          <input
            ref={mobileInputRef}
            type="text"
            value=""
            aria-label="Castle war mobile typing input"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              const val = e.target.value;
              if (val.length > 0) {
                for (const ch of val) handlePlayerChar(ch);
              }
            }}
            className="sr-only"
          />
          <div className="flex items-center justify-between text-xs font-semibold text-cyan-400">
            <span>Type Word to Fire</span>
            <span className="text-slate-400">Tap here on mobile to type</span>
          </div>
          <div className="mt-3 flex min-h-[56px] items-center rounded-xl border border-white/10 bg-[#090d14] px-4 py-3 font-mono-tabular text-2xl tracking-wide">
            {playerWord.split('').map((ch, idx) => (
              <span
                key={idx}
                className={
                  idx < playerIdx
                    ? 'text-emerald-400'
                    : idx === playerIdx
                      ? 'border-b-2 border-cyan-400 text-white'
                      : 'text-slate-500'
                }
              >
                {ch}
              </span>
            ))}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full bg-cyan-400 transition-all duration-100"
              style={{
                width: `${playerWord.length ? (playerIdx / playerWord.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-rose-500/25 bg-[#111722] p-5">
          <div className="text-xs font-semibold text-rose-400">AI King Progress</div>
          <div className="mt-3 flex min-h-[56px] items-center rounded-xl border border-white/10 bg-[#090d14] px-4 py-3 font-mono-tabular text-2xl tracking-wide">
            {aiWord.split('').map((ch, idx) => (
              <span
                key={idx}
                className={
                  idx < aiIdx
                    ? 'text-rose-400'
                    : idx === aiIdx
                      ? 'border-b-2 border-rose-400 text-slate-200'
                      : 'text-slate-600'
                }
              >
                {ch}
              </span>
            ))}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full bg-rose-500 transition-all duration-100"
              style={{ width: `${aiWord.length ? (aiIdx / aiWord.length) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* End-of-Match Overlay */}
      {screen === 'ended' && summary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#111722] p-6 text-center shadow-2xl">
            {summary.won && !imgFallback.c ? (
              <img
                src={VICTORY_CROWN_IMG}
                alt="Victory Crown"
                referrerPolicy="no-referrer"
                onError={() => setImgFallback((s) => ({ ...s, c: true }))}
                className="mx-auto h-24 w-24 rounded-xl border border-amber-400/40 object-cover"
              />
            ) : (
              <div className="text-5xl">{summary.won ? '👑' : '🏰'}</div>
            )}

            <h2
              className={`mt-3 font-display text-3xl font-extrabold ${
                summary.won ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {summary.won ? 'Victory' : 'Defeat'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {summary.won
                ? 'Enemy Castle Destroyed · +3 Coins Earned'
                : 'Your Castle Has Fallen'}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                { label: 'WPM', val: summary.wpm },
                { label: 'Accuracy', val: `${summary.acc}%` },
                { label: 'Words', val: summary.words },
                { label: 'Damage', val: `${summary.damage}%` },
                { label: 'Duration', val: summary.duration },
                { label: 'Difficulty', val: summary.diff },
              ].map((st) => (
                <div key={st.label} className="rounded-xl border border-white/10 bg-[#090d14] p-3">
                  <div className="font-mono-tabular text-lg font-bold text-white">{st.val}</div>
                  <div className="text-[11px] text-slate-400">{st.label}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startBattle}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameRef.current.screen = 'setup';
                  setScreen('setup');
                }}
                className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:text-white"
              >
                Change Setup
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white"
              >
                Back to Games
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

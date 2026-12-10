import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Gamepad2, GraduationCap, Keyboard, Trophy } from 'lucide-react';
import type { AppPage, AppSettings } from '../types';
import { playStartSound } from '../utils/sound';

interface WelcomeViewProps {
  coins: number;
  settings: AppSettings;
  onNavigate: (page: AppPage) => void;
  onOpenSettings: () => void;
}

export default function WelcomeView({
  coins,
  settings,
  onNavigate,
  onOpenSettings,
}: WelcomeViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motionEnabled = settings.bgMotion && !prefersReduced;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let mouseX = -999;
    let mouseY = -999;

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      speed: number;
      drift: number;
      color: string;
      alpha: number;
    }

    let particles: Particle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : 640;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = width < 700 ? 32 : 65;
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        r: Math.random() * 1.8 + 0.8,
        speed: Math.random() * 0.35 + 0.1,
        drift: (Math.random() - 0.5) * 0.2,
        color: Math.random() < 0.65 ? '6, 182, 212' : '245, 158, 11',
        alpha: Math.random() * 0.45 + 0.2,
      }));
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const mdx = mouseX - p.x;
        const mdy = mouseY - p.y;
        const mdist = Math.hypot(mdx, mdy);

        if (mdist < 130 && mdist > 0) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouseX, mouseY);
          ctx.strokeStyle = `rgba(6, 182, 212, ${(1 - mdist / 130) * 0.35})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();

          const force = (130 - mdist) / 130;
          p.vx -= (mdx / mdist) * force * 0.45;
          p.vy -= (mdy / mdist) * force * 0.45;
        }

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          if (dist < 95) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(6, 182, 212, ${(1 - dist / 95) * 0.16})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }

        if (motionEnabled) {
          p.x += p.vx + p.drift;
          p.y += p.vy - p.speed;
          p.vx *= 0.92;
          p.vy *= 0.92;
          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.fill();
      }

      if (motionEnabled) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };

    resize();
    drawFrame();
    window.addEventListener('resize', resize);
    canvas.parentElement?.addEventListener('pointermove', handlePointerMove);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.parentElement?.removeEventListener('pointermove', handlePointerMove);
    };
  }, [settings.bgMotion]);

  const handleLaunch = (page: AppPage) => {
    playStartSound();
    onNavigate(page);
  };

  return (
    <div className="relative">
      {/* Hero Showcase */}
      <section className="relative overflow-hidden border-b border-white/10">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="font-mono-tabular text-xs font-medium tracking-wider text-cyan-400">
              28 Letter Courses · Speed Trainer · 2D & 3D Typing Games · {coins} Coins
            </p>

            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl text-balance">
              Learn Every Key Letter by Letter. Play 2D & 3D Typing Games.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Start from Home Row (asdf jkl;) and unlock all 26 letters one key at a time with a
              live finger-guidance keyboard—then test your speed in 2D typing sieges, falling word
              meteors, and a 3D WebGL typing arena.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => handleLaunch('courses')}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition-transform hover:-translate-y-0.5 hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <span>Start A–Z Courses</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => handleLaunch('trainer')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-cyan-400/60 hover:bg-slate-800"
              >
                <span>Free Typing Trainer</span>
              </button>

              <button
                type="button"
                onClick={() => handleLaunch('games')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-cyan-400/60 hover:bg-slate-800"
              >
                <span>Play 2D & 3D Typing Games</span>
              </button>
            </div>

            <div className="mt-6 flex items-center justify-center gap-6 text-xs text-slate-400">
              <button
                type="button"
                onClick={onOpenSettings}
                className="hover:text-white underline underline-offset-4"
              >
                Audio & Motion Settings
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="hover:text-white underline underline-offset-4"
              >
                About Project
              </button>
              <span aria-hidden="true">·</span>
              <span>Created by Matheesh Kumar</span>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Grid */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Explore the Suite
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Four integrated modules built around touch-typing mastery, analytics, and typing arcade games.
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => handleLaunch('courses')}
            className="group flex flex-col items-start rounded-xl border border-white/10 bg-[#111722] p-6 text-left transition-colors hover:border-amber-400/50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
              <GraduationCap className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-white group-hover:text-amber-300">
              Letter Courses (A–Z)
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              28 progressive lessons from (asdf jkl;) adding one letter at a time with live finger guidance.
            </p>
            <span className="mt-4 text-xs font-semibold text-amber-400">Start Lessons →</span>
          </button>

          <button
            type="button"
            onClick={() => handleLaunch('trainer')}
            className="group flex flex-col items-start rounded-xl border border-white/10 bg-[#111722] p-6 text-left transition-colors hover:border-cyan-400/50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
              <Keyboard className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-white group-hover:text-cyan-300">
              Typing Trainer
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Free drills for letters, numbers, symbols, custom paragraphs, timed tests, and AI races.
            </p>
            <span className="mt-4 text-xs font-semibold text-cyan-400">Open Trainer →</span>
          </button>

          <button
            type="button"
            onClick={() => handleLaunch('games')}
            className="group flex flex-col items-start rounded-xl border border-white/10 bg-[#111722] p-6 text-left transition-colors hover:border-emerald-400/50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-white group-hover:text-emerald-300">
              2D & 3D Typing Games
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Play Castle Typing War 2D, Meteor Word Defense 2D, and Vector Type 3D WebGL arena.
            </p>
            <span className="mt-4 text-xs font-semibold text-emerald-400">Play Typing Games →</span>
          </button>

          <button
            type="button"
            onClick={() => handleLaunch('scores')}
            className="group flex flex-col items-start rounded-xl border border-white/10 bg-[#111722] p-6 text-left transition-colors hover:border-white/30"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 text-slate-200">
              <Trophy className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-white group-hover:text-cyan-300">
              Heat Map & Scores
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Inspect per-key accuracy heat maps, finger accuracy bars, weak-key drills, and high scores.
            </p>
            <span className="mt-4 text-xs font-semibold text-slate-300">View Analytics →</span>
          </button>
        </div>
      </section>

      {/* About Dialog */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAboutOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111722] p-6 shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">About Arise Typer</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Arise Typer is a complete touch-typing academy and 2D/3D typing game suite created by
              Matheesh Kumar. Progress letter by letter from Home Row (asdf jkl;) across all keys,
              identify weak fingers on your keyboard heat map, and test your speed in 2D and 3D
              typing combat games.
            </p>
            <p className="mt-3 text-xs text-slate-400">
              All course progress, key analytics, coins, and high scores are persisted locally in your browser.
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

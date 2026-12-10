import { useState } from 'react';
import { Box, Flame, Swords } from 'lucide-react';
import type { GameScores } from '../types';
import CastleWarGame from './CastleWarGame';
import MeteorWordDefense2D from './MeteorWordDefense2D';
import VectorStrike3D from './VectorStrike3D';

interface GamesHubViewProps {
  scores: GameScores;
  onRecordCastleMatch: (won: boolean, wpm: number) => void;
  onSaveDefenseScore: (score: number, wave: number) => void;
  onSaveVector3dScore: (score: number, wave: number) => void;
  onAddCoins: (amount: number) => void;
}

export default function GamesHubView({
  scores,
  onRecordCastleMatch,
  onSaveDefenseScore,
  onSaveVector3dScore,
  onAddCoins,
}: GamesHubViewProps) {
  const [selected, setSelected] = useState<'hub' | 'castle' | 'defense' | 'vector3d'>('hub');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {selected === 'hub' && (
        <div>
          <div className="border-b border-white/10 pb-5">
            <h1 className="font-display text-3xl font-bold text-white">2D & 3D Typing Games</h1>
            <p className="mt-1 text-sm text-slate-400">
              Every game is powered by typing speed and accuracy—featuring 2D ballistics, falling-word physics, and a 3D WebGL combat runner.
            </p>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {/* Game 1: Castle Typing War (2D) */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111722] p-6 transition-colors hover:border-amber-400/50">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>2D Siege · 1P vs AI</span>
                  <span className="font-mono-tabular">Wins: {scores.castleWins}</span>
                </div>
                <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <Swords className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-xl font-bold text-white">
                  Castle Typing War
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Battle an AI King in a typing siege. Each completed word fires a gravity-arced
                  fireball at the enemy castle until one crown falls.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="font-mono-tabular text-xs text-slate-400">
                  Best WPM: {scores.castleBestWpm || '—'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected('castle')}
                  className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Open Setup
                </button>
              </div>
            </div>

            {/* Game 2: Meteor Word Defense (2D) */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111722] p-6 transition-colors hover:border-cyan-400/50">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>2D Typing Defense</span>
                  <span className="font-mono-tabular">Best: {scores.defenseBestScore}</span>
                </div>
                <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                  <Flame className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-xl font-bold text-white">
                  Meteor Word Defense 2D
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Lock onto falling word meteors with your turret, type words to fire laser
                  interceptors, and trigger Shield, Freeze, and Nova pods.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="font-mono-tabular text-xs text-slate-400">
                  Best Wave: {scores.defenseBestWave}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected('defense')}
                  className="rounded-lg bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  Play 2D Game
                </button>
              </div>
            </div>

            {/* Game 3: Vector Type 3D (WebGL) */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111722] p-6 transition-colors hover:border-emerald-400/50">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>3D WebGL Typing Runner</span>
                  <span className="font-mono-tabular">Best: {scores.vector3dBestScore}</span>
                </div>
                <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Box className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-xl font-bold text-white">
                  Vector Type 3D
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Pilot a 3D striker down a cyber runway. Type floating words above incoming drones,
                  pillars, and emerald cores to lock, steer, and fire plasma bolts.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="font-mono-tabular text-xs text-slate-400">
                  Best Wave: {scores.vector3dBestWave}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected('vector3d')}
                  className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Launch 3D Arena
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selected === 'castle' && (
        <CastleWarGame
          scores={scores}
          onRecordMatch={onRecordCastleMatch}
          onAddCoins={onAddCoins}
          onBackToHub={() => setSelected('hub')}
        />
      )}

      {selected === 'defense' && (
        <MeteorWordDefense2D
          scores={scores}
          onSaveScore={onSaveDefenseScore}
          onAddCoins={onAddCoins}
          onBackToHub={() => setSelected('hub')}
        />
      )}

      {selected === 'vector3d' && (
        <VectorStrike3D
          scores={scores}
          onSaveScore={onSaveVector3dScore}
          onAddCoins={onAddCoins}
          onBackToHub={() => setSelected('hub')}
        />
      )}
    </div>
  );
}

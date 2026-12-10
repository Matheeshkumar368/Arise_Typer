import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useState } from 'react';
import { Palette, Settings, Smile } from 'lucide-react';
import type { AppPage, AppSettings, DesignTemplate, GameScores } from './types';
import {
  clearAllBestWpms,
  clearCourseProgress,
  clearKeyAnalytics,
  DEFAULT_GAME_SCORES,
  loadCoins,
  loadGameScores,
  loadSettings,
  saveCoins,
  saveGameScores,
  saveSettings,
} from './utils/storage';
import { playCoinSound } from './utils/sound';
import Navbar from './components/Navbar';
import CommandPalette from './components/CommandPalette';
import FunnyErrorPopup from './components/FunnyErrorPopup';
import WelcomeView from './components/WelcomeView';
import TypingCourses from './components/TypingCourses';
import TypingTrainer from './components/TypingTrainer';
import GamesHubView from './components/GamesHubView';
import ScoresView from './components/ScoresView';
import SettingsModal from './components/SettingsModal';

class ViewErrorBoundary extends Component<
  { children: ReactNode; onRecover: () => void },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode; onRecover: () => void }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ViewErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h2 className="font-display text-2xl font-bold text-white">Something went wrong</h2>
          <p className="mt-2 text-sm text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onRecover();
            }}
            className="mt-6 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Return Home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const TEMPLATE_OPTIONS: Array<{ id: DesignTemplate; label: string }> = [
  { id: 'obsidian', label: 'Obsidian' },
  { id: 'phosphor', label: 'Phosphor' },
  { id: 'aurora', label: 'Aurora' },
];

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [coins, setCoins] = useState<number>(() => loadCoins());
  const [gameScores, setGameScores] = useState<GameScores>(() => loadGameScores());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [weakKeysDrill, setWeakKeysDrill] = useState<string[] | null>(null);
  const [initialLessonId, setInitialLessonId] = useState<string | null>(null);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  // Apply active visual design template attribute to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-template', settings.designTemplate || 'obsidian');
  }, [settings.designTemplate]);

  // Global keyboard navigation shortcuts: Ctrl/Cmd+K & Alt+1..5
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const pageMap: Record<string, AppPage> = {
          '1': 'home',
          '2': 'courses',
          '3': 'trainer',
          '4': 'games',
          '5': 'scores',
        };
        if (pageMap[e.key]) {
          e.preventDefault();
          setActivePage(pageMap[e.key]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleAddCoins = useCallback((amount: number) => {
    if (amount <= 0) return;
    setCoins((prev) => {
      const next = prev + amount;
      saveCoins(next);
      return next;
    });
    playCoinSound();
  }, []);

  const handleSpendCoin = useCallback(() => {
    if (coins < 1) return false;
    const next = coins - 1;
    setCoins(next);
    saveCoins(next);
    return true;
  }, [coins]);

  const handleRecordCastleMatch = useCallback((won: boolean, wpm: number) => {
    setGameScores((prev) => {
      const next: GameScores = {
        ...prev,
        castleMatches: prev.castleMatches + 1,
        castleWins: prev.castleWins + (won ? 1 : 0),
        castleBestWpm: Math.max(prev.castleBestWpm, wpm),
      };
      saveGameScores(next);
      return next;
    });
  }, []);

  const handleSaveDefenseScore = useCallback((score: number, wave: number) => {
    setGameScores((prev) => {
      const next: GameScores = {
        ...prev,
        defenseBestScore: Math.max(prev.defenseBestScore, score),
        defenseBestWave: Math.max(prev.defenseBestWave, wave),
      };
      saveGameScores(next);
      return next;
    });
  }, []);

  const handleSaveVector3dScore = useCallback((score: number, wave: number) => {
    setGameScores((prev) => {
      const next: GameScores = {
        ...prev,
        vector3dBestScore: Math.max(prev.vector3dBestScore, score),
        vector3dBestWave: Math.max(prev.vector3dBestWave, wave),
      };
      saveGameScores(next);
      return next;
    });
  }, []);

  const handleResetAllScores = useCallback(() => {
    clearAllBestWpms();
    clearKeyAnalytics();
    clearCourseProgress();
    setGameScores({ ...DEFAULT_GAME_SCORES });
    saveGameScores({ ...DEFAULT_GAME_SCORES });
  }, []);

  const handlePracticeWeakKeys = useCallback((keys: string[]) => {
    setWeakKeysDrill(keys);
    setActivePage('trainer');
  }, []);

  const handleLaunchLesson = useCallback((lessonId: string) => {
    setInitialLessonId(lessonId);
    setActivePage('courses');
  }, []);

  return (
    <div className="tpl-shell min-h-screen flex flex-col text-slate-100">
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      />

      {/* Contextual Workspace Template & Controls Ribbon */}
      <div className="border-b border-white/10 bg-[#0b1019]/75">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 text-xs">
          <div className="flex items-center gap-2">
            <Palette className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-400 hidden sm:inline">Template:</span>
            <div className="flex items-center gap-1 rounded-lg bg-[#090d14] p-0.5 border border-white/10">
              {TEMPLATE_OPTIONS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleUpdateSettings({ ...settings, designTemplate: tpl.id })}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    settings.designTemplate === tpl.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  ...settings,
                  funnyErrorPopups: !settings.funnyErrorPopups,
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                settings.funnyErrorPopups
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:text-white'
              }`}
            >
              <Smile className="h-3.5 w-3.5" />
              <span>Funny Popups: {settings.funnyErrorPopups ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090d14] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-white/25 hover:text-white whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1">
        <ViewErrorBoundary onRecover={() => setActivePage('home')}>
          {activePage === 'home' && (
            <WelcomeView
              coins={coins}
              settings={settings}
              onNavigate={setActivePage}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activePage === 'courses' && (
            <TypingCourses
              coins={coins}
              settings={settings}
              initialLessonId={initialLessonId}
              onClearInitialLesson={() => setInitialLessonId(null)}
              onAddCoins={handleAddCoins}
            />
          )}

          {activePage === 'trainer' && (
            <TypingTrainer
              coins={coins}
              settings={settings}
              weakKeysDrill={weakKeysDrill}
              onClearWeakKeysDrill={() => setWeakKeysDrill(null)}
              onAddCoins={handleAddCoins}
              onSpendCoin={handleSpendCoin}
            />
          )}

          {activePage === 'games' && (
            <GamesHubView
              scores={gameScores}
              onRecordCastleMatch={handleRecordCastleMatch}
              onSaveDefenseScore={handleSaveDefenseScore}
              onSaveVector3dScore={handleSaveVector3dScore}
              onAddCoins={handleAddCoins}
            />
          )}

          {activePage === 'scores' && (
            <ScoresView
              coins={coins}
              gameScores={gameScores}
              onResetAll={handleResetAllScores}
              onNavigate={setActivePage}
              onPracticeWeakKeys={handlePracticeWeakKeys}
            />
          )}
        </ViewErrorBoundary>
      </main>

      <footer className="border-t border-white/10 bg-[#070a10] py-5 text-center text-xs text-slate-500">
        Arise Typer · Created by Matheesh Kumar
      </footer>

      <FunnyErrorPopup enabled={settings.funnyErrorPopups} />

      <CommandPalette
        open={paletteOpen}
        settings={settings}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActivePage}
        onLaunchLesson={handleLaunchLesson}
        onUpdateSettings={handleUpdateSettings}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onUpdate={handleUpdateSettings}
        onResetBestWpm={clearAllBestWpms}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

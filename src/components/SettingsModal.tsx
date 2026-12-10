import { X } from 'lucide-react';
import type { AppSettings, DesignTemplate } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdate: (next: AppSettings) => void;
  onResetBestWpm: () => void;
  onClose: () => void;
}

const TEMPLATES: Array<{ id: DesignTemplate; label: string }> = [
  { id: 'obsidian', label: 'Obsidian' },
  { id: 'phosphor', label: 'Phosphor' },
  { id: 'aurora', label: 'Aurora' },
];

export default function SettingsModal({
  open,
  settings,
  onUpdate,
  onResetBestWpm,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  const toggle = (key: keyof AppSettings) => {
    onUpdate({ ...settings, [key]: !settings[key] });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111722] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 id="settings-modal-title" className="font-display text-xl font-bold text-white">
            Settings & Templates
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-white/10 text-sm">
          <div className="flex items-center justify-between gap-3 py-3 text-slate-200">
            <span>Workspace Template</span>
            <div className="flex gap-1.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onUpdate({ ...settings, designTemplate: tpl.id })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    settings.designTemplate === tpl.id
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                      : 'border-white/10 bg-[#090d14] text-slate-400 hover:text-white'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between py-3 text-slate-200">
            <span>Funny Error Emoji Popups</span>
            <input
              type="checkbox"
              checked={settings.funnyErrorPopups}
              onChange={() => toggle('funnyErrorPopups')}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-3 text-slate-200">
            <span>Typing Sound</span>
            <input
              type="checkbox"
              checked={settings.typingSound}
              onChange={() => toggle('typingSound')}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-3 text-slate-200">
            <span>Error Sound</span>
            <input
              type="checkbox"
              checked={settings.errorSound}
              onChange={() => toggle('errorSound')}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-3 text-slate-200">
            <span>Game & Result Sounds</span>
            <input
              type="checkbox"
              checked={settings.resultSound}
              onChange={() => toggle('resultSound')}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-3 text-slate-200">
            <span>Volume ({Math.round(settings.volume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              onChange={(e) => onUpdate({ ...settings, volume: Number(e.target.value) / 100 })}
              className="w-36 accent-cyan-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-3 text-slate-200">
            <span>Cursor Animation</span>
            <input
              type="checkbox"
              checked={settings.cursorAnim}
              onChange={() => toggle('cursorAnim')}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-3 text-slate-200">
            <span>Background Particle Motion</span>
            <input
              type="checkbox"
              checked={settings.bgMotion}
              onChange={() => toggle('bgMotion')}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <div className="flex items-center justify-between py-3 text-slate-200">
            <span>Best WPM Records</span>
            <button
              type="button"
              onClick={onResetBestWpm}
              className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-red-400/50 hover:text-red-300"
            >
              Reset Best WPM
            </button>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

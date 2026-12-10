import { useEffect, useMemo, useRef, useState } from 'react';
import { Command, GraduationCap, Palette, Search, Settings, Smile, X } from 'lucide-react';
import type { AppPage, AppSettings, DesignTemplate } from '../types';
import { TYPING_COURSES } from '../data/typingCurriculum';

interface CommandPaletteProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onNavigate: (page: AppPage) => void;
  onLaunchLesson: (lessonId: string) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onOpenSettings: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  shortcut?: string;
  action: () => void;
}

const TEMPLATE_LABELS: Array<{ id: DesignTemplate; title: string; subtitle: string }> = [
  { id: 'obsidian', title: 'Template: Obsidian Cyber', subtitle: 'Deep obsidian grid with cyan & amber accents' },
  { id: 'phosphor', title: 'Template: Phosphor Terminal', subtitle: 'Warm vintage amber CRT scan-grid workspace' },
  { id: 'aurora', title: 'Template: Aurora Matrix', subtitle: 'Architectural emerald grid studio layout' },
];

export default function CommandPalette({
  open,
  settings,
  onClose,
  onNavigate,
  onLaunchLesson,
  onUpdateSettings,
  onOpenSettings,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const base: PaletteItem[] = [
      {
        id: 'nav-home',
        group: 'Navigation',
        title: 'Go to Home',
        subtitle: 'Overview & suite launchpad',
        shortcut: 'Alt+1',
        action: () => onNavigate('home'),
      },
      {
        id: 'nav-courses',
        group: 'Navigation',
        title: 'Go to Letter Courses (A–Z)',
        subtitle: '28 progressive lessons starting from (asdf jkl;)',
        shortcut: 'Alt+2',
        action: () => onNavigate('courses'),
      },
      {
        id: 'nav-trainer',
        group: 'Navigation',
        title: 'Go to Typing Trainer',
        subtitle: 'Free drills, paragraphs, timed mode & AI race',
        shortcut: 'Alt+3',
        action: () => onNavigate('trainer'),
      },
      {
        id: 'nav-games',
        group: 'Navigation',
        title: 'Go to 2D & 3D Typing Games',
        subtitle: 'Castle War, Meteor Defense 2D & Vector Type 3D',
        shortcut: 'Alt+4',
        action: () => onNavigate('games'),
      },
      {
        id: 'nav-scores',
        group: 'Navigation',
        title: 'Go to Scores & Key Heat Map',
        subtitle: 'Finger accuracy, weak keys & high scores',
        shortcut: 'Alt+5',
        action: () => onNavigate('scores'),
      },
      ...TEMPLATE_LABELS.map((tpl) => ({
        id: `tpl-${tpl.id}`,
        group: 'Design Templates',
        title: tpl.title,
        subtitle: settings.designTemplate === tpl.id ? `${tpl.subtitle} (Active)` : tpl.subtitle,
        action: () => onUpdateSettings({ ...settings, designTemplate: tpl.id }),
      })),
      {
        id: 'toggle-funny',
        group: 'Preferences',
        title: settings.funnyErrorPopups
          ? 'Disable Funny Error Emoji Popups'
          : 'Enable Funny Error Emoji Popups',
        subtitle: 'Toggle funny emoji reactions whenever a wrong key is pressed',
        action: () =>
          onUpdateSettings({ ...settings, funnyErrorPopups: !settings.funnyErrorPopups }),
      },
      {
        id: 'open-settings',
        group: 'Preferences',
        title: 'Open Audio & Motion Settings',
        subtitle: 'Configure volume, typing audio, and animations',
        action: () => onOpenSettings(),
      },
      ...TYPING_COURSES.map((lesson) => ({
        id: `lesson-${lesson.id}`,
        group: 'Letter Courses',
        title: `Lesson ${lesson.order}: ${lesson.title}`,
        subtitle: `New keys: ${lesson.newKeys.join(', ')} · Goal ${lesson.targetWpm} WPM`,
        action: () => onLaunchLesson(lesson.id),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 12);
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [onLaunchLesson, onNavigate, onOpenSettings, onUpdateSettings, query, settings]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const runItem = (item: PaletteItem) => {
    item.action();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard command navigation"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#111722] shadow-2xl"
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-4 w-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => (items.length ? (i + 1) % items.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
              } else if (e.key === 'Enter' && items[activeIdx]) {
                e.preventDefault();
                runItem(items[activeIdx]);
              }
            }}
            placeholder="Jump to a letter lesson, typing game, or design template..."
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No matching commands or lessons found.
            </div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === activeIdx;
              const Icon =
                item.group === 'Design Templates'
                  ? Palette
                  : item.group === 'Letter Courses'
                    ? GraduationCap
                    : item.group === 'Preferences'
                      ? item.id === 'toggle-funny'
                        ? Smile
                        : Settings
                      : Command;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => runItem(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                    isSelected ? 'bg-cyan-500/15 text-white' : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-cyan-400' : 'text-slate-400'}`} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{item.title}</div>
                      <div className="truncate text-xs text-slate-400">{item.subtitle}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-500">{item.group}</span>
                    {item.shortcut && (
                      <kbd className="keycap-badge rounded border border-white/15 bg-[#090d14] px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-300">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-[#090d14] px-4 py-2 text-[11px] text-slate-400">
          <span>↑↓ Navigate · Enter Launch · Esc Close</span>
          <span className="font-mono-tabular">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}

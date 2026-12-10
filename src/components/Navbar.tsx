import { useEffect, useState } from 'react';
import { Command, Menu, X } from 'lucide-react';
import type { AppPage } from '../types';

interface NavbarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenCommandPalette: () => void;
}

const NAV_LINKS: Array<{ id: AppPage; label: string; keyHint: string }> = [
  { id: 'home', label: 'Home', keyHint: '1' },
  { id: 'courses', label: 'Courses', keyHint: '2' },
  { id: 'trainer', label: 'Trainer', keyHint: '3' },
  { id: 'games', label: 'Typing Games', keyHint: '4' },
  { id: 'scores', label: 'Scores', keyHint: '5' },
];

export default function Navbar({
  activePage,
  onNavigate,
  onOpenCommandPalette,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090d14]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 transition-colors hover:text-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md px-1 py-0.5"
        >
          Arise Typer
        </button>

        {/* Zone 2: 5 single-line text links with mechanical keycap index hints */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) => {
            const isActive = activePage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                title={`${link.label} (Alt+${link.keyHint})`}
                className={`group relative flex items-center gap-1.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded ${
                  isActive ? 'text-cyan-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                <kbd className="keycap-badge hidden lg:inline-flex h-4 min-w-[1rem] items-center justify-center rounded border border-white/15 bg-[#111722] px-1 font-mono-tabular text-[10px] text-slate-400 group-hover:border-cyan-400/50 group-hover:text-cyan-300">
                  {link.keyHint}
                </kbd>
                <span>{link.label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full transition-transform duration-200 ${
                    isActive ? 'scale-x-100 bg-cyan-400' : 'scale-x-0 bg-white/40'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (Command Palette Quick Jump) + mobile hamburger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden md:inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Command className="h-3.5 w-3.5" />
            <span>Quick Jump</span>
            <kbd className="rounded bg-slate-950/20 px-1.5 py-0.5 font-mono-tabular text-[10px]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/15 bg-slate-900 p-2.5 text-slate-200 min-h-[44px] min-w-[44px] transition-colors hover:border-cyan-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-white/10 bg-[#0b1019] px-4 py-3"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const isActive = activePage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNav(link.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm font-medium min-h-[44px] transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-200 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span>{link.label}</span>
                  {isActive && <span className="text-xs text-cyan-400">Active</span>}
                </button>
              );
            })}
            <div className="mt-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenCommandPalette();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 min-h-[44px] transition-colors hover:bg-cyan-400"
              >
                <Command className="h-4 w-4" />
                <span>Quick Jump & Templates</span>
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

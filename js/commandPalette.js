import { TYPING_COURSES } from './curriculum.js';
import { escapeHtml } from './storage.js';

const TEMPLATE_LABELS = [
  { id: 'obsidian', title: 'Template: Obsidian Cyber', subtitle: 'Deep obsidian grid with cyan & amber accents' },
  { id: 'phosphor', title: 'Template: Phosphor Terminal', subtitle: 'Warm vintage amber CRT scan-grid workspace' },
  { id: 'aurora', title: 'Template: Aurora Matrix', subtitle: 'Architectural emerald grid studio layout' },
];

export function initCommandPalette(app) {
  const modal = document.getElementById('command-palette-modal');
  const input = document.getElementById('palette-search-input');
  const resultsEl = document.getElementById('palette-results');
  const closeBtn = document.getElementById('close-palette-btn');

  let activeIdx = 0;
  let visibleItems = [];

  function buildItems(query) {
    const settings = app.getSettings();
    const base = [
      {
        id: 'nav-home',
        group: 'Navigation',
        title: 'Go to Home',
        subtitle: 'Overview & suite launchpad',
        shortcut: 'Alt+1',
        action: () => app.navigate('home'),
      },
      {
        id: 'nav-courses',
        group: 'Navigation',
        title: 'Go to Letter Courses (A–Z)',
        subtitle: '28 progressive lessons starting from (asdf jkl;)',
        shortcut: 'Alt+2',
        action: () => app.navigate('courses'),
      },
      {
        id: 'nav-trainer',
        group: 'Navigation',
        title: 'Go to Typing Trainer',
        subtitle: 'Free drills, paragraphs, timed mode & AI race',
        shortcut: 'Alt+3',
        action: () => app.navigate('trainer'),
      },
      {
        id: 'nav-games',
        group: 'Navigation',
        title: 'Go to 2D & 3D Typing Games',
        subtitle: 'Castle War, Meteor Defense 2D & Vector Type 3D',
        shortcut: 'Alt+4',
        action: () => app.navigate('games'),
      },
      {
        id: 'nav-scores',
        group: 'Navigation',
        title: 'Go to Scores & Key Heat Map',
        subtitle: 'Finger accuracy, weak keys & high scores',
        shortcut: 'Alt+5',
        action: () => app.navigate('scores'),
      },
      ...TEMPLATE_LABELS.map((tpl) => ({
        id: `tpl-${tpl.id}`,
        group: 'Design Templates',
        title: tpl.title,
        subtitle: settings.designTemplate === tpl.id ? `${tpl.subtitle} (Active)` : tpl.subtitle,
        action: () => app.updateSettings({ ...settings, designTemplate: tpl.id }),
      })),
      {
        id: 'toggle-funny',
        group: 'Preferences',
        title: settings.funnyErrorPopups
          ? 'Disable Funny Error Emoji Popups'
          : 'Enable Funny Error Emoji Popups',
        subtitle: 'Toggle funny emoji reactions whenever a wrong key is pressed',
        action: () =>
          app.updateSettings({ ...settings, funnyErrorPopups: !settings.funnyErrorPopups }),
      },
      {
        id: 'open-settings',
        group: 'Preferences',
        title: 'Open Audio & Motion Settings',
        subtitle: 'Configure volume, typing audio, and animations',
        action: () => app.openSettings(),
      },
      ...TYPING_COURSES.map((lesson) => ({
        id: `lesson-${lesson.id}`,
        group: 'Letter Courses',
        title: `Lesson ${lesson.order}: ${lesson.title}`,
        subtitle: `New keys: ${lesson.newKeys.join(', ')} · Goal ${lesson.targetWpm} WPM`,
        action: () => app.launchLesson(lesson.id),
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
  }

  function renderResults() {
    if (!resultsEl) return;
    visibleItems = buildItems(input?.value || '');
    if (activeIdx >= visibleItems.length) activeIdx = 0;

    if (visibleItems.length === 0) {
      resultsEl.innerHTML = `<div style="padding:2.5rem 0;text-align:center;font-size:0.875rem;color:var(--tpl-text-muted);">No matching commands or lessons found.</div>`;
      return;
    }

    resultsEl.innerHTML = visibleItems
      .map(
        (item, idx) => `
        <button type="button" class="palette-item ${idx === activeIdx ? 'is-selected' : ''}" data-pal-idx="${idx}">
          <div style="min-width:0;">
            <div style="font-size:0.875rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.title)}</div>
            <div style="font-size:0.75rem;color:var(--tpl-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.subtitle)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-shrink:0;">
            <span style="font-size:0.6875rem;color:var(--tpl-text-dim);">${escapeHtml(item.group)}</span>
            ${
              item.shortcut
                ? `<kbd class="keycap-badge" style="display:inline-flex;">${escapeHtml(item.shortcut)}</kbd>`
                : ''
            }
          </div>
        </button>
      `,
      )
      .join('');

    resultsEl.querySelectorAll('[data-pal-idx]').forEach((btn) => {
      const idx = Number(btn.getAttribute('data-pal-idx'));
      btn.addEventListener('click', () => {
        const chosen = visibleItems[idx];
        if (chosen) {
          chosen.action();
          close();
        }
      });
    });
  }

  function open() {
    if (!modal) return;
    modal.classList.remove('is-hidden');
    if (input) input.value = '';
    activeIdx = 0;
    renderResults();
    setTimeout(() => input?.focus(), 20);
  }

  function close() {
    modal?.classList.add('is-hidden');
  }

  function isOpen() {
    return modal ? !modal.classList.contains('is-hidden') : false;
  }

  closeBtn?.addEventListener('click', close);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  input?.addEventListener('input', () => {
    activeIdx = 0;
    renderResults();
  });

  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (visibleItems.length) {
        activeIdx = (activeIdx + 1) % visibleItems.length;
        renderResults();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (visibleItems.length) {
        activeIdx = (activeIdx - 1 + visibleItems.length) % visibleItems.length;
        renderResults();
      }
    } else if (e.key === 'Enter' && visibleItems[activeIdx]) {
      e.preventDefault();
      visibleItems[activeIdx].action();
      close();
    }
  });

  return { open, close, isOpen };
}

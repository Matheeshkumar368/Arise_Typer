import { initCommandPalette } from './commandPalette.js';
import { initCourses } from './courses.js';
import { clearFunnyErrorPopup } from './funnyErrors.js';
import { initGamesHub } from './gamesHub.js';
import { initScores } from './scores.js';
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
} from './storage.js';
import { initTrainer } from './trainer.js';
import { initWelcome } from './welcome.js';

const PAGES = ['home', 'courses', 'trainer', 'games', 'scores'];

function bootstrapApp() {
  let activePage = 'home';
  let settings = loadSettings();
  let coins = loadCoins();
  let gameScores = loadGameScores();
  let mobileMenuOpen = false;

  const viewEls = {
    home: document.getElementById('view-home'),
    courses: document.getElementById('view-courses'),
    trainer: document.getElementById('view-trainer'),
    games: document.getElementById('view-games'),
    scores: document.getElementById('view-scores'),
  };

  const settingsModal = document.getElementById('settings-modal');
  const aboutModal = document.getElementById('about-modal');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const mobileToggleBtn = document.getElementById('mobile-menu-toggle');
  const mobileIconOpen = document.getElementById('mobile-icon-open');
  const mobileIconClose = document.getElementById('mobile-icon-close');

  const setFunnyPopupsEl = document.getElementById('set-funny-popups');
  const setTypingSoundEl = document.getElementById('set-typing-sound');
  const setErrorSoundEl = document.getElementById('set-error-sound');
  const setResultSoundEl = document.getElementById('set-result-sound');
  const setVolumeEl = document.getElementById('set-volume');
  const setVolumePctEl = document.getElementById('set-volume-pct');
  const setCursorAnimEl = document.getElementById('set-cursor-anim');
  const setBgMotionEl = document.getElementById('set-bg-motion');
  const setResetBestBtn = document.getElementById('set-reset-best-btn');

  let welcomeCtrl = null;
  let coursesCtrl = null;
  let trainerCtrl = null;
  let gamesCtrl = null;
  let scoresCtrl = null;
  let paletteCtrl = null;

  function applySettingsToUi() {
    const tpl = settings.designTemplate || 'obsidian';
    document.documentElement.setAttribute('data-template', tpl);

    document.querySelectorAll('[data-template-btn]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-template-btn') === tpl);
    });
    document.querySelectorAll('[data-settings-tpl]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-settings-tpl') === tpl);
    });

    const funnyBtn = document.getElementById('toggle-funny-btn');
    const funnyLabel = document.getElementById('toggle-funny-label');
    if (funnyBtn) funnyBtn.classList.toggle('is-amber', Boolean(settings.funnyErrorPopups));
    if (funnyLabel) {
      funnyLabel.textContent = `Funny Popups: ${settings.funnyErrorPopups ? 'On' : 'Off'}`;
    }

    if (setFunnyPopupsEl) setFunnyPopupsEl.checked = Boolean(settings.funnyErrorPopups);
    if (setTypingSoundEl) setTypingSoundEl.checked = Boolean(settings.typingSound);
    if (setErrorSoundEl) setErrorSoundEl.checked = Boolean(settings.errorSound);
    if (setResultSoundEl) setResultSoundEl.checked = Boolean(settings.resultSound);
    const volPct = Math.round((settings.volume ?? 0.7) * 100);
    if (setVolumeEl) setVolumeEl.value = String(volPct);
    if (setVolumePctEl) setVolumePctEl.textContent = `${volPct}%`;
    if (setCursorAnimEl) setCursorAnimEl.checked = Boolean(settings.cursorAnim);
    if (setBgMotionEl) setBgMotionEl.checked = Boolean(settings.bgMotion);

    const coursesWrap = viewEls.courses?.querySelector('.page-wrap');
    if (coursesWrap) coursesWrap.classList.toggle('no-cursor-anim', !settings.cursorAnim);
    const trainerWrap = viewEls.trainer?.querySelector('.page-wrap');
    if (trainerWrap) trainerWrap.classList.toggle('no-cursor-anim', !settings.cursorAnim);
  }

  function setMobileMenu(open) {
    mobileMenuOpen = open;
    mobileDrawer?.classList.toggle('is-hidden', !open);
    mobileIconOpen?.classList.toggle('is-hidden', open);
    mobileIconClose?.classList.toggle('is-hidden', !open);
    if (mobileToggleBtn) {
      mobileToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      mobileToggleBtn.setAttribute(
        'aria-label',
        open ? 'Close navigation menu' : 'Open navigation menu',
      );
    }
  }

  function syncNavIndicators() {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-nav') === activePage);
    });
  }

  const app = {
    getActivePage() {
      return activePage;
    },

    isAnyModalOpen() {
      const settingsOpen = settingsModal ? !settingsModal.classList.contains('is-hidden') : false;
      const aboutOpen = aboutModal ? !aboutModal.classList.contains('is-hidden') : false;
      const paletteOpen = paletteCtrl ? paletteCtrl.isOpen() : false;
      return settingsOpen || aboutOpen || paletteOpen;
    },

    getSettings() {
      return settings;
    },

    updateSettings(nextSettings) {
      settings = { ...settings, ...nextSettings };
      saveSettings(settings);
      if (!settings.funnyErrorPopups) {
        clearFunnyErrorPopup();
      }
      applySettingsToUi();
      if (activePage === 'home') {
        welcomeCtrl?.sync();
      }
    },

    getCoins() {
      return coins;
    },

    addCoins(amount) {
      if (!amount || amount <= 0) return;
      coins += amount;
      saveCoins(coins);
      trainerCtrl?.syncCoins();
      gamesCtrl?.syncCoins();
      if (activePage === 'home') welcomeCtrl?.sync();
    },

    spendCoin() {
      if (coins < 1) return false;
      coins -= 1;
      saveCoins(coins);
      trainerCtrl?.syncCoins();
      gamesCtrl?.syncCoins();
      if (activePage === 'home') welcomeCtrl?.sync();
      return true;
    },

    getGameScores() {
      return gameScores;
    },

    recordCastleMatch(won, wpm) {
      gameScores = {
        ...gameScores,
        castleMatches: gameScores.castleMatches + 1,
        castleWins: gameScores.castleWins + (won ? 1 : 0),
        castleBestWpm: Math.max(gameScores.castleBestWpm, wpm),
      };
      saveGameScores(gameScores);
    },

    saveDefenseScore(score, wave) {
      gameScores = {
        ...gameScores,
        defenseBestScore: Math.max(gameScores.defenseBestScore, score),
        defenseBestWave: Math.max(gameScores.defenseBestWave, wave),
      };
      saveGameScores(gameScores);
    },

    saveVector3dScore(score, wave) {
      gameScores = {
        ...gameScores,
        vector3dBestScore: Math.max(gameScores.vector3dBestScore, score),
        vector3dBestWave: Math.max(gameScores.vector3dBestWave, wave),
      };
      saveGameScores(gameScores);
    },

    resetAllScores() {
      clearAllBestWpms();
      clearKeyAnalytics();
      clearCourseProgress();
      coins = 0;
      saveCoins(0);
      gameScores = { ...DEFAULT_GAME_SCORES };
      saveGameScores(gameScores);
      trainerCtrl?.syncCoins();
      gamesCtrl?.syncCoins();
      if (activePage === 'home') welcomeCtrl?.sync();
    },

    navigate(page) {
      if (!PAGES.includes(page)) return;
      setMobileMenu(false);

      if (page === activePage) {
        if (page === 'scores') scoresCtrl?.render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (activePage === 'courses') coursesCtrl?.onLeave();
      else if (activePage === 'trainer') trainerCtrl?.onLeave();
      else if (activePage === 'games') gamesCtrl?.onLeave();

      activePage = page;
      PAGES.forEach((p) => {
        viewEls[p]?.classList.toggle('is-hidden', p !== page);
      });
      syncNavIndicators();
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (page === 'home') welcomeCtrl?.sync();
      else if (page === 'courses') coursesCtrl?.onEnter();
      else if (page === 'trainer') trainerCtrl?.onEnter();
      else if (page === 'games') gamesCtrl?.onEnter();
      else if (page === 'scores') scoresCtrl?.render();
    },

    openSettings() {
      applySettingsToUi();
      if (setResetBestBtn) setResetBestBtn.textContent = 'Reset Best WPM';
      settingsModal?.classList.remove('is-hidden');
    },

    launchLesson(lessonId) {
      app.navigate('courses');
      coursesCtrl?.launchLessonById(lessonId);
    },

    practiceWeakKeys(keys) {
      if (!keys || keys.length === 0) return;
      app.navigate('trainer');
      trainerCtrl?.startWeakKeysDrill(keys);
    },
  };

  welcomeCtrl = initWelcome(app);
  coursesCtrl = initCourses(app);
  trainerCtrl = initTrainer(app);
  gamesCtrl = initGamesHub(app);
  scoresCtrl = initScores(app);
  paletteCtrl = initCommandPalette(app);

  // Navigation bar & mobile menu
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav');
      if (target) app.navigate(target);
    });
  });

  mobileToggleBtn?.addEventListener('click', () => {
    setMobileMenu(!mobileMenuOpen);
  });

  document.getElementById('open-palette-btn')?.addEventListener('click', () => {
    paletteCtrl?.open();
  });

  document.getElementById('mobile-palette-btn')?.addEventListener('click', () => {
    setMobileMenu(false);
    paletteCtrl?.open();
  });

  // Workspace template ribbon & quick controls
  document.querySelectorAll('[data-template-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = btn.getAttribute('data-template-btn');
      if (tpl) app.updateSettings({ designTemplate: tpl });
    });
  });

  document.getElementById('toggle-funny-btn')?.addEventListener('click', () => {
    app.updateSettings({ funnyErrorPopups: !settings.funnyErrorPopups });
  });

  document.getElementById('open-settings-btn')?.addEventListener('click', () => {
    app.openSettings();
  });

  // Settings modal bindings
  const closeSettings = () => settingsModal?.classList.add('is-hidden');
  document.getElementById('close-settings-btn')?.addEventListener('click', closeSettings);
  document.getElementById('done-settings-btn')?.addEventListener('click', closeSettings);
  settingsModal?.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
  });

  document.querySelectorAll('[data-settings-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = btn.getAttribute('data-settings-tpl');
      if (tpl) app.updateSettings({ designTemplate: tpl });
    });
  });

  setFunnyPopupsEl?.addEventListener('change', (e) => {
    app.updateSettings({ funnyErrorPopups: e.target.checked });
  });
  setTypingSoundEl?.addEventListener('change', (e) => {
    app.updateSettings({ typingSound: e.target.checked });
  });
  setErrorSoundEl?.addEventListener('change', (e) => {
    app.updateSettings({ errorSound: e.target.checked });
  });
  setResultSoundEl?.addEventListener('change', (e) => {
    app.updateSettings({ resultSound: e.target.checked });
  });
  setVolumeEl?.addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    app.updateSettings({ volume: Math.max(0, Math.min(1, pct / 100)) });
  });
  setCursorAnimEl?.addEventListener('change', (e) => {
    app.updateSettings({ cursorAnim: e.target.checked });
  });
  setBgMotionEl?.addEventListener('change', (e) => {
    app.updateSettings({ bgMotion: e.target.checked });
  });
  setResetBestBtn?.addEventListener('click', () => {
    clearAllBestWpms();
    setResetBestBtn.textContent = 'Cleared!';
    if (activePage === 'scores') scoresCtrl?.render();
    else if (activePage === 'trainer') trainerCtrl?.render();
  });

  // Global keyboard shortcuts (Ctrl+K / Cmd+K, Alt+1..5, Escape)
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (paletteCtrl?.isOpen()) paletteCtrl.close();
      else paletteCtrl?.open();
      return;
    }

    if (e.key === 'Escape') {
      if (paletteCtrl?.isOpen()) {
        paletteCtrl.close();
        return;
      }
      if (settingsModal && !settingsModal.classList.contains('is-hidden')) {
        closeSettings();
        return;
      }
      if (aboutModal && !aboutModal.classList.contains('is-hidden')) {
        aboutModal.classList.add('is-hidden');
        return;
      }
      if (mobileMenuOpen) {
        setMobileMenu(false);
      }
      return;
    }

    if (e.altKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
      e.preventDefault();
      const idx = Number(e.key) - 1;
      if (PAGES[idx]) app.navigate(PAGES[idx]);
    }
  });

  applySettingsToUi();
  syncNavIndicators();
  welcomeCtrl.sync();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapApp);
} else {
  bootstrapApp();
}

import { createCastleWar } from './castleWar.js';
import { createMeteorDefense } from './meteorDefense.js';
import { playStartSound } from './sound.js';
import { createVector3D } from './vector3d.js';

export function initGamesHub(app) {
  const root = document.getElementById('view-games');
  let selectedGame = null;
  let activeInstance = null;

  function destroyActiveGame() {
    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }
  }

  function backToHub() {
    destroyActiveGame();
    selectedGame = null;
    renderHub();
  }

  function launchGame(gameId) {
    if (!root) return;
    destroyActiveGame();
    selectedGame = gameId;
    playStartSound();

    root.innerHTML = '<div id="games-active-mount"></div>';
    const mount = document.getElementById('games-active-mount');
    if (!mount) return;

    if (gameId === 'castle') {
      activeInstance = createCastleWar(app, mount, backToHub);
    } else if (gameId === 'defense') {
      activeInstance = createMeteorDefense(app, mount, backToHub);
    } else if (gameId === 'vector3d') {
      activeInstance = createVector3D(app, mount, backToHub);
    }
  }

  function renderHub() {
    if (!root) return;
    destroyActiveGame();
    selectedGame = null;
    const scores = app.getGameScores();

    root.innerHTML = `
      <div class="container page-wrap">
        <div class="page-header">
          <div>
            <h1>2D &amp; 3D Typing Games</h1>
            <p>
              Every game here runs on your keyboard speed and accuracy — launch fireballs, destroy
              word meteors, and pilot a 3D cyber striker by typing.
            </p>
          </div>
          <div class="header-stats font-mono-tabular">
            <span>Coins: <strong class="text-amber" id="games-coins-val">${app.getCoins()}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Castle Wins: <strong class="text-accent">${scores.castleWins}</strong></span>
          </div>
        </div>

        <div class="games-grid">
          <!-- Game 1: Castle Typing War -->
          <div class="game-hub-card">
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                <div class="suite-icon" style="background:var(--tpl-amber-soft);color:var(--tpl-amber-light);">
                  <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
                    <path d="M13 19l6-6" />
                    <path d="M16 16l4 4" />
                    <path d="M19 21l2-2" />
                    <path d="M9.5 6.5 21 18v3h-3L6.5 9.5" />
                  </svg>
                </div>
                <span class="font-mono-tabular" style="font-size:0.7rem;color:var(--tpl-amber-light);background:var(--tpl-amber-soft);padding:0.2rem 0.55rem;border-radius:999px;">
                  2D Physics Siege
                </span>
              </div>
              <h2 style="margin-top:1rem;font-size:1.25rem;font-weight:700;color:#fff;">
                Castle Typing War
              </h2>
              <p style="margin-top:0.5rem;font-size:0.875rem;line-height:1.55;color:var(--tpl-text-muted);">
                Type words faster than the AI Warlord to launch parabolic fireballs across the
                battlefield until the rival fortress falls.
              </p>
            </div>

            <div style="margin-top:1.5rem;">
              <div class="inset-card font-mono-tabular" style="display:flex;justify-content:space-between;font-size:0.75rem;color:#cbd5e1;padding:0.75rem 1rem;">
                <span>Wins: <strong class="text-amber">${scores.castleWins}</strong></span>
                <span>Best: <strong class="text-accent">${scores.castleBestWpm || '—'} WPM</strong></span>
              </div>
              <button type="button" class="btn-amber full-width" style="margin-top:1rem;" data-launch-game="castle">
                ▶ Launch Castle War
              </button>
            </div>
          </div>

          <!-- Game 2: Meteor Word Defense 2D -->
          <div class="game-hub-card">
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                <div class="suite-icon" style="background:var(--tpl-accent-soft);color:var(--tpl-accent-light);">
                  <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <span class="font-mono-tabular" style="font-size:0.7rem;color:var(--tpl-accent-light);background:var(--tpl-accent-soft);padding:0.2rem 0.55rem;border-radius:999px;">
                  2D Arcade Shooter
                </span>
              </div>
              <h2 style="margin-top:1rem;font-size:1.25rem;font-weight:700;color:#fff;">
                Meteor Word Defense 2D
              </h2>
              <p style="margin-top:0.5rem;font-size:0.875rem;line-height:1.55;color:var(--tpl-text-muted);">
                Lock your plasma turret onto falling word meteors and power-up pods (Shield,
                Freeze, Nova) before they breach the defense dome.
              </p>
            </div>

            <div style="margin-top:1.5rem;">
              <div class="inset-card font-mono-tabular" style="display:flex;justify-content:space-between;font-size:0.75rem;color:#cbd5e1;padding:0.75rem 1rem;">
                <span>High Score: <strong class="text-accent">${scores.defenseBestScore}</strong></span>
                <span>Wave: <strong class="text-white">${scores.defenseBestWave}</strong></span>
              </div>
              <button type="button" class="btn-primary full-width" style="margin-top:1rem;padding:0.75rem 1.5rem;font-size:0.875rem;" data-launch-game="defense">
                ▶ Launch Meteor Defense
              </button>
            </div>
          </div>

          <!-- Game 3: Vector Type 3D -->
          <div class="game-hub-card">
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                <div class="suite-icon" style="background:var(--tpl-emerald-soft);color:var(--tpl-emerald-light);">
                  <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                    <path d="m3.3 7 8.7 5 8.7-5" />
                    <path d="M12 22V12" />
                  </svg>
                </div>
                <span class="font-mono-tabular" style="font-size:0.7rem;color:var(--tpl-emerald-light);background:var(--tpl-emerald-soft);padding:0.2rem 0.55rem;border-radius:999px;">
                  3D WebGL Arena
                </span>
              </div>
              <h2 style="margin-top:1rem;font-size:1.25rem;font-weight:700;color:#fff;">
                Vector Type 3D
              </h2>
              <p style="margin-top:0.5rem;font-size:0.875rem;line-height:1.55;color:var(--tpl-text-muted);">
                Pilot a 3D striker craft down a cyber runway—type floating words above incoming
                drones, pillars, and emerald cores to lock on and blast them.
              </p>
            </div>

            <div style="margin-top:1.5rem;">
              <div class="inset-card font-mono-tabular" style="display:flex;justify-content:space-between;font-size:0.75rem;color:#cbd5e1;padding:0.75rem 1rem;">
                <span>High Score: <strong class="text-emerald">${scores.vector3dBestScore}</strong></span>
                <span>Wave: <strong class="text-white">${scores.vector3dBestWave}</strong></span>
              </div>
              <button type="button" class="btn-emerald full-width" style="margin-top:1rem;padding:0.75rem 1.5rem;font-size:0.875rem;" data-launch-game="vector3d">
                ▶ Launch Vector Type 3D
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-launch-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gameId = btn.getAttribute('data-launch-game');
        if (gameId) launchGame(gameId);
      });
    });
  }

  function onEnter() {
    if (!selectedGame) {
      renderHub();
    }
  }

  function onLeave() {
    destroyActiveGame();
    selectedGame = null;
    if (root) root.innerHTML = '';
  }

  function syncCoins() {
    const el = document.getElementById('games-coins-val');
    if (el) el.textContent = String(app.getCoins());
  }

  return { onEnter, onLeave, syncCoins };
}

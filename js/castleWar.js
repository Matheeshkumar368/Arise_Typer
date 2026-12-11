import { emitFunnyError, resetErrorStreak } from './funnyErrors.js';
import {
  playDefeatSound,
  playErrorSound,
  playImpactSound,
  playShootSound,
  playStartSound,
  playTypingSound,
  playVictorySound,
} from './sound.js';
import { escapeHtml, recordKeyAttempt } from './storage.js';

const PLAYER_KING_IMG = '/src/assets/images/player_king_emblem_1796922537501.jpg';
const AI_KING_IMG = '/src/assets/images/ai_king_emblem_1796922536889.jpg';
const VICTORY_CROWN_IMG = '/src/assets/images/victory_crown_emblem_1796922537050.jpg';

const WORD_BANKS = {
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

const AI_CHAR_DELAY = { easy: 340, medium: 235, hard: 175 };

export function createCastleWar(app, container, onBackToHub) {
  let screen = 'setup';
  let difficulty = 'medium';
  let matchMinutes = 5;
  let summary = null;

  const game = {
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
    projectiles: [],
    particles: [],
    shockwaves: [],
    floatingDmgs: [],
    playerShake: 0,
    aiShake: 0,
  };

  let timerId = null;
  let aiIntervalId = null;
  let rafId = 0;
  let mobileInputEl = null;
  let canvasEl = null;
  let active = true;

  function pickWord(diff) {
    const bank = WORD_BANKS[diff];
    return bank[Math.floor(Math.random() * bank.length)];
  }

  function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function stopLoops() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (aiIntervalId !== null) {
      clearInterval(aiIntervalId);
      aiIntervalId = null;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function spawnProjectile(fromPlayer) {
    const w = canvasEl ? canvasEl.clientWidth || 760 : 760;
    const h = canvasEl ? canvasEl.clientHeight || 260 : 260;

    const startX = fromPlayer ? 120 : w - 120;
    const targetX = fromPlayer ? w - 120 : 120;
    const startY = h - 95;
    const flightTime = 1.25;
    const gravity = 520;
    const vx = (targetX - startX) / flightTime;
    const vy = -0.5 * gravity * flightTime;

    game.projectiles.push({ x: startX, y: startY, vx, vy, fromPlayer, targetX, rotation: 0 });
    playShootSound(fromPlayer);
  }

  function updateBattleDom() {
    const pHpEl = document.getElementById('cw-player-hp-text');
    const pBarEl = document.getElementById('cw-player-hp-bar');
    const aHpEl = document.getElementById('cw-ai-hp-text');
    const aBarEl = document.getElementById('cw-ai-hp-bar');
    const timerEl = document.getElementById('cw-timer');

    if (pHpEl) pHpEl.textContent = `${game.playerHp} / 100 HP`;
    if (pBarEl) pBarEl.style.width = `${game.playerHp}%`;
    if (aHpEl) aHpEl.textContent = `${game.aiHp} / 100 HP`;
    if (aBarEl) aBarEl.style.width = `${game.aiHp}%`;
    if (timerEl) {
      timerEl.textContent = formatTimer(game.timeRemaining);
      timerEl.style.color = game.timeRemaining <= 30 ? '#fb7185' : '#ffffff';
    }

    const pWordBox = document.getElementById('cw-player-word');
    const pProgress = document.getElementById('cw-player-prog');
    if (pWordBox) {
      pWordBox.innerHTML = game.playerWord
        .split('')
        .map((ch, idx) => {
          const cls =
            idx < game.playerIdx
              ? 'ch-correct'
              : idx === game.playerIdx
                ? 'ch-current'
                : 'ch-pending';
          return `<span class="${cls}">${escapeHtml(ch)}</span>`;
        })
        .join('');
    }
    if (pProgress) {
      pProgress.style.width = `${game.playerWord.length ? (game.playerIdx / game.playerWord.length) * 100 : 0}%`;
    }

    const aWordBox = document.getElementById('cw-ai-word');
    const aProgress = document.getElementById('cw-ai-prog');
    if (aWordBox) {
      aWordBox.innerHTML = game.aiWord
        .split('')
        .map((ch, idx) => {
          const cls =
            idx < game.aiIdx
              ? 'text-rose'
              : idx === game.aiIdx
                ? 'ch-current'
                : 'ch-pending';
          return `<span class="${cls}">${escapeHtml(ch)}</span>`;
        })
        .join('');
    }
    if (aProgress) {
      aProgress.style.width = `${game.aiWord.length ? (game.aiIdx / game.aiWord.length) * 100 : 0}%`;
    }
  }

  function finishBattle(won) {
    if (screen === 'ended') return;
    screen = 'ended';
    stopLoops();

    const elapsedSec = Math.max(1, Math.floor((Date.now() - game.startTime) / 1000));
    const wpm = Math.round(game.correctChars / 5 / (elapsedSec / 60)) || 0;
    const acc = game.totalChars > 0 ? Math.round((game.correctChars / game.totalChars) * 100) : 100;
    const damage = 100 - game.aiHp;
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const ss = String(elapsedSec % 60).padStart(2, '0');

    app.recordCastleMatch(won, wpm);
    if (won) {
      app.addCoins(3);
      playVictorySound();
    } else {
      playDefeatSound();
    }

    summary = { won, wpm, acc, words: game.wordsTyped, damage, duration: `${mm}:${ss}`, diff: difficulty.toUpperCase() };
    render();
  }

  function startLoops() {
    stopLoops();

    timerId = window.setInterval(() => {
      if (screen !== 'playing') return;
      game.timeRemaining = Math.max(0, game.timeRemaining - 1);
      updateBattleDom();
      if (game.timeRemaining <= 0) finishBattle(game.playerHp >= game.aiHp);
    }, 1000);

    aiIntervalId = window.setInterval(() => {
      if (screen !== 'playing' || !game.aiWord) return;
      game.aiIdx++;
      if (game.aiIdx >= game.aiWord.length) {
        spawnProjectile(false);
        game.playerHp = Math.max(0, game.playerHp - 10);
        if (game.playerHp <= 0) {
          updateBattleDom();
          finishBattle(false);
          return;
        }
        game.aiWord = pickWord(difficulty);
        game.aiIdx = 0;
      }
      updateBattleDom();
    }, AI_CHAR_DELAY[difficulty]);

    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      if (!canvasEl) return;
      const parent = canvasEl.parentElement;
      const w = parent ? parent.clientWidth : 800;
      const h = 260;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvasEl.width = w * dpr;
      canvasEl.height = h * dpr;
      canvasEl.style.width = `${w}px`;
      canvasEl.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawCastle = (x, groundY, isPlayer) => {
      const stroke = isPlayer ? '#06b6d4' : '#f43f5e';
      const banner = isPlayer ? '#0ea5e9' : '#f97316';
      ctx.save();
      ctx.translate(x, groundY - 105);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;

      ctx.fillRect(14, 28, 56, 77);
      ctx.strokeRect(14, 28, 56, 77);
      ctx.fillRect(0, 10, 22, 95);
      ctx.strokeRect(0, 10, 22, 95);
      ctx.fillRect(62, 10, 22, 95);
      ctx.strokeRect(62, 10, 22, 95);

      for (let bx = 0; bx < 84; bx += 14) {
        ctx.fillRect(bx, 0, 9, 10);
        ctx.strokeRect(bx, 0, 9, 10);
      }

      ctx.fillStyle = stroke;
      ctx.fillRect(36, 48, 12, 20);
      ctx.fillRect(7, 28, 8, 12);
      ctx.fillRect(69, 28, 8, 12);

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

    let lastTs = performance.now();
    const frame = (now) => {
      if (!active || !canvasEl) return;
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const w = canvasEl.clientWidth || 760;
      const h = 260;

      if (screen === 'playing') {
        if (game.playerShake > 0) game.playerShake = Math.max(0, game.playerShake - dt * 30);
        if (game.aiShake > 0) game.aiShake = Math.max(0, game.aiShake - dt * 30);

        const gravity = 520;
        for (let i = game.projectiles.length - 1; i >= 0; i--) {
          const p = game.projectiles[i];
          p.vy += gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += dt * (p.fromPlayer ? 8 : -8);

          game.particles.push({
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
            if (p.fromPlayer) game.aiShake = 10;
            else game.playerShake = 10;

            const impactColor = p.fromPlayer ? '#f59e0b' : '#f43f5e';
            game.shockwaves.push({ x: p.targetX, y: h - 90, r: 8, alpha: 0.9, color: impactColor });
            game.floatingDmgs.push({ x: p.targetX, y: h - 135, text: '-10 HP', color: impactColor, alpha: 1 });

            for (let k = 0; k < 20; k++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 60 + Math.random() * 140;
              game.particles.push({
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
            game.projectiles.splice(i, 1);
          }
        }

        for (let i = game.particles.length - 1; i >= 0; i--) {
          const pt = game.particles[i];
          pt.vy += 160 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= pt.decay * dt;
          if (pt.life <= 0) game.particles.splice(i, 1);
        }

        for (let i = game.shockwaves.length - 1; i >= 0; i--) {
          const sw = game.shockwaves[i];
          sw.r += 160 * dt;
          sw.alpha -= 2.2 * dt;
          if (sw.alpha <= 0) game.shockwaves.splice(i, 1);
        }

        for (let i = game.floatingDmgs.length - 1; i >= 0; i--) {
          const fd = game.floatingDmgs[i];
          fd.y -= 35 * dt;
          fd.alpha -= 1.2 * dt;
          if (fd.alpha <= 0) game.floatingDmgs.splice(i, 1);
        }
      }

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#090d16');
      sky.addColorStop(0.65, '#12182b');
      sky.addColorStop(1, '#0c1524');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      [
        [0.12, 0.18], [0.28, 0.35], [0.44, 0.14], [0.62, 0.28],
        [0.78, 0.16], [0.88, 0.38], [0.34, 0.52], [0.55, 0.45],
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx * w, sy * h, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h - 24);
      ctx.lineTo(w, h - 24);
      ctx.stroke();

      const pSx = game.playerShake > 0 ? (Math.random() - 0.5) * game.playerShake : 0;
      const aSx = game.aiShake > 0 ? (Math.random() - 0.5) * game.aiShake : 0;
      drawCastle(36 + pSx, h - 24, true);
      drawCastle(w - 120 + aSx, h - 24, false);

      game.projectiles.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.fromPlayer ? '#f59e0b' : '#06b6d4';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      game.shockwaves.forEach((sw) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      game.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      game.floatingDmgs.forEach((fd) => {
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
    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(frame);
  }

  function startBattle() {
    game.playerHp = 100;
    game.aiHp = 100;
    game.timeRemaining = matchMinutes * 60;
    game.wordsTyped = 0;
    game.correctChars = 0;
    game.totalChars = 0;
    game.startTime = Date.now();
    game.playerWord = pickWord(difficulty);
    game.playerIdx = 0;
    game.aiWord = pickWord(difficulty);
    game.aiIdx = 0;
    game.projectiles = [];
    game.particles = [];
    game.shockwaves = [];
    game.floatingDmgs = [];
    game.playerShake = 0;
    game.aiShake = 0;
    summary = null;
    screen = 'playing';
    playStartSound();
    render();
    startLoops();
  }

  function handlePlayerChar(ch) {
    if (screen !== 'playing' || !game.playerWord || ch.length !== 1) return;
    game.totalChars++;
    const expected = game.playerWord[game.playerIdx];
    const isHit = ch === expected;
    recordKeyAttempt(expected, isHit, 250);

    if (isHit) {
      game.correctChars++;
      game.playerIdx++;
      resetErrorStreak();
      playTypingSound();

      if (game.playerIdx >= game.playerWord.length) {
        game.wordsTyped++;
        spawnProjectile(true);
        game.aiHp = Math.max(0, game.aiHp - 10);
        if (game.aiHp <= 0) {
          updateBattleDom();
          finishBattle(true);
          return;
        }
        game.playerWord = pickWord(difficulty);
        game.playerIdx = 0;
      }
      updateBattleDom();
    } else {
      playErrorSound();
      emitFunnyError(expected, ch);
      const card = document.getElementById('cw-player-word-card');
      if (card) {
        card.style.borderColor = '#f43f5e';
        window.setTimeout(() => {
          card.style.borderColor = 'rgba(6, 182, 212, 0.35)';
        }, 180);
      }
    }
  }

  function onKeyDown(e) {
    if (!active || app.getActivePage() !== 'games' || screen !== 'playing') return;
    if (app.isAnyModalOpen()) return;
    if (
      e.target instanceof HTMLElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) &&
      e.target !== mobileInputEl
    ) {
      return;
    }
    if (e.target === mobileInputEl && e.key.length === 1) return;
    if (e.ctrlKey || e.altKey || e.metaKey || e.key === 'Tab') return;

    if (e.key === 'Escape') {
      e.preventDefault();
      screen = 'paused';
      render();
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      handlePlayerChar(e.key);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  function render() {
    const scores = app.getGameScores();

    if (screen === 'setup') {
      stopLoops();
      container.innerHTML = `
        <div class="surface-card">
          <div class="page-header">
            <div>
              <button type="button" id="cw-back-hub" class="back-link">← Back to Typing Games</button>
              <h2 style="font-size:1.75rem;font-weight:700;color:#fff;">Castle Typing War</h2>
              <p>Two Kings · 100 HP Castles · Ballistic Projectile Siege</p>
            </div>
            <div class="header-stats font-mono-tabular">
              <span>Wins: <strong class="text-amber">${scores.castleWins}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Best WPM: <strong class="text-accent">${scores.castleBestWpm || '—'}</strong></span>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="inset-card" style="display:flex;flex-direction:column;justify-content:space-between;">
              <div class="king-grid">
                <div class="king-card">
                  <img src="${PLAYER_KING_IMG}" alt="Player King Commander" class="king-avatar" />
                  <div class="font-display text-accent" style="margin-top:0.75rem;font-size:0.875rem;font-weight:700;">Player King</div>
                  <div style="font-size:0.75rem;color:var(--tpl-text-muted);">100 HP · Fireball Volley</div>
                </div>
                <div class="king-card">
                  <img src="${AI_KING_IMG}" alt="Rival AI Warlord" class="king-avatar is-ai" />
                  <div class="font-display text-rose" style="margin-top:0.75rem;font-size:0.875rem;font-weight:700;">AI Warlord</div>
                  <div style="font-size:0.75rem;color:var(--tpl-text-muted);">100 HP · Icebolt Barrage</div>
                </div>
              </div>

              <div style="margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--tpl-border);display:flex;flex-wrap:wrap;justify-content:space-between;gap:1rem;">
                <div>
                  <div style="margin-bottom:0.375rem;font-size:0.75rem;font-weight:600;color:var(--tpl-text-muted);">Match Length</div>
                  <div style="display:flex;gap:0.5rem;">
                    ${[2, 5, 10]
                      .map(
                        (min) => `
                      <button type="button" class="sub-pill font-mono-tabular ${matchMinutes === min ? 'is-active' : ''}" data-cw-min="${min}">${min} Min</button>
                    `,
                      )
                      .join('')}
                  </div>
                </div>
                <div>
                  <div style="margin-bottom:0.375rem;font-size:0.75rem;font-weight:600;color:var(--tpl-text-muted);">Difficulty</div>
                  <div style="display:flex;gap:0.5rem;">
                    ${['easy', 'medium', 'hard']
                      .map(
                        (d) => `
                      <button type="button" class="sub-pill is-amber ${difficulty === d ? 'is-active' : ''}" data-cw-diff="${d}" style="text-transform:capitalize;">${d}</button>
                    `,
                      )
                      .join('')}
                  </div>
                </div>
              </div>
            </div>

            <div class="inset-card">
              <h3 style="font-size:1rem;font-weight:700;color:#fff;">Battle Rules</h3>
              <ol style="margin-top:0.75rem;padding-left:1.1rem;font-size:0.875rem;line-height:1.65;color:#cbd5e1;">
                <li>Both castles start with 100 HP and a royal crown.</li>
                <li>Type the active word on your side accurately using your keyboard.</li>
                <li>Every completed word launches a parabolic fireball at the AI castle (-10 HP).</li>
                <li>The AI King types at its chosen difficulty speed and fires icebolts back.</li>
                <li>Destroy the enemy castle first—or hold higher HP when time expires—to win +3 coins.</li>
              </ol>
              <div style="margin-top:1.5rem;display:flex;flex-wrap:wrap;gap:0.75rem;">
                <button type="button" id="cw-start-btn" class="btn-amber">⚔ Start Battle</button>
                <button type="button" id="cw-cancel-btn" class="btn-secondary">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('cw-back-hub')?.addEventListener('click', onBackToHub);
      document.getElementById('cw-cancel-btn')?.addEventListener('click', onBackToHub);
      document.getElementById('cw-start-btn')?.addEventListener('click', startBattle);
      container.querySelectorAll('[data-cw-min]').forEach((b) =>
        b.addEventListener('click', () => {
          matchMinutes = Number(b.getAttribute('data-cw-min'));
          render();
        }),
      );
      container.querySelectorAll('[data-cw-diff]').forEach((b) =>
        b.addEventListener('click', () => {
          difficulty = b.getAttribute('data-cw-diff');
          render();
        }),
      );
      return;
    }

    const pauseOverlay =
      screen === 'paused'
        ? `
          <div class="canvas-overlay">
            <h3 style="font-size:1.5rem;font-weight:700;color:#fff;">Battle Paused</h3>
            <div style="display:flex;gap:0.75rem;">
              <button type="button" id="cw-resume-btn" class="btn-primary">Resume</button>
              <button type="button" id="cw-exit-btn" class="btn-secondary btn-sm">Exit Match</button>
            </div>
          </div>
        `
        : '';

    const endOverlay =
      screen === 'ended' && summary
        ? `
          <div class="modal-backdrop">
            <div class="modal-card modal-md" style="text-align:center;">
              ${
                summary.won
                  ? `<img src="${VICTORY_CROWN_IMG}" alt="Victory Crown" style="width:6rem;height:6rem;border-radius:0.75rem;object-fit:cover;border:1px solid rgba(251,191,36,0.4);margin:0 auto;display:block;" />`
                  : '<div style="font-size:3rem;">🏰</div>'
              }
              <h2 class="${summary.won ? 'text-amber' : 'text-rose'}" style="margin-top:0.75rem;font-size:1.875rem;font-weight:800;">
                ${summary.won ? 'Victory' : 'Defeat'}
              </h2>
              <p class="modal-body-text">
                ${summary.won ? 'Enemy Castle Destroyed · +3 Coins Earned' : 'Your Castle Has Fallen'}
              </p>
              <div style="margin-top:1.25rem;display:grid;grid-template-columns:repeat(3,1fr);gap:0.75rem;">
                <div class="inset-card"><div class="font-mono-tabular" style="font-size:1.125rem;font-weight:700;color:#fff;">${summary.wpm}</div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">WPM</div></div>
                <div class="inset-card"><div class="font-mono-tabular" style="font-size:1.125rem;font-weight:700;color:#fff;">${summary.acc}%</div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Accuracy</div></div>
                <div class="inset-card"><div class="font-mono-tabular" style="font-size:1.125rem;font-weight:700;color:#fff;">${summary.words}</div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Words</div></div>
                <div class="inset-card"><div class="font-mono-tabular" style="font-size:1.125rem;font-weight:700;color:#fff;">${summary.damage}%</div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Damage</div></div>
                <div class="inset-card"><div class="font-mono-tabular" style="font-size:1.125rem;font-weight:700;color:#fff;">${summary.duration}</div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Duration</div></div>
                <div class="inset-card"><div class="font-mono-tabular" style="font-size:1.125rem;font-weight:700;color:#fff;">${summary.diff}</div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Difficulty</div></div>
              </div>
              <div class="modal-actions is-centered">
                <button type="button" id="cw-again-btn" class="btn-primary">↻ Play Again</button>
                <button type="button" id="cw-setup-btn" class="btn-secondary btn-sm">Change Setup</button>
                <button type="button" id="cw-end-hub-btn" class="btn-secondary btn-sm">Back to Games</button>
              </div>
            </div>
          </div>
        `
        : '';

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:1rem;">
        <div class="battle-hud">
          <div style="display:flex;align-items:center;gap:0.75rem;">
            <img src="${PLAYER_KING_IMG}" alt="Player King" style="width:3rem;height:3rem;border-radius:999px;object-fit:cover;border:2px solid var(--tpl-accent-light);flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;font-size:0.75rem;font-weight:600;">
                <span class="text-accent">Player</span>
                <span id="cw-player-hp-text" class="font-mono-tabular">${game.playerHp} / 100 HP</span>
              </div>
              <div class="hp-bar-track"><div id="cw-player-hp-bar" class="hp-bar-fill" style="width:${game.playerHp}%;background:#22d3ee;"></div></div>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:center;gap:0.75rem;">
            <div class="inset-card" style="padding:0.45rem 1rem;text-align:center;">
              <div id="cw-timer" class="font-mono-tabular" style="font-size:1.25rem;font-weight:700;color:#fff;">${formatTimer(game.timeRemaining)}</div>
              <div style="font-size:0.625rem;color:var(--tpl-text-muted);">Time Left</div>
            </div>
            <button type="button" id="cw-pause-btn" class="btn-secondary btn-sm" style="min-height:44px;min-width:44px;">
              ${screen === 'playing' ? '❚❚' : '▶'}
            </button>
          </div>

          <div style="display:flex;align-items:center;gap:0.75rem;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;font-size:0.75rem;font-weight:600;">
                <span id="cw-ai-hp-text" class="font-mono-tabular">${game.aiHp} / 100 HP</span>
                <span class="text-rose">AI King</span>
              </div>
              <div class="hp-bar-track"><div id="cw-ai-hp-bar" class="hp-bar-fill" style="width:${game.aiHp}%;background:#f43f5e;"></div></div>
            </div>
            <img src="${AI_KING_IMG}" alt="AI King" style="width:3rem;height:3rem;border-radius:999px;object-fit:cover;border:2px solid #f43f5e;flex-shrink:0;" />
          </div>
        </div>

        <div class="canvas-frame">
          <canvas id="cw-canvas" style="display:block;width:100%;height:260px;"></canvas>
          ${pauseOverlay}
        </div>

        <div class="two-col-grid" style="margin-top:0;">
          <div id="cw-player-word-card" class="surface-card" style="border-color:rgba(6,182,212,0.35);cursor:text;">
            <input type="text" id="cw-mobile-input" class="sr-only" aria-label="Castle war mobile typing input" autocomplete="off" autocapitalize="none" spellcheck="false" />
            <div style="display:flex;justify-content:space-between;font-size:0.75rem;font-weight:600;">
              <span class="text-accent">Type Word to Fire</span>
              <span style="color:var(--tpl-text-muted);">Tap here on mobile to type</span>
            </div>
            <div id="cw-player-word" class="inset-card font-mono-tabular" style="margin-top:0.75rem;min-height:3.5rem;display:flex;align-items:center;font-size:1.5rem;letter-spacing:0.04em;"></div>
            <div class="progress-track" style="margin-top:0.75rem;"><div id="cw-player-prog" class="progress-fill" style="width:0%;"></div></div>
          </div>

          <div class="surface-card" style="border-color:rgba(244,63,94,0.25);">
            <div class="text-rose" style="font-size:0.75rem;font-weight:600;">AI King Progress</div>
            <div id="cw-ai-word" class="inset-card font-mono-tabular" style="margin-top:0.75rem;min-height:3.5rem;display:flex;align-items:center;font-size:1.5rem;letter-spacing:0.04em;"></div>
            <div class="progress-track" style="margin-top:0.75rem;"><div id="cw-ai-prog" class="progress-fill" style="width:0%;background:#f43f5e;"></div></div>
          </div>
        </div>

        ${endOverlay}
      </div>
    `;

    canvasEl = document.getElementById('cw-canvas');
    mobileInputEl = document.getElementById('cw-mobile-input');
    updateBattleDom();

    mobileInputEl?.addEventListener('input', (e) => {
      const val = e.target.value;
      for (const ch of val) handlePlayerChar(ch);
      e.target.value = '';
    });
    document.getElementById('cw-player-word-card')?.addEventListener('click', () => mobileInputEl?.focus());
    document.getElementById('cw-pause-btn')?.addEventListener('click', () => {
      screen = screen === 'playing' ? 'paused' : 'playing';
      render();
      if (screen === 'playing' || screen === 'paused') startLoops();
    });
    document.getElementById('cw-resume-btn')?.addEventListener('click', () => {
      screen = 'playing';
      render();
      startLoops();
    });
    document.getElementById('cw-exit-btn')?.addEventListener('click', () => {
      screen = 'setup';
      render();
    });
    document.getElementById('cw-again-btn')?.addEventListener('click', startBattle);
    document.getElementById('cw-setup-btn')?.addEventListener('click', () => {
      screen = 'setup';
      render();
    });
    document.getElementById('cw-end-hub-btn')?.addEventListener('click', onBackToHub);

    if (screen === 'playing' || screen === 'paused') {
      startLoops();
    }
  }

  function destroy() {
    active = false;
    stopLoops();
    window.removeEventListener('keydown', onKeyDown);
  }

  render();
  return { destroy };
}

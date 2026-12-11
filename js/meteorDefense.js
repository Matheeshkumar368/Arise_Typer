import { emitFunnyError, resetErrorStreak } from './funnyErrors.js';
import {
  playBounceSound,
  playDefeatSound,
  playErrorSound,
  playImpactSound,
  playShootSound,
  playStartSound,
  playTypingSound,
  playVictorySound,
} from './sound.js';
import { recordKeyAttempt } from './storage.js';

const W = 760;
const H = 440;
const DOME_Y = H - 34;

const WORD_POOLS = {
  cadet: [
    'sky', 'key', 'sun', 'ray', 'orb', 'jet', 'ace', 'dot', 'aim', 'map',
    'fire', 'star', 'wind', 'fast', 'code', 'bold', 'type', 'glow', 'ring',
    'wave', 'bolt', 'safe', 'core', 'play', 'dash', 'calm', 'lock', 'beam',
  ],
  striker: [
    'orbit', 'pulse', 'laser', 'spark', 'craft', 'radar', 'shield', 'comet',
    'meteor', 'vector', 'signal', 'rocket', 'flight', 'planet', 'typing',
    'striker', 'beacon', 'charge', 'fusion', 'matrix', 'launch', 'cipher',
    'zenith', 'horizon', 'gravity', 'plasma', 'target', 'velocity',
  ],
  overdrive: [
    'trajectory', 'asteroid', 'starlight', 'hyperdrive', 'keyboard', 'atmosphere',
    'propulsion', 'deflection', 'constellation', 'accelerator', 'telemetry',
    'precision', 'supernova', 'navigation', 'interceptor', 'electromagnetic',
    'overcharge', 'shockwave', 'cybernetic', 'calibration',
  ],
};

const POWERUP_WORDS = {
  shield: ['shield', 'armor', 'repair'],
  freeze: ['freeze', 'chill', 'slowmo'],
  nova: ['nova', 'blast', 'purge'],
};

const SPEED_CFG = {
  cadet: { baseVy: 34, spawnInterval: 2.1, gravity: 3.5 },
  striker: { baseVy: 46, spawnInterval: 1.65, gravity: 5.5 },
  overdrive: { baseVy: 60, spawnInterval: 1.25, gravity: 8.0 },
};

export function createMeteorDefense(app, container, onBackToHub) {
  let status = 'start';
  let difficulty = 'striker';
  let rafId = 0;
  let active = true;
  let canvasEl = null;
  let mobileInputEl = null;

  const engine = {
    score: 0,
    wave: 1,
    shields: 5,
    combo: 1,
    destroyedCount: 0,
    spawnTimer: 0.4,
    freezeTimer: 0,
    nextId: 1,
    turretAngle: -Math.PI / 2,
    lockedId: null,
    meteors: [],
    bolts: [],
    waves: [],
    sparks: [],
    stars: Array.from({ length: 65 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.6 + 0.5,
      a: Math.random() * 0.6 + 0.2,
    })),
    startTime: 0,
    lastKeyAt: null,
    correctKeys: 0,
  };

  function spawnMeteor() {
    const cfg = SPEED_CFG[difficulty];
    const usedFirst = new Set(engine.meteors.map((m) => m.word[0]));

    let kind = 'meteor';
    const roll = Math.random();
    if (roll < 0.08 && engine.shields < 5) kind = 'shield';
    else if (roll < 0.14) kind = 'freeze';
    else if (roll < 0.19 && engine.meteors.length >= 3) kind = 'nova';

    const rawPool = kind === 'meteor' ? WORD_POOLS[difficulty] : POWERUP_WORDS[kind];
    const distinctPool = rawPool.filter((w) => !usedFirst.has(w[0]));
    const pool = distinctPool.length > 0 ? distinctPool : rawPool;
    const word = pool[Math.floor(Math.random() * pool.length)];

    const x = 68 + Math.random() * (W - 136);
    const targetX = W / 2 + (Math.random() - 0.5) * 260;
    const vy = cfg.baseVy + (engine.wave - 1) * 6 + Math.random() * 12;
    const travelTime = Math.max(2, (DOME_Y + 20) / vy);
    const vx = (targetX - x) / travelTime;
    const vertices = Array.from({ length: 8 }, () => 0.78 + Math.random() * 0.36);

    engine.meteors.push({
      id: engine.nextId++,
      word,
      typedIndex: 0,
      x,
      y: -26,
      vx,
      vy,
      radius: kind === 'meteor' ? 18 + Math.min(8, word.length) : 16,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.4,
      kind,
      vertices,
    });
  }

  function computeWpm() {
    const mins = Math.max((Date.now() - (engine.startTime || Date.now())) / 60000, 1 / 600);
    return engine.correctKeys > 0 ? Math.round(engine.correctKeys / 5 / mins) : 0;
  }

  function syncHud() {
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set('md-score', String(engine.score));
    set('md-wave', String(engine.wave));
    set('md-wpm', String(computeWpm()));
    set('md-combo', `${engine.combo}×`);
    set('md-shields', `${engine.shields}/5`);
    const frEl = document.getElementById('md-freeze');
    if (frEl) {
      const sec = Math.ceil(engine.freezeTimer);
      frEl.textContent = sec > 0 ? `Freeze ${sec}s` : '';
    }
  }

  function detonateMeteor(m, bonusScore = true) {
    const color =
      m.kind === 'shield'
        ? '#10b981'
        : m.kind === 'freeze'
          ? '#38bdf8'
          : m.kind === 'nova'
            ? '#a78bfa'
            : '#f59e0b';

    engine.waves.push({
      x: m.x,
      y: m.y,
      radius: 8,
      maxRadius: m.kind === 'nova' ? 180 : 62,
      alpha: 1,
      color,
    });

    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 170;
      engine.sparks.push({
        x: m.x,
        y: m.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.75,
        color,
      });
    }

    if (bonusScore) {
      engine.destroyedCount++;
      engine.score += m.word.length * 15 * engine.combo;
      engine.combo = Math.min(10, engine.combo + 1);
      engine.wave = 1 + Math.floor(engine.destroyedCount / 8);

      if (m.kind === 'shield') {
        engine.shields = Math.min(5, engine.shields + 1);
        playBounceSound(820);
      } else if (m.kind === 'freeze') {
        engine.freezeTimer = 5;
        playBounceSound(660);
      } else if (m.kind === 'nova') {
        playVictorySound();
        engine.meteors
          .filter((o) => o.id !== m.id)
          .forEach((o) => {
            engine.score += o.word.length * 10;
            engine.waves.push({ x: o.x, y: o.y, radius: 6, maxRadius: 50, alpha: 0.9, color: '#a78bfa' });
          });
        engine.meteors = [];
        engine.lockedId = null;
      }
    }
  }

  function startGame() {
    cancelAnimationFrame(rafId);
    engine.score = 0;
    engine.wave = 1;
    engine.shields = 5;
    engine.combo = 1;
    engine.destroyedCount = 0;
    engine.spawnTimer = 0.25;
    engine.freezeTimer = 0;
    engine.lockedId = null;
    engine.meteors = [];
    engine.bolts = [];
    engine.waves = [];
    engine.sparks = [];
    engine.startTime = Date.now();
    engine.lastKeyAt = null;
    engine.correctKeys = 0;
    engine.turretAngle = -Math.PI / 2;

    status = 'playing';
    spawnMeteor();
    playStartSound();
    render();
    startRenderLoop();
  }

  function handleTypedChar(rawChar) {
    if (status !== 'playing') return;
    const ch = rawChar.toLowerCase();
    if (!/^[a-z]$/.test(ch)) return;

    const now = performance.now();
    const deltaMs = engine.lastKeyAt !== null ? now - engine.lastKeyAt : 260;
    engine.lastKeyAt = now;

    let target =
      engine.lockedId !== null ? engine.meteors.find((m) => m.id === engine.lockedId) || null : null;

    if (!target) {
      const candidates = engine.meteors
        .filter((m) => m.word[0] === ch)
        .sort((a, b) => b.y - a.y);
      if (candidates.length === 0) {
        engine.combo = 1;
        playErrorSound();
        emitFunnyError(undefined, ch);
        syncHud();
        return;
      }
      target = candidates[0];
      engine.lockedId = target.id;
    }

    const expected = target.word[target.typedIndex];
    const isCorrect = ch === expected;
    recordKeyAttempt(expected, isCorrect, deltaMs);

    if (!isCorrect) {
      engine.combo = 1;
      playErrorSound();
      emitFunnyError(expected, ch);
      syncHud();
      return;
    }

    resetErrorStreak();
    engine.correctKeys++;
    target.typedIndex++;
    engine.turretAngle = Math.atan2(target.y - DOME_Y, target.x - W / 2);

    engine.bolts.push({
      x: W / 2 + Math.cos(engine.turretAngle) * 20,
      y: DOME_Y + Math.sin(engine.turretAngle) * 20,
      tx: target.x,
      ty: target.y,
      life: 0.16,
      color: target.kind === 'meteor' ? '#06b6d4' : '#10b981',
    });

    if (target.typedIndex >= target.word.length) {
      playShootSound(true);
      const idx = engine.meteors.findIndex((m) => m.id === target.id);
      if (idx >= 0) engine.meteors.splice(idx, 1);
      engine.lockedId = null;
      detonateMeteor(target, true);
    } else {
      playTypingSound();
    }
    syncHud();
  }

  function startRenderLoop() {
    cancelAnimationFrame(rafId);
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    let lastTs = performance.now();
    let hudTick = 0;

    const frame = (now) => {
      if (!active || !canvasEl) return;
      const dt = Math.min((now - lastTs) / 1000, 0.033);
      lastTs = now;

      if (status === 'playing') {
        const cfg = SPEED_CFG[difficulty];
        if (engine.freezeTimer > 0) engine.freezeTimer = Math.max(0, engine.freezeTimer - dt);
        const speedMult = engine.freezeTimer > 0 ? 0.35 : 1;

        engine.spawnTimer -= dt * speedMult;
        if (engine.spawnTimer <= 0) {
          engine.spawnTimer = Math.max(0.65, cfg.spawnInterval - (engine.wave - 1) * 0.09);
          spawnMeteor();
        }

        for (let i = engine.meteors.length - 1; i >= 0; i--) {
          const m = engine.meteors[i];
          m.vy += cfg.gravity * dt * speedMult;
          m.x += m.vx * dt * speedMult;
          m.y += m.vy * dt * speedMult;
          m.angle += m.spin * dt;
          m.x = Math.max(46, Math.min(W - 46, m.x));

          if (m.y + m.radius >= DOME_Y) {
            if (engine.lockedId === m.id) engine.lockedId = null;
            engine.meteors.splice(i, 1);
            detonateMeteor(m, false);

            if (m.kind === 'meteor') {
              engine.shields--;
              engine.combo = 1;
              playImpactSound();
              if (engine.shields <= 0) {
                status = 'gameover';
                app.saveDefenseScore(engine.score, engine.wave);
                if (engine.score >= 300) app.addCoins(Math.min(6, Math.floor(engine.score / 300)));
                playDefeatSound();
                render();
                return;
              }
              syncHud();
            }
          }
        }

        for (let i = engine.bolts.length - 1; i >= 0; i--) {
          engine.bolts[i].life -= dt;
          if (engine.bolts[i].life <= 0) engine.bolts.splice(i, 1);
        }

        for (let i = engine.waves.length - 1; i >= 0; i--) {
          const wv = engine.waves[i];
          wv.radius += (wv.maxRadius - wv.radius) * 7 * dt + 45 * dt;
          wv.alpha -= dt * 2.1;
          if (wv.alpha <= 0) engine.waves.splice(i, 1);
        }

        for (let i = engine.sparks.length - 1; i >= 0; i--) {
          const sp = engine.sparks[i];
          sp.vy += 240 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt * 1.45;
          if (sp.life <= 0) engine.sparks.splice(i, 1);
        }

        hudTick += dt;
        if (hudTick >= 0.25) {
          hudTick = 0;
          syncHud();
        }
      }

      ctx.fillStyle = '#080c14';
      ctx.fillRect(0, 0, W, H);

      engine.stars.forEach((st) => {
        ctx.fillStyle = `rgba(226, 232, 240, ${st.a})`;
        ctx.fillRect(st.x, st.y, st.r, st.r);
      });

      if (engine.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(0, 0, W, H);
      }

      ctx.strokeStyle = engine.shields <= 1 ? 'rgba(244, 63, 94, 0.7)' : 'rgba(6, 182, 212, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, DOME_Y);
      ctx.lineTo(W, DOME_Y);
      ctx.stroke();

      ctx.save();
      ctx.translate(W / 2, DOME_Y);
      ctx.rotate(engine.turretAngle);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(0, -4, 24, 8);
      ctx.restore();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(W / 2, DOME_Y, 18, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.stroke();

      const locked =
        engine.lockedId !== null ? engine.meteors.find((m) => m.id === engine.lockedId) : null;
      if (locked) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(W / 2, DOME_Y);
        ctx.lineTo(locked.x, locked.y);
        ctx.stroke();
        ctx.restore();
      }

      engine.bolts.forEach((b) => {
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = Math.max(0, b.life / 0.16);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.tx, b.ty);
        ctx.stroke();
        ctx.restore();
      });

      engine.meteors.forEach((m) => {
        const isLocked = m.id === engine.lockedId;
        const fill =
          m.kind === 'shield'
            ? '#065f46'
            : m.kind === 'freeze'
              ? '#0c4a6e'
              : m.kind === 'nova'
                ? '#4c1d95'
                : '#1e293b';
        const stroke = isLocked
          ? '#22d3ee'
          : m.kind === 'shield'
            ? '#10b981'
            : m.kind === 'freeze'
              ? '#38bdf8'
              : m.kind === 'nova'
                ? '#a78bfa'
                : '#f59e0b';

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle);
        ctx.beginPath();
        m.vertices.forEach((v, idx) => {
          const ang = (idx / m.vertices.length) * Math.PI * 2;
          const r = m.radius * v;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isLocked ? 2.5 : 1.75;
        ctx.stroke();
        ctx.restore();

        ctx.font = '700 14px "JetBrains Mono", monospace';
        const textW = ctx.measureText(m.word).width;
        const boxW = textW + 16;
        const boxH = 24;
        const boxX = Math.max(8, Math.min(W - boxW - 8, m.x - boxW / 2));
        const boxY = Math.max(6, m.y - m.radius - 30);

        ctx.fillStyle = isLocked ? 'rgba(8, 51, 68, 0.95)' : 'rgba(9, 13, 20, 0.92)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, boxH, 6);
        else ctx.rect(boxX, boxY, boxW, boxH);
        ctx.fill();
        ctx.strokeStyle = isLocked ? '#22d3ee' : 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const typedPart = m.word.slice(0, m.typedIndex);
        const remPart = m.word.slice(m.typedIndex);
        let cursorX = boxX + 8;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        if (typedPart) {
          ctx.fillStyle = '#34d399';
          ctx.fillText(typedPart, cursorX, boxY + boxH / 2);
          cursorX += ctx.measureText(typedPart).width;
        }
        if (remPart) {
          ctx.fillStyle = isLocked ? '#22d3ee' : '#f8fafc';
          ctx.fillText(remPart[0], cursorX, boxY + boxH / 2);
          cursorX += ctx.measureText(remPart[0]).width;
          if (remPart.length > 1) {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillText(remPart.slice(1), cursorX, boxY + boxH / 2);
          }
        }
      });

      engine.waves.forEach((wv) => {
        ctx.save();
        ctx.strokeStyle = wv.color;
        ctx.globalAlpha = Math.max(0, wv.alpha);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(wv.x, wv.y, wv.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      engine.sparks.forEach((sp) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
        ctx.restore();
      });

      if (status === 'playing' || status === 'paused') {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);
  }

  function onKeyDown(ev) {
    if (!active || app.getActivePage() !== 'games') return;
    if (app.isAnyModalOpen()) return;
    if (
      ev.target instanceof HTMLElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName) &&
      ev.target !== mobileInputEl
    ) {
      return;
    }
    if (ev.target === mobileInputEl && ev.key.length === 1) return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

    if (ev.key === 'Escape' || ev.key === 'Tab') {
      if (status === 'playing' && engine.lockedId !== null) {
        ev.preventDefault();
        engine.lockedId = null;
        return;
      }
      if (ev.key === 'Escape' && (status === 'playing' || status === 'paused')) {
        ev.preventDefault();
        status = status === 'playing' ? 'paused' : 'playing';
        render();
        if (status === 'playing' || status === 'paused') startRenderLoop();
      }
      return;
    }

    if (ev.key.length === 1 && status === 'playing') {
      ev.preventDefault();
      handleTypedChar(ev.key);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  function render() {
    const scores = app.getGameScores();

    if (status === 'start') {
      cancelAnimationFrame(rafId);
      container.innerHTML = `
        <div class="surface-card">
          <div class="page-header">
            <div>
              <button type="button" id="md-back-hub" class="back-link">← Back to Typing Games</button>
              <h2 style="font-size:1.75rem;font-weight:700;color:#fff;">Meteor Word Defense 2D</h2>
              <p>Gravity-Accelerated Word Meteors · Laser Target Lock · Power-Up Pods</p>
            </div>
            <div class="header-stats font-mono-tabular">
              <span>High Score: <strong class="text-amber">${scores.defenseBestScore}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Best Wave: <strong class="text-accent">${scores.defenseBestWave}</strong></span>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="inset-card">
              <h3 style="font-size:1rem;font-weight:700;color:#fff;">How to Play</h3>
              <ul style="margin-top:0.75rem;padding-left:1.1rem;font-size:0.875rem;line-height:1.65;color:#cbd5e1;">
                <li>Type the first letter of any falling meteor to lock your plasma turret onto it.</li>
                <li>Finish typing the word to shatter the meteor before it breaches your shield dome.</li>
                <li>Type green Shield, blue Freeze, or violet Nova pods for special tactical boosts.</li>
                <li>Press Tab or Esc anytime to switch target lock or pause the wave.</li>
              </ul>
            </div>

            <div class="inset-card" style="display:flex;flex-direction:column;justify-content:space-between;">
              <div>
                <div style="font-size:0.75rem;font-weight:600;color:var(--tpl-text-muted);">Word &amp; Speed Difficulty</div>
                <div style="margin-top:0.5rem;display:flex;gap:0.5rem;">
                  ${['cadet', 'striker', 'overdrive']
                    .map(
                      (d) => `
                    <button type="button" class="sub-pill ${difficulty === d ? 'is-active' : ''}" data-md-diff="${d}" style="text-transform:capitalize;">${d}</button>
                  `,
                    )
                    .join('')}
                </div>
              </div>
              <div style="margin-top:1.5rem;display:flex;flex-wrap:wrap;gap:0.75rem;">
                <button type="button" id="md-launch-btn" class="btn-primary">▶ Launch Defense</button>
                <button type="button" id="md-cancel-btn" class="btn-secondary">Back</button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('md-back-hub')?.addEventListener('click', onBackToHub);
      document.getElementById('md-cancel-btn')?.addEventListener('click', onBackToHub);
      document.getElementById('md-launch-btn')?.addEventListener('click', startGame);
      container.querySelectorAll('[data-md-diff]').forEach((b) =>
        b.addEventListener('click', () => {
          difficulty = b.getAttribute('data-md-diff');
          render();
        }),
      );
      return;
    }

    const overlayHtml =
      status === 'paused'
        ? `
          <div class="canvas-overlay">
            <h3 style="font-size:1.5rem;font-weight:700;color:#fff;">Defense Paused</h3>
            <div style="display:flex;gap:0.75rem;">
              <button type="button" id="md-resume-btn" class="btn-primary">Resume</button>
              <button type="button" id="md-quit-btn" class="btn-secondary btn-sm">Quit</button>
            </div>
          </div>
        `
        : status === 'gameover'
          ? `
            <div class="canvas-overlay">
              <h3 class="text-rose" style="font-size:1.875rem;font-weight:700;">Dome Breached</h3>
              <p class="font-mono-tabular" style="font-size:0.875rem;color:#cbd5e1;">
                Final Score: <strong class="text-accent">${engine.score}</strong> · Wave ${engine.wave} · ${computeWpm()} WPM
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:0.75rem;justify-content:center;">
                <button type="button" id="md-again-btn" class="btn-primary">Play Again</button>
                <button type="button" id="md-hub-btn" class="btn-secondary btn-sm">Back to Games</button>
              </div>
            </div>
          `
          : '';

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:1rem;">
        <div class="surface-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;padding:0.75rem 1.25rem;">
          <div class="font-mono-tabular" style="display:flex;flex-wrap:wrap;align-items:center;gap:1.25rem;font-size:0.875rem;">
            <span><span style="color:var(--tpl-text-muted);">Score: </span><strong id="md-score" class="text-accent">${engine.score}</strong></span>
            <span><span style="color:var(--tpl-text-muted);">Wave: </span><strong id="md-wave" class="text-white">${engine.wave}</strong></span>
            <span><span style="color:var(--tpl-text-muted);">WPM: </span><strong id="md-wpm" class="text-emerald">${computeWpm()}</strong></span>
            <span><span style="color:var(--tpl-text-muted);">Combo: </span><strong id="md-combo" class="text-amber">${engine.combo}×</strong></span>
            <span><span style="color:var(--tpl-text-muted);">Shields: </span><strong id="md-shields" class="text-rose">${engine.shields}/5</strong></span>
            <span id="md-freeze" style="font-size:0.75rem;font-weight:600;color:#7dd3fc;"></span>
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button type="button" id="md-kb-btn" class="btn-secondary btn-sm">Keyboard</button>
            <button type="button" id="md-pause-btn" class="btn-secondary btn-sm">${status === 'playing' ? 'Pause' : 'Resume'}</button>
            <button type="button" id="md-restart-btn" class="btn-secondary btn-sm">Restart</button>
            <button type="button" id="md-top-back-btn" class="btn-secondary btn-sm">Exit</button>
          </div>
        </div>

        <input type="text" id="md-mobile-input" class="sr-only" aria-label="Mobile meteor typing input" autocomplete="off" autocapitalize="none" spellcheck="false" />

        <div class="canvas-frame">
          <canvas id="md-canvas" width="${W}" height="${H}" style="display:block;width:100%;max-width:760px;margin:0 auto;aspect-ratio:760/440;cursor:text;"></canvas>
          ${overlayHtml}
        </div>

        <p style="text-align:center;font-size:0.75rem;color:var(--tpl-text-muted);">
          Type any meteor word directly on your keyboard · Press Tab to switch lock target
        </p>
      </div>
    `;

    canvasEl = document.getElementById('md-canvas');
    mobileInputEl = document.getElementById('md-mobile-input');

    canvasEl?.addEventListener('click', () => mobileInputEl?.focus());
    document.getElementById('md-kb-btn')?.addEventListener('click', () => mobileInputEl?.focus());
    mobileInputEl?.addEventListener('input', (e) => {
      for (const ch of e.target.value) handleTypedChar(ch);
      e.target.value = '';
    });

    document.getElementById('md-pause-btn')?.addEventListener('click', () => {
      status = status === 'playing' ? 'paused' : 'playing';
      render();
      if (status === 'playing' || status === 'paused') startRenderLoop();
    });
    document.getElementById('md-restart-btn')?.addEventListener('click', startGame);
    document.getElementById('md-top-back-btn')?.addEventListener('click', onBackToHub);
    document.getElementById('md-resume-btn')?.addEventListener('click', () => {
      status = 'playing';
      render();
      startRenderLoop();
    });
    document.getElementById('md-quit-btn')?.addEventListener('click', () => {
      status = 'start';
      render();
    });
    document.getElementById('md-again-btn')?.addEventListener('click', startGame);
    document.getElementById('md-hub-btn')?.addEventListener('click', onBackToHub);

    if (status === 'playing' || status === 'paused') {
      startRenderLoop();
    }
  }

  function destroy() {
    active = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
  }

  render();
  return { destroy };
}

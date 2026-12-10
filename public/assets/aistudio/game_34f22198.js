/* =========================================================================
   ARISE TYPER — GAME ENGINE & CASTLE TYPING WAR (game.js)
   Scalable Modular Architecture: GameManager, CastleWarGame, CanvasRenderer, AudioEngine
   ========================================================================= */

(() => {
  "use strict";

  /* ----------------------------------------------------------------------
   * 1. WORD BANKS & CONFIGURATION
   * -------------------------------------------------------------------- */
  const WORD_BANKS = {
    easy: [
      "code", "fast", "type", "fire", "king", "blue", "cyan", "war", "hero", "game",
      "star", "neon", "glow", "rule", "win", "cast", "jump", "dash", "bold", "dark",
      "core", "rank", "gold", "iron", "link", "rush", "wave", "shield", "power", "storm"
    ],
    medium: [
      "knowledge", "power", "victory", "castle", "conquer", "battle", "warrior", "kingdom",
      "fortress", "defense", "strike", "plasma", "fireball", "accuracy", "command",
      "futuristic", "overdrive", "champion", "throne", "challenge", "tactical", "counter"
    ],
    hard: [
      "sovereignty", "destruction", "annihilation", "cybernetics", "unstoppable",
      "glassmorphism", "architectural", "simultaneous", "jurisdiction", "electrifying",
      "extraordinary", "optimization", "fortification", "overwhelming", "invincible"
    ]
  };

  const AI_CONFIG = {
    easy:   { wpm: 35,  charDelayMs: 340, fireIntervalMs: 3800 },
    medium: { wpm: 50,  charDelayMs: 240, fireIntervalMs: 2700 },
    hard:   { wpm: 65,  charDelayMs: 185, fireIntervalMs: 1900 }
  };

  /* ----------------------------------------------------------------------
   * 2. AUDIO SYNTHESIZER (WEB AUDIO API)
   * -------------------------------------------------------------------- */
  class AudioEngine {
    constructor() {
      this.ctx = null;
    }

    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    }

    playShoot(isPlayer = true) {
      this.init();
      if (!this.ctx) return;
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = isPlayer ? "sine" : "sawtooth";
        const startFreq = isPlayer ? 880 : 440;
        const endFreq = isPlayer ? 220 : 110;
        osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + 0.15);

        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
      } catch (e) {}
    }

    playImpact() {
      this.init();
      if (!this.ctx) return;
      try {
        const bufferSize = this.ctx.sampleRate * 0.2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

        noise.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();
      } catch (e) {}
    }

    playVictory() {
      this.init();
      if (!this.ctx) return;
      try {
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          const startTime = this.ctx.currentTime + idx * 0.12;
          gain.gain.setValueAtTime(0.25, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(startTime);
          osc.stop(startTime + 0.35);
        });
      } catch (e) {}
    }

    playDefeat() {
      this.init();
      if (!this.ctx) return;
      try {
        const notes = [440, 415.30, 392, 349.23]; // A4, Ab4, G4, F4
        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.value = freq;
          const startTime = this.ctx.currentTime + idx * 0.15;
          gain.gain.setValueAtTime(0.2, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(startTime);
          osc.stop(startTime + 0.4);
        });
      } catch (e) {}
    }
  }

  const audioEngine = new AudioEngine();

  /* ----------------------------------------------------------------------
   * 3. CANVAS ARENA RENDERER (PROJECTILES & EXPLOSIONS)
   * -------------------------------------------------------------------- */
  /* ----------------------------------------------------------------------
   * 3. CANVAS ARENA RENDERER (PROJECTILES & EXPLOSIONS WITH SPRITE ASSETS)
   * -------------------------------------------------------------------- */
  class BattleCanvasRenderer {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
      this.projectiles = [];
      this.particles = [];
      this.explosions = [];
      this.floatingTexts = [];
      this.animId = null;
      this.tick = 0;
      this.playerCastleShake = 0;
      this.aiCastleShake = 0;

      // Sprite Image Assets
      this.images = {
        arenaBg: new Image(),
        blueCastle: new Image(),
        redFortress: new Image(),
        fireball: new Image(),
        iceball: new Image(),
        explosion: new Image()
      };

      this.images.arenaBg.src = "assets/backgrounds/arena-bg.png";
      this.images.blueCastle.src = "assets/castles/blue-castle.png";
      this.images.redFortress.src = "assets/castles/red-fortress.png";
      this.images.fireball.src = "assets/effects/fireball.png";
      this.images.iceball.src = "assets/effects/iceball.png";
      this.images.explosion.src = "assets/effects/explosion.png";

      this.init();
    }

    init() {
      if (!this.canvas) return;
      this.resize();
      window.addEventListener("resize", () => this.resize());
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.canvas.width = rect.width || 800;
      this.canvas.height = rect.height || 280;
    }

    start() {
      if (this.animId) cancelAnimationFrame(this.animId);
      const loop = () => {
        this.tick++;
        this.update();
        this.draw();
        this.animId = requestAnimationFrame(loop);
      };
      this.animId = requestAnimationFrame(loop);
    }

    stop() {
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
    }

    spawnProjectile(fromLeft = true) {
      if (!this.canvas) return;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const startX = fromLeft ? 130 : w - 130;
      const targetX = fromLeft ? w - 130 : 130;
      const startY = h - 100;

      this.projectiles.push({
        x: startX,
        y: startY,
        startX,
        targetX,
        startY,
        fromLeft,
        progress: 0,
        speed: 0.0066, // Exactly 2.5 seconds (2500ms) duration for smooth, easily visible flight
        rotation: 0,
        color: fromLeft ? "#ff6600" : "#00f3ff"
      });

      audioEngine.playShoot(fromLeft);
    }

    triggerImpact(x, y, isPlayerTarget = false) {
      audioEngine.playImpact();
      const color = isPlayerTarget ? "#ff2a6d" : "#ff9900";

      if (isPlayerTarget) {
        this.playerCastleShake = 12;
      } else {
        this.aiCastleShake = 12;
      }

      // Explosion Sprite Burst Effect
      this.explosions.push({
        x,
        y: y - 20,
        scale: 0.4,
        maxScale: 1.4,
        alpha: 1.0,
        life: 1.0
      });

      // Flying Flame & Spark Debris Particles
      for (let i = 0; i < 26; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 5;
        this.particles.push({
          x,
          y: y - 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          radius: 2 + Math.random() * 4,
          life: 1.0,
          decay: 0.02 + Math.random() * 0.02,
          color: Math.random() > 0.4 ? color : "#ffffff"
        });
      }

      // Damage Text
      this.floatingTexts.push({
        x,
        y: y - 40,
        text: "-10 HP",
        color: isPlayerTarget ? "#ff2a6d" : "#00ffff",
        alpha: 1.0
      });
    }

    update() {
      if (!this.canvas) return;

      if (this.playerCastleShake > 0) this.playerCastleShake--;
      if (this.aiCastleShake > 0) this.aiCastleShake--;

      // Update Projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.progress += p.speed;

        p.x = p.startX + (p.targetX - p.startX) * p.progress;
        
        // High curved arc path (-80px peak at offset 0.5)
        const arcHeight = Math.sin(p.progress * Math.PI) * 85;
        p.y = p.startY - arcHeight;
        p.rotation += p.fromLeft ? 0.06 : -0.06;

        // Dynamic Particle Tail Trail
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 6,
          y: p.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.8,
          radius: 2 + Math.random() * 3,
          life: 0.6,
          decay: 0.03,
          color: p.color
        });

        if (p.progress >= 1) {
          this.triggerImpact(p.targetX, p.startY, !p.fromLeft);
          this.projectiles.splice(i, 1);
        }
      }

      // Update Explosions
      for (let i = this.explosions.length - 1; i >= 0; i--) {
        const ex = this.explosions[i];
        ex.scale += (ex.maxScale - ex.scale) * 0.15;
        ex.alpha -= 0.04;
        if (ex.alpha <= 0) this.explosions.splice(i, 1);
      }

      // Update Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.08; // gravity
        pt.life -= pt.decay;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // Update Floating Texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 0.8;
        ft.alpha -= 0.02;
        if (ft.alpha <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    draw() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      ctx.clearRect(0, 0, w, h);

      // 1. Zero-Lag Pure Gradient Space Backdrop (No Heavy Image Loads)
      const spaceGrad = ctx.createLinearGradient(0, 0, 0, h);
      spaceGrad.addColorStop(0, "#0a0f1e");
      spaceGrad.addColorStop(0.4, "#151030");
      spaceGrad.addColorStop(1, "#0d1a2a");
      ctx.fillStyle = spaceGrad;
      ctx.fillRect(0, 0, w, h);

      // Nebula Ambient Glow
      const glowGrad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2);
      glowGrad.addColorStop(0, "rgba(100, 50, 200, 0.15)");
      glowGrad.addColorStop(1, "transparent");
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, w, h);

      // Starfield
      ctx.fillStyle = "#ffffff";
      const starPositions = [[0.1, 0.2], [0.25, 0.4], [0.45, 0.15], [0.65, 0.3], [0.85, 0.2], [0.15, 0.7], [0.55, 0.75], [0.9, 0.65]];
      starPositions.forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx * w, sy * h, (sx * 10) % 2 === 0 ? 1.5 : 1, 0, Math.PI * 2);
        ctx.fill();
      });

      // Ground Glow Line
      ctx.strokeStyle = "rgba(0, 243, 255, 0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h - 25);
      ctx.lineTo(w, h - 25);
      ctx.stroke();

      // 2. Draw Castles (Player Left, AI Right)
      const floatOffsetY = Math.sin(this.tick * 0.04) * 4;

      // Player Castle
      const pShakeX = this.playerCastleShake > 0 ? (Math.random() - 0.5) * this.playerCastleShake : 0;
      const pShakeY = this.playerCastleShake > 0 ? (Math.random() - 0.5) * this.playerCastleShake : 0;
      this.drawCastleSprite(ctx, 30 + pShakeX, h - 185 + floatOffsetY + pShakeY, 140, 160, true);

      // AI Castle
      const aiShakeX = this.aiCastleShake > 0 ? (Math.random() - 0.5) * this.aiCastleShake : 0;
      const aiShakeY = this.aiCastleShake > 0 ? (Math.random() - 0.5) * this.aiCastleShake : 0;
      this.drawCastleSprite(ctx, w - 170 + aiShakeX, h - 185 - floatOffsetY + aiShakeY, 140, 160, false);

      // 3. Draw Projectiles
      this.projectiles.forEach((p) => {
        const sprite = p.fromLeft ? this.images.fireball : this.images.iceball;
        const size = 50;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (sprite.complete && sprite.naturalWidth > 0) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 15;
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 15;
          ctx.fill();
        }
        ctx.restore();
      });

      // 4. Draw Explosions
      this.explosions.forEach((ex) => {
        const size = 120 * ex.scale;
        ctx.save();
        ctx.globalAlpha = Math.max(0, ex.alpha);
        if (this.images.explosion.complete && this.images.explosion.naturalWidth > 0) {
          ctx.drawImage(this.images.explosion, ex.x - size / 2, ex.y - size / 2, size, size);
        } else {
          ctx.beginPath();
          ctx.arc(ex.x, ex.y, size / 2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 100, 0, 0.8)";
          ctx.fill();
        }
        ctx.restore();
      });

      // 5. Draw Particles
      this.particles.forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1.0;
      });

      // 6. Draw Floating Damage Text
      this.floatingTexts.forEach((ft) => {
        ctx.font = "900 16px 'JetBrains Mono', monospace";
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.shadowColor = ft.color;
        ctx.shadowBlur = 10;
        ctx.fillText(ft.text, ft.x - 25, ft.y);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1.0;
      });
    }

    drawCastleSprite(ctx, x, y, width, height, isPlayer = true) {
      const img = isPlayer ? this.images.blueCastle : this.images.redFortress;
      const glowColor = isPlayer ? "#00f3ff" : "#ff2a6d";

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (img.complete && img.naturalWidth > 0) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 20;
        ctx.drawImage(img, x, y, width, height);
      } else {
        // Vector fallback castle
        this.drawCastle(ctx, x, y + height, isPlayer);
      }
      ctx.restore();
    }

    drawCastle(ctx, x, groundY, isPlayer = true) {
      const color = isPlayer ? "#00f3ff" : "#ff2a6d";
      const bannerColor = isPlayer ? "#0077ff" : "#ff6600";

      ctx.save();
      ctx.translate(x, groundY - 110);

      // Base Keep
      ctx.fillStyle = "#0c1524";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillRect(10, 30, 60, 80);
      ctx.strokeRect(10, 30, 60, 80);

      // Towers
      ctx.fillRect(0, 10, 22, 100);
      ctx.strokeRect(0, 10, 22, 100);

      ctx.fillRect(58, 10, 22, 100);
      ctx.strokeRect(58, 10, 22, 100);

      // Battlements
      for (let bx = 0; bx < 80; bx += 14) {
        ctx.fillRect(bx, 0, 8, 12);
        ctx.strokeRect(bx, 0, 8, 12);
      }

      // Windows
      ctx.fillStyle = color;
      ctx.fillRect(34, 50, 12, 18);
      ctx.fillRect(7, 30, 8, 12);
      ctx.fillRect(65, 30, 8, 12);

      // Flag Pole & Banner
      ctx.strokeStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(40, -25);
      ctx.stroke();

      ctx.fillStyle = bannerColor;
      ctx.beginPath();
      ctx.moveTo(40, -25);
      ctx.lineTo(60, -17);
      ctx.lineTo(40, -9);
      ctx.closePath();
      ctx.fill();

      // Crown Above Castle
      ctx.font = "16px sans-serif";
      ctx.fillText("👑", 32, -30);

      ctx.restore();
    }
  }

  /* ----------------------------------------------------------------------
   * 4. CASTLE TYPING WAR GAME ENGINE
   * -------------------------------------------------------------------- */
  class CastleWarGame {
    constructor() {
      this.difficulty = "medium";
      this.matchLengthMin = 5;
      this.matchTimeSec = 300;
      this.timerRemaining = 300;

      this.playerHp = 100;
      this.aiHp = 100;

      this.wordsTyped = 0;
      this.correctChars = 0;
      this.totalChars = 0;
      this.startTime = null;

      this.currentWord = "";
      this.playerInputIndex = 0;

      this.aiWord = "";
      this.aiInputIndex = 0;

      this.isPlaying = false;
      this.timerInterval = null;
      this.aiTimerInterval = null;
      this.canvasRenderer = null;
    }

    initUI() {
      this.canvasRenderer = new BattleCanvasRenderer("castleWarCanvas");
    }

    setDifficulty(diff) {
      if (AI_CONFIG[diff]) this.difficulty = diff;
    }

    setMatchLength(min) {
      this.matchLengthMin = min;
      this.matchTimeSec = min * 60;
      this.timerRemaining = this.matchTimeSec;
    }

    start() {
      this.playerHp = 100;
      this.aiHp = 100;
      this.wordsTyped = 0;
      this.correctChars = 0;
      this.totalChars = 0;
      this.startTime = Date.now();
      this.timerRemaining = this.matchTimeSec;
      this.isPlaying = true;

      this.updateHpBars();
      this.updateTimerDisplay();

      if (this.canvasRenderer) this.canvasRenderer.start();

      this.nextPlayerWord();
      this.nextAiWord();

      // Timer Loop
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.timerInterval = setInterval(() => {
        this.timerRemaining--;
        this.updateTimerDisplay();

        if (this.timerRemaining <= 0) {
          this.endGame();
        }
      }, 1000);

      // AI Typing Loop
      const cfg = AI_CONFIG[this.difficulty];
      if (this.aiTimerInterval) clearInterval(this.aiTimerInterval);
      this.aiTimerInterval = setInterval(() => {
        if (!this.isPlaying) return;
        this.stepAiTyping();
      }, cfg.charDelayMs);
    }

    stop() {
      this.isPlaying = false;
      if (this.timerInterval) clearInterval(this.timerInterval);
      if (this.aiTimerInterval) clearInterval(this.aiTimerInterval);
      if (this.canvasRenderer) this.canvasRenderer.stop();
    }

    nextPlayerWord() {
      const bank = WORD_BANKS[this.difficulty] || WORD_BANKS.medium;
      this.currentWord = bank[Math.floor(Math.random() * bank.length)];
      this.playerInputIndex = 0;
      this.renderPlayerWord();
    }

    nextAiWord() {
      const bank = WORD_BANKS[this.difficulty] || WORD_BANKS.medium;
      this.aiWord = bank[Math.floor(Math.random() * bank.length)];
      this.aiInputIndex = 0;
      this.renderAiWord();
    }

    handlePlayerKey(key) {
      if (!this.isPlaying || !this.currentWord) return;

      if (key.length === 1) {
        const expected = this.currentWord[this.playerInputIndex];
        this.totalChars++;

        if (key === expected) {
          this.correctChars++;
          this.playerInputIndex++;
          audioEngine.init();

          if (this.playerInputIndex >= this.currentWord.length) {
            // Word Completed! Launch attack!
            this.wordsTyped++;
            if (this.canvasRenderer) this.canvasRenderer.spawnProjectile(true);

            // Damage AI Castle
            this.aiHp = Math.max(0, this.aiHp - 10);
            this.updateHpBars();

            if (this.aiHp <= 0) {
              this.endGame();
              return;
            }

            this.nextPlayerWord();
          } else {
            this.renderPlayerWord();
          }
        } else {
          // Wrong key feedback
          const displayEl = document.getElementById("gamePlayerTextDisplay");
          if (displayEl) {
            displayEl.classList.add("char-error-flash");
            setTimeout(() => displayEl.classList.remove("char-error-flash"), 200);
          }
        }
      }
    }

    stepAiTyping() {
      if (!this.isPlaying || !this.aiWord) return;
      this.aiInputIndex++;

      if (this.aiInputIndex >= this.aiWord.length) {
        // AI completed word -> fires projectile
        if (this.canvasRenderer) this.canvasRenderer.spawnProjectile(false);

        // Damage Player Castle
        this.playerHp = Math.max(0, this.playerHp - 10);
        this.updateHpBars();

        if (this.playerHp <= 0) {
          this.endGame();
          return;
        }

        this.nextAiWord();
      } else {
        this.renderAiWord();
      }
    }

    renderPlayerWord() {
      const displayEl = document.getElementById("gamePlayerTextDisplay");
      const progressEl = document.getElementById("gamePlayerProgressBar");
      if (!displayEl) return;

      let html = "";
      for (let i = 0; i < this.currentWord.length; i++) {
        const ch = this.currentWord[i];
        if (i < this.playerInputIndex) {
          html += `<span class="char-correct">${ch}</span>`;
        } else if (i === this.playerInputIndex) {
          html += `<span class="char-current">${ch}</span>`;
        } else {
          html += `<span class="char-untyped">${ch}</span>`;
        }
      }
      displayEl.innerHTML = html;

      if (progressEl) {
        const pct = (this.playerInputIndex / this.currentWord.length) * 100;
        progressEl.style.width = `${pct}%`;
      }
    }

    renderAiWord() {
      const displayEl = document.getElementById("gameAiTextDisplay");
      const progressEl = document.getElementById("gameAiProgressBar");
      if (!displayEl) return;

      let html = "";
      for (let i = 0; i < this.aiWord.length; i++) {
        const ch = this.aiWord[i];
        if (i < this.aiInputIndex) {
          html += `<span class="char-correct">${ch}</span>`;
        } else if (i === this.aiInputIndex) {
          html += `<span class="char-current">${ch}</span>`;
        } else {
          html += `<span class="char-untyped">${ch}</span>`;
        }
      }
      displayEl.innerHTML = html;

      if (progressEl) {
        const pct = (this.aiInputIndex / this.aiWord.length) * 100;
        progressEl.style.width = `${pct}%`;
      }
    }

    updateHpBars() {
      const playerHpBar = document.getElementById("gamePlayerHpFill");
      const playerHpTxt = document.getElementById("gamePlayerHpText");
      const aiHpBar = document.getElementById("gameAiHpFill");
      const aiHpTxt = document.getElementById("gameAiHpText");

      if (playerHpBar) playerHpBar.style.width = `${this.playerHp}%`;
      if (playerHpTxt) playerHpTxt.textContent = `${this.playerHp}/100`;

      if (aiHpBar) aiHpBar.style.width = `${this.aiHp}%`;
      if (aiHpTxt) aiHpTxt.textContent = `${this.aiHp}/100`;
    }

    updateTimerDisplay() {
      const timerEl = document.getElementById("gameTimerVal");
      if (!timerEl) return;

      const m = Math.floor(Math.max(0, this.timerRemaining) / 60);
      const s = Math.max(0, this.timerRemaining) % 60;
      timerEl.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

      if (this.timerRemaining <= 30) {
        timerEl.classList.add("warning");
      } else {
        timerEl.classList.remove("warning");
      }
    }

    endGame() {
      this.stop();
      const elapsedSec = Math.max(1, Math.floor((Date.now() - this.startTime) / 1000));
      const elapsedMin = elapsedSec / 60;

      const wpm = Math.round((this.correctChars / 5) / elapsedMin) || 0;
      const acc = this.totalChars > 0 ? Math.round((this.correctChars / this.totalChars) * 100) : 100;
      const damageDealt = 100 - this.aiHp;

      const formatSec = (sec) => {
        const mm = Math.floor(sec / 60);
        const ss = sec % 60;
        return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
      };

      const isVictory = this.aiHp <= 0 || (this.timerRemaining <= 0 && this.playerHp >= this.aiHp);

      if (isVictory) {
        audioEngine.playVictory();
        GameManager.showVictoryOverlay({
          wpm,
          acc,
          words: this.wordsTyped,
          damage: damageDealt,
          duration: formatSec(elapsedSec),
          diff: this.difficulty.toUpperCase(),
          hp: this.playerHp
        });
      } else {
        audioEngine.playDefeat();
        GameManager.showDefeatOverlay({
          wpm,
          acc,
          words: this.wordsTyped,
          damage: damageDealt,
          duration: formatSec(elapsedSec),
          diff: this.difficulty.toUpperCase(),
          hp: this.aiHp
        });
      }
    }
  }

  /* ----------------------------------------------------------------------
   * 5. GAME MANAGER (VIEW REGISTRY & COORDINATOR)
   * -------------------------------------------------------------------- */
  const GameManager = {
    gameInstance: null,
    currentView: "arena", // arena | setup | play

    init() {
      this.gameInstance = new CastleWarGame();
      this.bindEvents();
    },

    bindEvents() {
      // Game Arena Play Button -> opens Setup
      const btnArenaPlay = document.getElementById("btnArenaPlayGame");
      if (btnArenaPlay) {
        btnArenaPlay.addEventListener("click", () => this.showView("setup"));
      }

      // Arena Difficulty Pills
      document.querySelectorAll(".arena-diff-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          document.querySelectorAll(".arena-diff-btn").forEach((b) => b.classList.remove("active"));
          e.target.classList.add("active");
          const diff = e.target.dataset.diff;
          if (this.gameInstance) this.gameInstance.setDifficulty(diff);
          this.syncSetupPills(diff);
        });
      });

      // Setup Difficulty Pills
      document.querySelectorAll(".setup-diff-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          document.querySelectorAll(".setup-diff-btn").forEach((b) => b.classList.remove("active"));
          e.target.classList.add("active");
          const diff = e.target.dataset.diff;
          if (this.gameInstance) this.gameInstance.setDifficulty(diff);
          this.syncArenaPills(diff);
        });
      });

      // Setup Match Length Pills
      document.querySelectorAll(".setup-len-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          document.querySelectorAll(".setup-len-btn").forEach((b) => b.classList.remove("active"));
          e.target.classList.add("active");
          const min = parseInt(e.target.dataset.min, 10) || 5;
          if (this.gameInstance) this.gameInstance.setMatchLength(min);
        });
      });

      // Start Battle Button
      const btnStartBattle = document.getElementById("btnStartBattle");
      if (btnStartBattle) {
        btnStartBattle.addEventListener("click", () => {
          this.showView("play");
          this.gameInstance.initUI();
          this.gameInstance.start();
        });
      }

      // Setup Back Button
      const btnSetupBack = document.getElementById("btnSetupBack");
      if (btnSetupBack) {
        btnSetupBack.addEventListener("click", () => this.showView("arena"));
      }

      // Victory / Defeat Buttons
      const btnVicPlayAgain = document.getElementById("btnVicPlayAgain");
      if (btnVicPlayAgain) {
        btnVicPlayAgain.addEventListener("click", () => {
          this.hideOverlays();
          this.showView("play");
          this.gameInstance.initUI();
          this.gameInstance.start();
        });
      }

      const btnDefPlayAgain = document.getElementById("btnDefPlayAgain");
      if (btnDefPlayAgain) {
        btnDefPlayAgain.addEventListener("click", () => {
          this.hideOverlays();
          this.showView("play");
          this.gameInstance.initUI();
          this.gameInstance.start();
        });
      }

      const btnVicChangeDiff = document.getElementById("btnVicChangeDiff");
      if (btnVicChangeDiff) {
        btnVicChangeDiff.addEventListener("click", () => {
          this.hideOverlays();
          this.showView("setup");
        });
      }

      const btnReturnArena = document.querySelectorAll(".btn-return-arena");
      btnReturnArena.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.hideOverlays();
          this.showView("arena");
        });
      });

      // Global Keydown Handler for Typing
      window.addEventListener("keydown", (e) => {
        if (this.currentView === "play" && this.gameInstance && this.gameInstance.isPlaying) {
          // Ignore modifier keys / function keys
          if (e.ctrlKey || e.altKey || e.metaKey || e.key === "Tab") return;
          if (e.key.length === 1 || e.key === "Backspace") {
            e.preventDefault();
            this.gameInstance.handlePlayerKey(e.key);
          }
        }
      });
    },

    syncArenaPills(diff) {
      document.querySelectorAll(".arena-diff-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.diff === diff);
      });
    },

    syncSetupPills(diff) {
      document.querySelectorAll(".setup-diff-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.diff === diff);
      });
    },

    showView(viewName) {
      this.currentView = viewName;
      if (this.gameInstance && viewName !== "play") {
        this.gameInstance.stop();
      }

      const arenaView = document.getElementById("gameArenaView");
      const setupView = document.getElementById("gameSetupView");
      const playView = document.getElementById("gamePlayView");

      if (arenaView) arenaView.classList.toggle("hidden", viewName !== "arena");
      if (setupView) setupView.classList.toggle("hidden", viewName !== "setup");
      if (playView) playView.classList.toggle("hidden", viewName !== "play");
    },

    showVictoryOverlay(stats) {
      const overlay = document.getElementById("gameVictoryOverlay");
      if (!overlay) return;

      document.getElementById("vicStatWpm").textContent = stats.wpm;
      document.getElementById("vicStatAcc").textContent = `${stats.acc}%`;
      document.getElementById("vicStatWords").textContent = stats.words;
      document.getElementById("vicStatDamage").textContent = `${stats.damage}%`;
      document.getElementById("vicStatDuration").textContent = stats.duration;
      document.getElementById("vicStatDiff").textContent = stats.diff;

      overlay.classList.remove("hidden");
    },

    showDefeatOverlay(stats) {
      const overlay = document.getElementById("gameDefeatOverlay");
      if (!overlay) return;

      document.getElementById("defStatWpm").textContent = stats.wpm;
      document.getElementById("defStatAcc").textContent = `${stats.acc}%`;
      document.getElementById("defStatWords").textContent = stats.words;
      document.getElementById("defStatDamage").textContent = `${stats.damage}%`;
      document.getElementById("defStatDuration").textContent = stats.duration;
      document.getElementById("defStatDiff").textContent = stats.diff;

      overlay.classList.remove("hidden");
    },

    hideOverlays() {
      const vic = document.getElementById("gameVictoryOverlay");
      const def = document.getElementById("gameDefeatOverlay");
      if (vic) vic.classList.add("hidden");
      if (def) def.classList.add("hidden");
    }
  };

  // Expose GameManager globally for app.js integration
  window.GameManager = GameManager;

  // Auto-initialize when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => GameManager.init());
  } else {
    GameManager.init();
  }
})();

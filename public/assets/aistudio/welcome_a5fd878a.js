/* =========================================================================
   ARISE TYPER — Welcome Screen behavior
   Pure vanilla JS. This file is completely independent from app.js —
   it never touches the typing engine, scoring, or index.html internals.
   Its only job is to look good and then send the user to index.html.
   ========================================================================= */

(() => {
  "use strict";

  /* ----------------------------------------------------------------------
   * DOM refs
   * -------------------------------------------------------------------- */
  const canvas       = document.getElementById("particleCanvas");
  const spotlight     = document.getElementById("spotlight");
  const scene          = document.getElementById("scene");
  const startBtn        = document.getElementById("startBtn");
  const settingsBtn      = document.getElementById("settingsBtn");
  const aboutBtn           = document.getElementById("aboutBtn");
  const settingsModal        = document.getElementById("settingsModal");
  const aboutModal              = document.getElementById("aboutModal");
  const closeSettingsModal        = document.getElementById("closeSettingsModal");
  const closeAboutModal              = document.getElementById("closeAboutModal");
  const landingSoundToggle              = document.getElementById("landingSound");
  const landingVolumeSlider                = document.getElementById("landingVolume");
  const landingMotionToggle                   = document.getElementById("landingMotion");
  const transitionVeil                          = document.getElementById("transitionVeil");

  /* ----------------------------------------------------------------------
   * Landing-page-only preferences, stored under their own key so they
   * never collide with anything app.js reads or writes in index.html.
   * -------------------------------------------------------------------- */
  const PREF_KEY = "arise_landing_prefs";
  const prefs = Object.assign(
    { sound: true, volume: 60, motion: true },
    JSON.parse(localStorage.getItem(PREF_KEY) || "{}")
  );

  function savePrefs() {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  }

  landingSoundToggle.checked = prefs.sound;
  landingVolumeSlider.value = prefs.volume;
  landingMotionToggle.checked = prefs.motion;

  if (!prefs.motion) document.body.classList.add("motion-off");

  /* ----------------------------------------------------------------------
   * SYNTHESIZED AUDIO — no external sound files needed. Browsers block
   * audio before any user gesture, so the AudioContext is created lazily
   * on the first pointer/keyboard interaction, and the "startup" sting
   * plays at that moment rather than on literal page load.
   * -------------------------------------------------------------------- */
  let audioCtx = null;
  let startupPlayed = false;

  function getAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  function volumeFactor() {
    return prefs.sound ? prefs.volume / 100 : 0;
  }

  // Plays a short tone with a frequency ramp and an attack/release
  // envelope so it doesn't click at the start/end.
  function tone({ freqFrom, freqTo, duration, type = "sine", peak = 0.15 }) {
    const ctx = getAudioCtx();
    if (!ctx || volumeFactor() === 0) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const g = peak * volumeFactor();

    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), now + duration);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(g, now + Math.min(0.04, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playStartupSound() {
    if (startupPlayed) return;
    startupPlayed = true;
    // Deep Sub Swell
    tone({ freqFrom: 70, freqTo: 220, duration: 1.4, type: "sine", peak: 0.18 });
    // Cyber Chord Layer
    setTimeout(() => tone({ freqFrom: 220, freqTo: 440, duration: 1.1, type: "triangle", peak: 0.10 }), 100);
    // High Shimmer Stabs
    setTimeout(() => tone({ freqFrom: 440, freqTo: 880, duration: 0.8, type: "sine", peak: 0.08 }), 220);
    setTimeout(() => tone({ freqFrom: 880, freqTo: 1760, duration: 0.6, type: "sine", peak: 0.05 }), 360);
  }

  function playHoverSound() {
    tone({ freqFrom: 1100, freqTo: 1600, duration: 0.08, type: "sine", peak: 0.06 });
  }

  function playClickSound() {
    tone({ freqFrom: 180, freqTo: 60, duration: 0.12, type: "triangle", peak: 0.16 });
    tone({ freqFrom: 1200, freqTo: 2400, duration: 0.05, type: "square", peak: 0.08 });
  }

  ["pointerdown", "keydown", "mousemove"].forEach((evt) =>
    window.addEventListener(evt, playStartupSound, { once: true, passive: true })
  );

  document.querySelectorAll(".btn-cta").forEach((btn) => {
    btn.addEventListener("mouseenter", playHoverSound);
  });

  /* ----------------------------------------------------------------------
   * MOUSE PARALLAX — background drift, spotlight follow, scene tilt.
   * Throttled to one update per animation frame.
   * -------------------------------------------------------------------- */
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let rafPending = false;

  function onPointerMove(e) {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(applyParallax);
    }
  }

  function applyParallax() {
    rafPending = false;
    if (!prefs.motion) return;

    const nx = mouseX / window.innerWidth - 0.5;   // -0.5 .. 0.5
    const ny = mouseY / window.innerHeight - 0.5;

    // Spotlight follows the cursor directly.
    spotlight.style.background =
      `radial-gradient(600px circle at ${mouseX}px ${mouseY}px, rgba(0, 243, 255, 0.12), transparent 65%)`;

    // Background grid drifts opposite the cursor for a parallax feel.
    document.documentElement.style.setProperty("--parx", `${nx * -22}px`);
    document.documentElement.style.setProperty("--pary", `${ny * -22}px`);

    // Whole scene floats smoothly with cursor movement without tilting or rotating
    scene.style.transform = `translate3d(${(nx * 14).toFixed(2)}px, ${(ny * 14).toFixed(2)}px, 0)`;
  }

  window.addEventListener("mousemove", onPointerMove, { passive: true });

  /* ----------------------------------------------------------------------
   * PARTICLE CANVAS — Glowing particles with sci-fi constellation filaments
   * -------------------------------------------------------------------- */
  const ctx2d = canvas.getContext("2d");
  let particles = [];
  let particleRaf = null;

  function resizeCanvas() {
    canvas.width = window.innerWidth * devicePixelRatio;
    canvas.height = window.innerHeight * devicePixelRatio;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx2d.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }

  let cyberGlyphs = [];
  let shockwaves = [];

  function makeParticles() {
    const count = window.innerWidth < 700 ? 40 : 85;
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      originX: Math.random() * window.innerWidth,
      originY: Math.random() * window.innerHeight,
      vx: 0,
      vy: 0,
      r: Math.random() * 2.2 + 0.8,
      speed: Math.random() * 0.45 + 0.12,
      drift: (Math.random() - 0.5) * 0.25,
      hue: Math.random() < 0.55 ? "cyan" : (Math.random() < 0.85 ? "gold" : "pink"),
      alpha: Math.random() * 0.6 + 0.25,
    }));

    const glyphChars = ["+", "×", "◇", "01", ">_", "::", "◆"];
    cyberGlyphs = Array.from({ length: 14 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      char: glyphChars[Math.floor(Math.random() * glyphChars.length)],
      speed: Math.random() * 0.2 + 0.05,
      alpha: Math.random() * 0.35 + 0.15,
      size: Math.floor(Math.random() * 6) + 12,
    }));
  }

  window.addEventListener("pointerdown", (e) => {
    shockwaves.push({
      x: e.clientX,
      y: e.clientY,
      radius: 0,
      maxRadius: 180,
      alpha: 0.8,
    });
  });

  function drawParticles() {
    ctx2d.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // Render Click Shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += 5;
      sw.alpha *= 0.94;

      ctx2d.beginPath();
      ctx2d.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx2d.strokeStyle = `rgba(0, 243, 255, ${sw.alpha})`;
      ctx2d.lineWidth = 1.5;
      ctx2d.stroke();

      if (sw.alpha < 0.02 || sw.radius > sw.maxRadius) {
        shockwaves.splice(i, 1);
      }
    }

    // Render Floating Cyber Glyphs
    ctx2d.font = "12px 'JetBrains Mono', monospace";
    for (const g of cyberGlyphs) {
      g.y -= g.speed;
      if (g.y < -20) { g.y = window.innerHeight + 20; g.x = Math.random() * window.innerWidth; }

      const dx = mouseX - g.x;
      const dy = mouseY - g.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const isNear = dist < 150;
      const currentAlpha = isNear ? Math.min(0.9, g.alpha + 0.5) : g.alpha;

      ctx2d.fillStyle = isNear ? "rgba(0, 243, 255, " + currentAlpha + ")" : "rgba(255, 183, 0, " + currentAlpha + ")";
      ctx2d.shadowBlur = isNear ? 12 : 4;
      ctx2d.shadowColor = isNear ? "rgba(0, 243, 255, 0.8)" : "rgba(255, 183, 0, 0.4)";
      ctx2d.fillText(g.char, g.x, g.y);
    }

    // Render Connecting Constellation Filaments between Particles & Mouse Cursor
    for (let i = 0; i < particles.length; i++) {
      // Connect to mouse cursor
      const mdx = mouseX - particles[i].x;
      const mdy = mouseY - particles[i].y;
      const mdist = Math.sqrt(mdx * mdx + mdy * mdy);

      if (mdist < 140) {
        const mAlpha = (1 - mdist / 140) * 0.4;
        ctx2d.beginPath();
        ctx2d.moveTo(particles[i].x, particles[i].y);
        ctx2d.lineTo(mouseX, mouseY);
        ctx2d.strokeStyle = `rgba(0, 243, 255, ${mAlpha})`;
        ctx2d.lineWidth = 0.8;
        ctx2d.stroke();

        // Magnetic repulsion force
        const force = (140 - mdist) / 140;
        particles[i].vx -= (mdx / mdist) * force * 0.8;
        particles[i].vy -= (mdy / mdist) * force * 0.8;
      }

      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 100) {
          const lineAlpha = (1 - dist / 100) * 0.2;
          ctx2d.beginPath();
          ctx2d.moveTo(particles[i].x, particles[i].y);
          ctx2d.lineTo(particles[j].x, particles[j].y);
          ctx2d.strokeStyle = `rgba(0, 243, 255, ${lineAlpha})`;
          ctx2d.lineWidth = 0.6;
          ctx2d.stroke();
        }
      }
    }

    // Render Particles
    for (const p of particles) {
      // Kinetic friction damping & drift
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;

      p.y -= p.speed;
      p.x += p.drift;

      if (p.y < -10) { p.y = window.innerHeight + 10; p.x = Math.random() * window.innerWidth; }
      if (p.x < -10) p.x = window.innerWidth + 10;
      if (p.x > window.innerWidth + 10) p.x = -10;

      ctx2d.beginPath();
      ctx2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      let colorStr = "rgba(0, 243, 255, ";
      if (p.hue === "gold") colorStr = "rgba(255, 183, 0, ";
      else if (p.hue === "pink") colorStr = "rgba(255, 42, 109, ";

      ctx2d.fillStyle = `${colorStr}${p.alpha})`;
      ctx2d.shadowBlur = 10;
      ctx2d.shadowColor = p.hue === "gold" ? "rgba(255, 183, 0, 0.8)" : "rgba(0, 243, 255, 0.8)";
      ctx2d.fill();
    }

    particleRaf = requestAnimationFrame(drawParticles);
  }

  function startParticles() {
    resizeCanvas();
    makeParticles();
    if (particleRaf) cancelAnimationFrame(particleRaf);
    if (prefs.motion) drawParticles();
  }

  window.addEventListener("resize", () => {
    resizeCanvas();
    makeParticles();
  });

  startParticles();

  /* ----------------------------------------------------------------------
   * MODALS
   * -------------------------------------------------------------------- */
  function openModal(modal) { modal.classList.remove("hidden"); }
  function closeModal(modal) { modal.classList.add("hidden"); }

  settingsBtn.addEventListener("click", () => openModal(settingsModal));
  aboutBtn.addEventListener("click", () => openModal(aboutModal));
  closeSettingsModal.addEventListener("click", () => closeModal(settingsModal));
  closeAboutModal.addEventListener("click", () => closeModal(aboutModal));

  [settingsModal, aboutModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal(settingsModal);
      closeModal(aboutModal);
    }
  });

  landingSoundToggle.addEventListener("change", () => {
    prefs.sound = landingSoundToggle.checked;
    savePrefs();
  });
  landingVolumeSlider.addEventListener("input", () => {
    prefs.volume = Number(landingVolumeSlider.value);
    savePrefs();
  });
  landingMotionToggle.addEventListener("change", () => {
    prefs.motion = landingMotionToggle.checked;
    savePrefs();
    if (prefs.motion) {
      startParticles();
    } else if (particleRaf) {
      cancelAnimationFrame(particleRaf);
      ctx2d.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  });

  /* ----------------------------------------------------------------------
   * START TYPING — plays the confirmation chime, runs the fade/zoom/flash
   * transition, then hands off to the existing, untouched index.html.
   * -------------------------------------------------------------------- */
  startBtn.addEventListener("click", () => {
    playClickSound();
    document.body.classList.add("leaving");
    transitionVeil.classList.add("active");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 650);
  });
})();
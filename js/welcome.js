import { playStartSound } from './sound.js';

export function initWelcome(app) {
  const canvas = document.getElementById('hero-constellation-canvas');
  const eyebrowEl = document.getElementById('hero-eyebrow');
  const aboutModal = document.getElementById('about-modal');

  document.querySelectorAll('[data-launch-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-launch-page');
      if (target) {
        playStartSound();
        app.navigate(target);
      }
    });
  });

  document.getElementById('hero-open-settings')?.addEventListener('click', () => {
    app.openSettings();
  });

  document.getElementById('hero-open-about')?.addEventListener('click', () => {
    aboutModal?.classList.remove('is-hidden');
  });

  document.getElementById('close-about-btn')?.addEventListener('click', () => {
    aboutModal?.classList.add('is-hidden');
  });

  aboutModal?.addEventListener('click', (e) => {
    if (e.target === aboutModal) aboutModal.classList.add('is-hidden');
  });

  let rafId = 0;
  let width = 0;
  let height = 0;
  let mouseX = -999;
  let mouseY = -999;
  let particles = [];
  let motionEnabled = true;

  function resize() {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const parent = canvas.parentElement;
    width = parent ? parent.clientWidth : window.innerWidth;
    height = parent ? parent.clientHeight : 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = width < 700 ? 32 : 65;
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0,
      vy: 0,
      r: Math.random() * 1.8 + 0.8,
      speed: Math.random() * 0.35 + 0.1,
      drift: (Math.random() - 0.5) * 0.2,
      color: Math.random() < 0.65 ? '6, 182, 212' : '245, 158, 11',
      alpha: Math.random() * 0.45 + 0.2,
    }));
  }

  function drawFrame() {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const mdx = mouseX - p.x;
      const mdy = mouseY - p.y;
      const mdist = Math.hypot(mdx, mdy);

      if (mdist < 130 && mdist > 0) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mouseX, mouseY);
        ctx.strokeStyle = `rgba(6, 182, 212, ${(1 - mdist / 130) * 0.35})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        const force = (130 - mdist) / 130;
        p.vx -= (mdx / mdist) * force * 0.45;
        p.vy -= (mdy / mdist) * force * 0.45;
      }

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist < 95) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(6, 182, 212, ${(1 - dist / 95) * 0.16})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }

      if (motionEnabled) {
        p.x += p.vx + p.drift;
        p.y += p.vy - p.speed;
        p.vx *= 0.92;
        p.vy *= 0.92;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
      ctx.fill();
    }

    if (motionEnabled && app.getActivePage() === 'home') {
      rafId = requestAnimationFrame(drawFrame);
    } else {
      rafId = 0;
    }
  }

  function restartAnimation() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    motionEnabled = Boolean(app.getSettings().bgMotion && !prefersReduced);
    resize();
    drawFrame();
  }

  window.addEventListener('resize', () => {
    if (app.getActivePage() === 'home') {
      resize();
      if (!motionEnabled) drawFrame();
    }
  });

  canvas?.parentElement?.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
  });

  function sync() {
    if (eyebrowEl) {
      eyebrowEl.textContent = `28 Letter Courses · Speed Trainer · 2D & 3D Typing Games · ${app.getCoins()} Coins`;
    }
    restartAnimation();
  }

  sync();
  return { sync };
}

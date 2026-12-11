import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { emitFunnyError, resetErrorStreak } from './funnyErrors.js';
import {
  playBounceSound,
  playDefeatSound,
  playErrorSound,
  playImpactSound,
  playJumpSound,
  playShootSound,
  playStartSound,
  playTypingSound,
} from './sound.js';
import { recordKeyAttempt } from './storage.js';

const SPEED_PRESET = {
  cadet: 14,
  ace: 19,
  overdrive: 25,
};

const WORDS_3D = {
  cadet: [
    'sky', 'jet', 'ace', 'orb', 'ray', 'fox', 'sun', 'key', 'map', 'dot',
    'fly', 'run', 'aim', 'zen', 'bolt', 'star', 'code', 'beam', 'fast', 'lock',
  ],
  ace: [
    'pulse', 'orbit', 'laser', 'spark', 'craft', 'radar', 'vector', 'shield',
    'pilot', 'surge', 'comet', 'matrix', 'signal', 'rocket', 'photon', 'beacon',
    'cipher', 'flight', 'turbo', 'zenith', 'prism', 'nexus',
  ],
  overdrive: [
    'asteroid', 'velocity', 'hyperdrive', 'starlight', 'trajectory', 'cybernetic',
    'propulsion', 'navigation', 'shockwave', 'interceptor', 'telemetry', 'precision',
    'overdrive', 'calibration', 'supernova', 'accelerator',
  ],
};

const _vec3 = new THREE.Vector3();
const _proj = new THREE.Vector3();

function detectSoftwareGl() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRunwayTexture(maxAnisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d1320';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(28, 0, 8, 512);
  ctx.fillRect(476, 0, 8, 512);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(172, y + 12, 4, 34);
    ctx.fillRect(336, y + 12, 4, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  return tex;
}

function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildPlayerStriker() {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.28 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    metalness: 0.55,
    roughness: 0.3,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const thrusterMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.5);
  hullShape.lineTo(0.7, -0.8);
  hullShape.lineTo(0.45, -1.2);
  hullShape.lineTo(-0.45, -1.2);
  hullShape.lineTo(-0.7, -0.8);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.65;
  hull.castShadow = true;
  group.add(hull);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 1.15), canopyMat);
  canopy.position.set(0, 0.88, 0.1);
  canopy.castShadow = true;
  group.add(canopy);

  const wingGeo = new THREE.BoxGeometry(1.15, 0.1, 0.85);
  const leftWing = new THREE.Mesh(wingGeo, trimMat);
  leftWing.position.set(-1.0, 0.5, 0.35);
  leftWing.rotation.z = 0.12;
  leftWing.rotation.y = 0.25;
  leftWing.castShadow = true;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, trimMat);
  rightWing.position.set(1.0, 0.5, 0.35);
  rightWing.rotation.z = -0.12;
  rightWing.rotation.y = -0.25;
  rightWing.castShadow = true;
  group.add(rightWing);

  const thrusterGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.55, 12);
  thrusterGeo.rotateX(Math.PI / 2);
  const leftThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  leftThruster.position.set(-0.35, 0.5, 1.18);
  group.add(leftThruster);

  const rightThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  rightThruster.position.set(0.35, 0.5, 1.18);
  group.add(rightThruster);

  const cannonGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.1, 10);
  cannonGeo.rotateX(Math.PI / 2);
  const cannon = new THREE.Mesh(cannonGeo, hullMat);
  cannon.position.set(0, 0.92, -0.75);
  cannon.castShadow = true;
  group.add(cannon);

  return group;
}

function buildDroneMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.6,
    metalness: 0.4,
    roughness: 0.35,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.0,
    roughness: 0.15,
  });

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), bodyMat);
  core.position.y = 1.1;
  core.castShadow = true;
  g.add(core);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 10, 24), ringMat);
  ring.position.y = 1.1;
  ring.rotation.x = Math.PI / 3;
  g.add(ring);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), eyeMat);
  eye.position.set(0, 1.1, 0.62);
  g.add(eye);

  const fins = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.35), bodyMat);
  fins.position.y = 1.1;
  g.add(fins);

  return g;
}

function buildPillarMesh() {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.7 });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 1.8), stoneMat);
  base.position.y = 0.175;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 2.2, 6), stoneMat);
  column.position.y = 1.45;
  column.castShadow = true;
  g.add(column);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.25, 6), capMat);
  beacon.position.y = 2.68;
  g.add(beacon);

  return g;
}

function buildOrbMesh() {
  const g = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.2,
  });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, metalness: 0.85, roughness: 0.2 });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
  crystal.position.y = 1.0;
  g.add(crystal);

  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 24), ringMat);
  orbitRing.position.y = 1.0;
  orbitRing.rotation.x = Math.PI / 2.5;
  g.add(orbitRing);

  return g;
}

export function createVector3D(app, container, onBackToHub) {
  let difficulty = 'ace';
  let controlsOpen = false;
  let disposed = false;

  const gameState = {
    status: 'start',
    difficulty: 'ace',
    score: 0,
    wave: 1,
    shields: 3,
    combo: 1,
    invulnTimer: 0,
    playerX: 0,
    playerVx: 0,
    playerY: 0,
    playerVy: 0,
    onGround: true,
    spawnTimer: 0,
    lockedId: null,
    nextId: 1,
    destroyed: 0,
    startTime: 0,
    correctKeys: 0,
    lastKeyAt: null,
    keys: { left: false, right: false, jump: false },
  };

  const scores = app.getGameScores();

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1rem;">
      <button type="button" id="v3-back-hub" class="back-link">← Back to Typing Games</button>
      <input type="text" id="v3-mobile-input" class="sr-only" aria-label="Mobile 3D typing input" autocomplete="off" autocapitalize="none" spellcheck="false" />

      <div class="arena-3d-shell">
        <div id="v3-mount" class="arena-3d-mount"></div>
        <div id="v3-labels" class="arena-3d-labels"></div>

        <div id="v3-webgl-err" class="canvas-overlay is-hidden">
          <div>
            <h2 style="font-size:1.5rem;font-weight:700;color:#fff;">WebGL Unavailable</h2>
            <p class="modal-body-text">Your browser does not currently support WebGL 3D rendering.</p>
          </div>
        </div>

        <div class="hud-3d-top">
          <div class="hud-3d-pill">
            <span class="font-display" style="font-weight:700;color:#fff;">Vector Type 3D</span>
            <span style="color:var(--tpl-text-muted);">Score <strong id="v3-score" class="text-accent">0</strong></span>
            <span style="color:var(--tpl-text-muted);">Wave <strong id="v3-wave" class="text-white">1</strong></span>
            <span style="color:var(--tpl-text-muted);">WPM <strong id="v3-wpm" class="text-emerald">0</strong></span>
            <span style="color:var(--tpl-text-muted);">Combo <strong id="v3-combo" class="text-amber">1×</strong></span>
            <span style="color:var(--tpl-text-muted);">Shields <strong id="v3-shields" class="text-rose">3</strong></span>
          </div>
          <div id="v3-top-actions" class="is-hidden" style="pointer-events:auto;display:flex;gap:0.5rem;">
            <button type="button" id="v3-type-btn" class="btn-secondary btn-sm">Type</button>
            <button type="button" id="v3-pause-btn" class="btn-secondary btn-sm">Pause</button>
          </div>
        </div>

        <div id="v3-start-overlay" class="canvas-overlay">
          <div class="surface-card" style="width:100%;max-width:32rem;text-align:center;">
            <p class="font-mono-tabular text-accent" style="font-size:0.75rem;">
              High Score: ${scores.vector3dBestScore} · Best Wave: ${scores.vector3dBestWave}
            </p>
            <h1 style="margin-top:0.5rem;font-size:1.875rem;font-weight:800;color:#fff;">Vector Type 3D</h1>
            <p class="modal-body-text">
              Type the words floating above approaching 3D drones, pillars, and emerald energy cores.
              Each letter auto-steers your striker and fires plasma bolts to shatter targets in 3D space.
            </p>
            <div style="margin-top:1.25rem;display:flex;justify-content:center;gap:0.5rem;">
              ${['cadet', 'ace', 'overdrive']
                .map(
                  (d) => `
                <button type="button" class="sub-pill ${difficulty === d ? 'is-active' : ''}" data-v3-diff="${d}" style="text-transform:capitalize;">${d}</button>
              `,
                )
                .join('')}
            </div>
            <p class="font-mono-tabular" style="margin-top:1rem;font-size:0.75rem;color:var(--tpl-text-muted);">
              Type A–Z: Lock &amp; Shoot · Space/↑: Jump · ←/→: Manual Dodge · Tab: Switch Target
            </p>
            <button type="button" id="v3-launch-btn" class="btn-primary" style="margin-top:1.5rem;">
              ▶ Launch 3D Typing Mission
            </button>
          </div>
        </div>

        <div id="v3-pause-overlay" class="canvas-overlay is-hidden">
          <h2 style="font-size:1.875rem;font-weight:700;color:#fff;">Mission Paused</h2>
          <div style="display:flex;gap:0.75rem;">
            <button type="button" id="v3-resume-btn" class="btn-primary">Resume</button>
            <button type="button" id="v3-pause-restart-btn" class="btn-secondary btn-sm">Restart</button>
          </div>
        </div>

        <div id="v3-gameover-overlay" class="canvas-overlay is-hidden">
          <h2 class="text-rose" style="font-size:1.875rem;font-weight:800;">Hull Breached</h2>
          <p id="v3-gameover-stats" class="font-mono-tabular" style="font-size:0.875rem;color:#cbd5e1;"></p>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:0.75rem;">
            <button type="button" id="v3-again-btn" class="btn-primary">↻ Play Again</button>
            <button type="button" id="v3-diff-btn" class="btn-secondary btn-sm">Change Difficulty</button>
          </div>
        </div>

        <div id="v3-dock" class="dock-3d is-hidden">
          <button type="button" id="v3-dock-toggle" class="dock-toggle-btn">▲ Dodge &amp; Mobile Controls</button>
          <div id="v3-dock-bar" class="dock-controls-bar is-hidden">
            <button type="button" id="v3-left-btn" class="btn-secondary btn-sm" aria-label="Dodge left">◀</button>
            <button type="button" id="v3-right-btn" class="btn-secondary btn-sm" aria-label="Dodge right">▶</button>
            <button type="button" id="v3-jump-btn" class="btn-secondary btn-sm">▲ Jump</button>
            <button type="button" id="v3-dock-type-btn" class="btn-primary btn-sm">Type</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const mountEl = document.getElementById('v3-mount');
  const overlayEl = document.getElementById('v3-labels');
  const mobileInputEl = document.getElementById('v3-mobile-input');
  const startOverlay = document.getElementById('v3-start-overlay');
  const pauseOverlay = document.getElementById('v3-pause-overlay');
  const gameoverOverlay = document.getElementById('v3-gameover-overlay');
  const topActions = document.getElementById('v3-top-actions');
  const dockEl = document.getElementById('v3-dock');
  const dockBar = document.getElementById('v3-dock-bar');
  const dockToggle = document.getElementById('v3-dock-toggle');
  const pauseBtn = document.getElementById('v3-pause-btn');

  function updateHudDom() {
    const mins = Math.max((Date.now() - (gameState.startTime || Date.now())) / 60000, 1 / 600);
    const wpm = gameState.correctKeys > 0 ? Math.round(gameState.correctKeys / 5 / mins) : 0;
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(v);
    };
    set('v3-score', gameState.score);
    set('v3-wave', gameState.wave);
    set('v3-wpm', wpm);
    set('v3-combo', `${gameState.combo}×`);
    set('v3-shields', gameState.shields);
    return wpm;
  }

  function syncUiState() {
    startOverlay?.classList.toggle('is-hidden', gameState.status !== 'start');
    pauseOverlay?.classList.toggle('is-hidden', gameState.status !== 'paused');
    gameoverOverlay?.classList.toggle('is-hidden', gameState.status !== 'gameover');
    const inGame = gameState.status === 'playing' || gameState.status === 'paused';
    topActions?.classList.toggle('is-hidden', !inGame);
    dockEl?.classList.toggle('is-hidden', !inGame);
    if (pauseBtn) pauseBtn.textContent = gameState.status === 'playing' ? 'Pause' : 'Resume';
  }

  const isSoftwareGl = detectSoftwareGl();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
  } catch {
    document.getElementById('v3-webgl-err')?.classList.remove('is-hidden');
    return { destroy: () => {} };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const width = mountEl.clientWidth || 960;
  const height = mountEl.clientHeight || 560;
  renderer.setSize(width, height);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  mountEl.innerHTML = '';
  mountEl.appendChild(renderer.domElement);

  const onContextLost = (e) => e.preventDefault();
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b14);
  scene.fog = new THREE.FogExp2(0x070b14, 0.014);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 220);
  camera.position.set(0, 4.8, 9.5);
  camera.lookAt(0, 1.4, -12);

  scene.add(new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.85));

  const keyLight = new THREE.DirectionalLight(0xfff1db, 2.0);
  keyLight.position.set(14, 24, 16);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -18;
  keyLight.shadow.camera.right = 18;
  keyLight.shadow.camera.top = 18;
  keyLight.shadow.camera.bottom = -18;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x06b6d4, 1.1);
  rimLight.position.set(-12, 8, -22);
  scene.add(rimLight);

  const runwayTex = createRunwayTexture(renderer.capabilities.getMaxAnisotropy());
  const runwayGeo = new THREE.PlaneGeometry(14, 240);
  runwayGeo.rotateX(-Math.PI / 2);
  const runway = new THREE.Mesh(
    runwayGeo,
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.72, metalness: 0.15 }),
  );
  runway.position.z = -90;
  runway.receiveShadow = true;
  scene.add(runway);

  const outerFloorGeo = new THREE.PlaneGeometry(260, 260);
  outerFloorGeo.rotateX(-Math.PI / 2);
  const outerFloor = new THREE.Mesh(
    outerFloorGeo,
    new THREE.MeshStandardMaterial({ color: 0x060a12, roughness: 0.92, metalness: 0.05 }),
  );
  outerFloor.position.set(0, -0.03, -90);
  scene.add(outerFloor);

  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.15 });
  const rockCount = 48;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -((i / 2) * 8) + 8;
    dummy.position.set(side * (9.5 + (i % 5) * 1.4), 0.6, z);
    dummy.scale.set(1 + (i % 3) * 0.4, 0.8 + (i % 4) * 0.5, 1 + (i % 2) * 0.3);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.computeBoundingSphere();
  scene.add(rocks);

  const playerGroup = buildPlayerStriker();
  scene.add(playerGroup);

  const shadowTex = createContactShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  scene.add(shadowPlane);

  const obstacles = [];
  const bolts = [];
  const bursts = [];

  const boltGeo = new THREE.SphereGeometry(0.22, 8, 8);
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.5,
    roughness: 0.1,
  });
  const burstGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const burstMatDrone = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48 });
  const burstMatOrb = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669 });

  function createWordLabel(kind) {
    const box = document.createElement('div');
    box.className = 'label-3d-tag';
    box.style.borderColor =
      kind === 'orb'
        ? 'rgba(16, 185, 129, 0.65)'
        : kind === 'pillar'
          ? 'rgba(249, 115, 22, 0.65)'
          : 'rgba(244, 63, 94, 0.65)';

    const typedSpan = document.createElement('span');
    typedSpan.className = 'text-emerald';
    const nextSpan = document.createElement('span');
    nextSpan.className = 'text-white';
    const restSpan = document.createElement('span');
    restSpan.style.color = '#cbd5e1';

    box.appendChild(typedSpan);
    box.appendChild(nextSpan);
    box.appendChild(restSpan);
    overlayEl.appendChild(box);
    return { box, typedSpan, nextSpan, restSpan };
  }

  function syncLabelContent(ob, isLocked) {
    ob.typedSpan.textContent = ob.word.slice(0, ob.typedIndex);
    const rem = ob.word.slice(ob.typedIndex);
    ob.nextSpan.textContent = rem ? rem[0] : '';
    ob.restSpan.textContent = rem.length > 1 ? rem.slice(1) : '';
    ob.nextSpan.style.color = isLocked ? '#67e8f9' : '#ffffff';
    ob.nextSpan.style.textDecoration = isLocked ? 'underline' : 'none';

    if (isLocked) {
      ob.labelEl.style.borderColor = '#22d3ee';
      ob.labelEl.style.backgroundColor = 'rgba(8, 51, 68, 0.96)';
    } else {
      ob.labelEl.style.borderColor =
        ob.kind === 'orb'
          ? 'rgba(16, 185, 129, 0.65)'
          : ob.kind === 'pillar'
            ? 'rgba(249, 115, 22, 0.65)'
            : 'rgba(244, 63, 94, 0.65)';
      ob.labelEl.style.backgroundColor = 'rgba(9, 13, 20, 0.92)';
    }
  }

  function spawnBurst(x, y, z, isOrb) {
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(burstGeo, isOrb ? burstMatOrb : burstMatDrone);
      m.position.set(x, y, z);
      scene.add(m);
      bursts.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 10,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 10,
        life: 0.65,
      });
    }
  }

  function fireTracerAt(targetX, targetZ) {
    const m = new THREE.Mesh(boltGeo, boltMat);
    const startX = gameState.playerX;
    const startY = gameState.playerY + 0.9;
    const startZ = -1.2;
    m.position.set(startX, startY, startZ);
    scene.add(m);

    const dx = targetX - startX;
    const dz = targetZ - startZ;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = 85;
    bolts.push({ mesh: m, x: startX, y: startY, z: startZ, vx: (dx / dist) * speed, vz: (dz / dist) * speed, life: 0.6 });
  }

  const lanes = [-4.0, -1.4, 1.4, 4.0];

  function spawnTarget(initialZ = -78) {
    const usedFirst = new Set(obstacles.map((o) => o.word[0]));
    const pool = WORDS_3D[gameState.difficulty];
    const distinct = pool.filter((w) => !usedFirst.has(w[0]));
    const pickPool = distinct.length > 0 ? distinct : pool;
    const word = pickPool[Math.floor(Math.random() * pickPool.length)];

    const laneX = lanes[Math.floor(Math.random() * lanes.length)];
    const roll = Math.random();
    let kind = 'drone';
    let mesh;
    let radius = 1.0;

    if (roll < 0.22) {
      kind = 'orb';
      mesh = buildOrbMesh();
      radius = 0.9;
    } else if (roll < 0.66) {
      kind = 'drone';
      mesh = buildDroneMesh();
      radius = 1.0;
    } else {
      kind = 'pillar';
      mesh = buildPillarMesh();
      radius = 1.1;
    }

    mesh.position.set(laneX, 0, initialZ);
    scene.add(mesh);

    const { box, typedSpan, nextSpan, restSpan } = createWordLabel(kind);
    const ob = {
      id: gameState.nextId++,
      mesh,
      kind,
      x: laneX,
      z: initialZ,
      radius,
      word,
      typedIndex: 0,
      labelEl: box,
      typedSpan,
      nextSpan,
      restSpan,
    };
    syncLabelContent(ob, false);
    obstacles.push(ob);
  }

  function handleTypedChar(ch) {
    if (gameState.status !== 'playing') return;
    const now = performance.now();
    const deltaMs = gameState.lastKeyAt !== null ? now - gameState.lastKeyAt : 260;
    gameState.lastKeyAt = now;

    let target =
      gameState.lockedId !== null ? obstacles.find((o) => o.id === gameState.lockedId) || null : null;

    if (!target) {
      const candidates = obstacles
        .filter((o) => o.word[0] === ch && o.z < 2)
        .sort((a, b) => b.z - a.z);
      if (candidates.length === 0) {
        gameState.combo = 1;
        playErrorSound();
        emitFunnyError(undefined, ch);
        return;
      }
      target = candidates[0];
      gameState.lockedId = target.id;
    }

    const expected = target.word[target.typedIndex];
    const isCorrect = ch === expected;
    recordKeyAttempt(expected, isCorrect, deltaMs);

    if (!isCorrect) {
      gameState.combo = 1;
      playErrorSound();
      emitFunnyError(expected, ch);
      return;
    }

    resetErrorStreak();
    gameState.correctKeys++;
    target.typedIndex++;
    fireTracerAt(target.x, target.z);
    syncLabelContent(target, true);

    if (target.typedIndex >= target.word.length) {
      playShootSound(true);
      spawnBurst(target.x, 1.2, target.z, target.kind === 'orb');
      scene.remove(target.mesh);
      target.labelEl.remove();
      const idx = obstacles.findIndex((o) => o.id === target.id);
      if (idx >= 0) obstacles.splice(idx, 1);
      gameState.lockedId = null;
      gameState.destroyed++;
      gameState.score += (target.kind === 'orb' ? 160 : 110) * gameState.combo;
      gameState.combo = Math.min(8, gameState.combo + 1);
      gameState.wave = 1 + Math.floor(gameState.destroyed / 7);
      if (target.kind === 'orb' && gameState.shields < 3) {
        gameState.shields++;
        playBounceSound(820);
      }
    } else {
      playTypingSound();
    }
  }

  function resetWorld() {
    obstacles.forEach((o) => {
      scene.remove(o.mesh);
      o.labelEl.remove();
    });
    obstacles.length = 0;
    bolts.forEach((b) => scene.remove(b.mesh));
    bolts.length = 0;
    bursts.forEach((p) => scene.remove(p.mesh));
    bursts.length = 0;
    playerGroup.position.set(0, 0, 0);
    playerGroup.rotation.set(0, 0, 0);
    playerGroup.scale.set(1, 1, 1);
    shadowPlane.position.set(0, 0.02, 0);
  }

  function startGame() {
    gameState.status = 'playing';
    gameState.difficulty = difficulty;
    gameState.score = 0;
    gameState.wave = 1;
    gameState.shields = 3;
    gameState.combo = 1;
    gameState.invulnTimer = 0;
    gameState.playerX = 0;
    gameState.playerVx = 0;
    gameState.playerY = 0;
    gameState.playerVy = 0;
    gameState.onGround = true;
    gameState.spawnTimer = 0.9;
    gameState.lockedId = null;
    gameState.destroyed = 0;
    gameState.startTime = Date.now();
    gameState.correctKeys = 0;
    gameState.lastKeyAt = null;

    resetWorld();
    spawnTarget(-46);
    spawnTarget(-68);
    updateHudDom();
    syncUiState();
    playStartSound();
  }

  function togglePause() {
    if (gameState.status !== 'playing' && gameState.status !== 'paused') return;
    gameState.status = gameState.status === 'playing' ? 'paused' : 'playing';
    syncUiState();
  }

  if (!isSoftwareGl) renderer.compile(scene, camera);

  const clock = new THREE.Clock();
  let frameId = 0;
  let hudTimer = 0;

  function afterDraw(cb) {
    const gl = renderer.getContext();
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const syncState =
        sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (syncState === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync && gl.deleteSync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const dt = Math.min(clock.getDelta(), 0.05);

    if (gameState.status === 'playing') {
      const baseSpeed = SPEED_PRESET[gameState.difficulty] + (gameState.wave - 1) * 1.8;
      runwayTex.offset.y -= (baseSpeed * dt) / 14;

      const lockedTarget =
        gameState.lockedId !== null ? obstacles.find((o) => o.id === gameState.lockedId) || null : null;

      if (lockedTarget && !gameState.keys.left && !gameState.keys.right) {
        const prevX = gameState.playerX;
        gameState.playerX = THREE.MathUtils.damp(gameState.playerX, lockedTarget.x, 9, dt);
        gameState.playerVx = (gameState.playerX - prevX) / Math.max(dt, 0.001);
      } else {
        const targetVx = (gameState.keys.right ? 1 : 0) - (gameState.keys.left ? 1 : 0);
        gameState.playerVx = THREE.MathUtils.damp(gameState.playerVx, targetVx * 15, 11, dt);
        gameState.playerX = THREE.MathUtils.clamp(gameState.playerX + gameState.playerVx * dt, -5.2, 5.2);
      }

      if (gameState.keys.jump && gameState.onGround) {
        gameState.playerVy = 12.8;
        gameState.onGround = false;
        playerGroup.scale.set(0.9, 1.15, 1);
        playJumpSound();
      }
      if (!gameState.onGround) {
        gameState.playerVy -= 34 * dt;
        gameState.playerY += gameState.playerVy * dt;
        if (gameState.playerY <= 0) {
          gameState.playerY = 0;
          gameState.playerVy = 0;
          gameState.onGround = true;
          playerGroup.scale.set(1.12, 0.88, 1);
        }
      }

      playerGroup.scale.x = THREE.MathUtils.damp(playerGroup.scale.x, 1, 12, dt);
      playerGroup.scale.y = THREE.MathUtils.damp(playerGroup.scale.y, 1, 12, dt);
      playerGroup.position.set(gameState.playerX, gameState.playerY, 0);
      playerGroup.rotation.z = THREE.MathUtils.damp(playerGroup.rotation.z, -gameState.playerVx * 0.032, 10, dt);
      playerGroup.visible =
        gameState.invulnTimer > 0 ? Math.floor(gameState.invulnTimer * 16) % 2 === 0 : true;
      shadowPlane.position.set(gameState.playerX, 0.02, 0);
      shadowPlane.material.opacity = Math.max(0.15, 0.55 - gameState.playerY * 0.12);

      _vec3.set(gameState.playerX * 0.45, 4.8 + gameState.playerY * 0.3, 9.5);
      camera.position.lerp(_vec3, 1 - Math.exp(-7 * dt));
      camera.lookAt(gameState.playerX * 0.25, 1.3 + gameState.playerY * 0.2, -14);

      if (gameState.invulnTimer > 0) gameState.invulnTimer = Math.max(0, gameState.invulnTimer - dt);

      gameState.spawnTimer -= dt;
      if (gameState.spawnTimer <= 0 && obstacles.length < 7) {
        gameState.spawnTimer = Math.max(0.95, 2.0 - gameState.wave * 0.12);
        spawnTarget(-85);
      }

      for (let bi = bolts.length - 1; bi >= 0; bi--) {
        const b = bolts[bi];
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.life -= dt;
        b.mesh.position.set(b.x, b.y, b.z);
        if (b.life <= 0 || b.z < -95) {
          scene.remove(b.mesh);
          bolts.splice(bi, 1);
        }
      }

      const cw = mountEl.clientWidth || 960;
      const ch = mountEl.clientHeight || 560;

      for (let oi = obstacles.length - 1; oi >= 0; oi--) {
        const ob = obstacles[oi];
        ob.z += baseSpeed * dt;
        ob.mesh.position.z = ob.z;
        if (ob.kind === 'drone') ob.mesh.rotation.y += dt * 1.8;
        else if (ob.kind === 'orb') ob.mesh.rotation.y += dt * 2.6;

        const dx = Math.abs(gameState.playerX - ob.x);
        const dz = Math.abs(ob.z);
        const hitHeight = ob.kind === 'pillar' ? 2.4 : 1.7;

        if (dx < ob.radius + 0.65 && dz < ob.radius + 0.8 && gameState.playerY < hitHeight) {
          if (ob.kind === 'orb') {
            spawnBurst(ob.x, 1.0, ob.z, true);
            scene.remove(ob.mesh);
            ob.labelEl.remove();
            obstacles.splice(oi, 1);
            if (gameState.lockedId === ob.id) gameState.lockedId = null;
            gameState.score += 150 * gameState.combo;
            gameState.combo = Math.min(8, gameState.combo + 1);
            playBounceSound(760);
            continue;
          } else if (gameState.invulnTimer <= 0) {
            spawnBurst(ob.x, 1.2, ob.z, false);
            scene.remove(ob.mesh);
            ob.labelEl.remove();
            obstacles.splice(oi, 1);
            if (gameState.lockedId === ob.id) gameState.lockedId = null;
            gameState.shields--;
            gameState.combo = 1;
            gameState.invulnTimer = 1.4;
            playImpactSound();

            if (gameState.shields <= 0) {
              gameState.status = 'gameover';
              app.saveVector3dScore(gameState.score, gameState.wave);
              if (gameState.score >= 300) app.addCoins(Math.min(6, Math.floor(gameState.score / 300)));
              playDefeatSound();
              const finalWpm = updateHudDom();
              const goStats = document.getElementById('v3-gameover-stats');
              if (goStats) {
                goStats.innerHTML = `Final Score: <strong class="text-accent">${gameState.score}</strong> · Wave ${gameState.wave} · ${finalWpm} WPM`;
              }
              syncUiState();
            }
            continue;
          }
        }

        if (ob.z > 6) {
          scene.remove(ob.mesh);
          ob.labelEl.remove();
          obstacles.splice(oi, 1);
          if (gameState.lockedId === ob.id) gameState.lockedId = null;
          continue;
        }

        _proj.set(ob.x, ob.kind === 'pillar' ? 3.2 : 2.35, ob.z);
        _proj.project(camera);
        if (_proj.z < 1 && ob.z < 2 && ob.z > -82) {
          const sx = ((_proj.x + 1) * 0.5) * cw;
          const sy = ((-_proj.y + 1) * 0.5) * ch;
          ob.labelEl.style.display = 'block';
          ob.labelEl.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
          syncLabelContent(ob, gameState.lockedId === ob.id);
        } else {
          ob.labelEl.style.display = 'none';
        }
      }

      for (let pi = bursts.length - 1; pi >= 0; pi--) {
        const p = bursts[pi];
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.life -= dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          bursts.splice(pi, 1);
        }
      }

      hudTimer += dt;
      if (hudTimer >= 0.15) {
        hudTimer = 0;
        updateHudDom();
      }
    } else if (gameState.status === 'start') {
      playerGroup.position.y = Math.sin(clock.elapsedTime * 2) * 0.12;
      playerGroup.rotation.z = Math.sin(clock.elapsedTime * 1.2) * 0.05;
    }

    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  function handleResize() {
    if (disposed || !mountEl) return;
    const w = mountEl.clientWidth || 960;
    const h = mountEl.clientHeight || 560;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function onKeyDown(e) {
    if (disposed || app.getActivePage() !== 'games') return;
    if (app.isAnyModalOpen()) return;
    if (
      e.target instanceof HTMLElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) &&
      e.target !== mobileInputEl
    ) {
      return;
    }
    if (e.target === mobileInputEl && e.key.length === 1) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === 'ArrowLeft') gameState.keys.left = true;
    else if (e.key === 'ArrowRight') gameState.keys.right = true;
    else if (e.key === ' ' || e.key === 'ArrowUp') {
      if (gameState.status === 'playing') {
        e.preventDefault();
        gameState.keys.jump = true;
      }
    } else if (e.key === 'Tab') {
      if (gameState.status === 'playing') {
        e.preventDefault();
        gameState.lockedId = null;
      }
    } else if (e.key === 'Escape') {
      if (gameState.status === 'playing' || gameState.status === 'paused') {
        e.preventDefault();
        togglePause();
      }
    } else if (/^[a-zA-Z]$/.test(e.key) && gameState.status === 'playing') {
      e.preventDefault();
      handleTypedChar(e.key.toLowerCase());
    }
  }

  function onKeyUp(e) {
    if (e.key === 'ArrowLeft') gameState.keys.left = false;
    if (e.key === 'ArrowRight') gameState.keys.right = false;
    if (e.key === ' ' || e.key === 'ArrowUp') gameState.keys.jump = false;
  }

  window.addEventListener('resize', handleResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  document.getElementById('v3-back-hub')?.addEventListener('click', onBackToHub);
  document.getElementById('v3-launch-btn')?.addEventListener('click', startGame);
  document.getElementById('v3-pause-btn')?.addEventListener('click', togglePause);
  document.getElementById('v3-resume-btn')?.addEventListener('click', togglePause);
  document.getElementById('v3-pause-restart-btn')?.addEventListener('click', startGame);
  document.getElementById('v3-again-btn')?.addEventListener('click', startGame);
  document.getElementById('v3-diff-btn')?.addEventListener('click', () => {
    gameState.status = 'start';
    syncUiState();
  });
  document.getElementById('v3-type-btn')?.addEventListener('click', () => mobileInputEl?.focus());
  document.getElementById('v3-dock-type-btn')?.addEventListener('click', () => mobileInputEl?.focus());

  container.querySelectorAll('[data-v3-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.getAttribute('data-v3-diff');
      container.querySelectorAll('[data-v3-diff]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-v3-diff') === difficulty);
      });
    });
  });

  dockToggle?.addEventListener('click', () => {
    controlsOpen = !controlsOpen;
    dockBar?.classList.toggle('is-hidden', !controlsOpen);
    dockToggle.textContent = controlsOpen ? '▼ Hide Dodge Controls' : '▲ Dodge & Mobile Controls';
  });

  const bindHold = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', () => { gameState.keys[key] = true; });
    el.addEventListener('touchend', () => { gameState.keys[key] = false; });
    el.addEventListener('mousedown', () => { gameState.keys[key] = true; });
    el.addEventListener('mouseup', () => { gameState.keys[key] = false; });
  };
  bindHold('v3-left-btn', 'left');
  bindHold('v3-right-btn', 'right');
  bindHold('v3-jump-btn', 'jump');

  mobileInputEl?.addEventListener('input', (e) => {
    for (const ch of e.target.value) {
      if (/^[a-zA-Z]$/.test(ch)) handleTypedChar(ch.toLowerCase());
    }
    e.target.value = '';
  });

  if (isSoftwareGl) afterDraw(tick);
  else frameId = requestAnimationFrame(tick);

  function destroy() {
    disposed = true;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    obstacles.forEach((o) => o.labelEl.remove());
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    runwayTex.dispose();
    shadowTex.dispose();
    envTarget.dispose();
    renderer.dispose();
  }

  return { destroy };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { GameScores } from '../types';
import { recordKeyAttempt } from '../utils/storage';
import { emitFunnyError, resetErrorStreak } from '../utils/funnyErrors';
import {
  playBounceSound,
  playDefeatSound,
  playErrorSound,
  playImpactSound,
  playJumpSound,
  playShootSound,
  playStartSound,
  playTypingSound,
} from '../utils/sound';

type Difficulty = 'cadet' | 'ace' | 'overdrive';
type GameStatus = 'start' | 'playing' | 'paused' | 'gameover';

interface VectorStrike3DProps {
  scores: GameScores;
  onSaveScore: (score: number, wave: number) => void;
  onAddCoins: (amount: number) => void;
  onBackToHub?: () => void;
}

const SPEED_PRESET: Record<Difficulty, number> = {
  cadet: 14,
  ace: 19,
  overdrive: 25,
};

const WORDS_3D: Record<Difficulty, string[]> = {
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

// Pre-allocated math objects outside render loop
const _vec3 = new THREE.Vector3();
const _proj = new THREE.Vector3();

function detectSoftwareGl(): boolean {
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

function createRunwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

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

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// 7-part Composite Player Striker Rig
function buildPlayerStriker(): THREE.Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.75,
    roughness: 0.28,
  });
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

function buildDroneMesh(): THREE.Group {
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

function buildPillarMesh(): THREE.Group {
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

function buildOrbMesh(): THREE.Group {
  const g = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.2,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    metalness: 0.85,
    roughness: 0.2,
  });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
  crystal.position.y = 1.0;
  g.add(crystal);

  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 24), ringMat);
  orbitRing.position.y = 1.0;
  orbitRing.rotation.x = Math.PI / 2.5;
  g.add(orbitRing);

  return g;
}

export default function VectorStrike3D({
  scores,
  onSaveScore,
  onAddCoins,
  onBackToHub,
}: VectorStrike3DProps) {
  const [status, setStatus] = useState<GameStatus>('start');
  const [difficulty, setDifficulty] = useState<Difficulty>('ace');
  const [hud, setHud] = useState({ score: 0, wave: 1, shields: 3, combo: 1, wpm: 0 });
  const [controlsOpen, setControlsOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelOverlayRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const gameStateRef = useRef({
    status: 'start' as GameStatus,
    difficulty: 'ace' as Difficulty,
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
    lockedId: null as number | null,
    nextId: 1,
    destroyed: 0,
    startTime: 0,
    correctKeys: 0,
    lastKeyAt: null as number | null,
    keys: { left: false, right: false, jump: false },
  });

  const onSaveScoreRef = useRef(onSaveScore);
  onSaveScoreRef.current = onSaveScore;
  const onAddCoinsRef = useRef(onAddCoins);
  onAddCoinsRef.current = onAddCoins;

  const actionsRef = useRef<{
    resetWorld: () => void;
    handleTypedChar: (ch: string) => void;
    spawnInitial: () => void;
  } | null>(null);

  const startGame = useCallback(() => {
    const g = gameStateRef.current;
    g.status = 'playing';
    g.difficulty = difficulty;
    g.score = 0;
    g.wave = 1;
    g.shields = 3;
    g.combo = 1;
    g.invulnTimer = 0;
    g.playerX = 0;
    g.playerVx = 0;
    g.playerY = 0;
    g.playerVy = 0;
    g.onGround = true;
    g.spawnTimer = 0.9;
    g.lockedId = null;
    g.destroyed = 0;
    g.startTime = Date.now();
    g.correctKeys = 0;
    g.lastKeyAt = null;

    actionsRef.current?.resetWorld();
    actionsRef.current?.spawnInitial();
    setHud({ score: 0, wave: 1, shields: 3, combo: 1, wpm: 0 });
    setStatus('playing');
    playStartSound();
  }, [difficulty]);

  const togglePause = useCallback(() => {
    const g = gameStateRef.current;
    if (g.status !== 'playing' && g.status !== 'paused') return;
    const next = g.status === 'playing' ? 'paused' : 'playing';
    g.status = next;
    setStatus(next);
  }, []);

  // Keyboard bindings (Arrow keys steer, Space jumps, Tab clears lock, a-z types targets!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const g = gameStateRef.current;
      if (
        e.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) &&
        e.target !== mobileInputRef.current
      ) {
        return;
      }
      if (e.target === mobileInputRef.current && e.key.length === 1) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowLeft') {
        g.keys.left = true;
      } else if (e.key === 'ArrowRight') {
        g.keys.right = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp') {
        if (g.status === 'playing') {
          e.preventDefault();
          g.keys.jump = true;
        }
      } else if (e.key === 'Tab') {
        if (g.status === 'playing') {
          e.preventDefault();
          g.lockedId = null;
        }
      } else if (e.key === 'Escape') {
        if (g.status === 'playing' || g.status === 'paused') {
          e.preventDefault();
          togglePause();
        }
      } else if (/^[a-zA-Z]$/.test(e.key) && g.status === 'playing') {
        e.preventDefault();
        actionsRef.current?.handleTypedChar(e.key.toLowerCase());
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const g = gameStateRef.current;
      if (e.key === 'ArrowLeft') g.keys.left = false;
      if (e.key === 'ArrowRight') g.keys.right = false;
      if (e.key === ' ' || e.key === 'ArrowUp') g.keys.jump = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [togglePause]);

  // Initialize Three.js WebGL Scene
  useEffect(() => {
    const container = mountRef.current;
    const overlay = labelOverlayRef.current;
    if (!container || !overlay) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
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

    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.85);
    scene.add(hemi);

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

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const runwayTex = createRunwayTexture(maxAniso);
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

    interface Obstacle {
      id: number;
      mesh: THREE.Group;
      kind: 'drone' | 'pillar' | 'orb';
      x: number;
      z: number;
      radius: number;
      word: string;
      typedIndex: number;
      labelEl: HTMLDivElement;
      typedSpan: HTMLSpanElement;
      nextSpan: HTMLSpanElement;
      restSpan: HTMLSpanElement;
    }

    interface Bolt {
      mesh: THREE.Mesh;
      x: number;
      y: number;
      z: number;
      vx: number;
      vz: number;
      life: number;
    }

    interface Burst {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      life: number;
    }

    const obstacles: Obstacle[] = [];
    const bolts: Bolt[] = [];
    const bursts: Burst[] = [];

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

    const createWordLabel = (kind: Obstacle['kind']) => {
      const box = document.createElement('div');
      box.className =
        'absolute top-0 left-0 -translate-x-1/2 -translate-y-full rounded-md border px-2 py-0.5 font-mono-tabular text-xs font-bold tracking-wider whitespace-nowrap shadow-md';
      box.style.backgroundColor = 'rgba(9, 13, 20, 0.92)';
      box.style.borderColor =
        kind === 'orb'
          ? 'rgba(16, 185, 129, 0.65)'
          : kind === 'pillar'
            ? 'rgba(249, 115, 22, 0.65)'
            : 'rgba(244, 63, 94, 0.65)';

      const typedSpan = document.createElement('span');
      typedSpan.className = 'text-emerald-400';
      const nextSpan = document.createElement('span');
      nextSpan.className = 'text-white';
      const restSpan = document.createElement('span');
      restSpan.className = 'text-slate-300';

      box.appendChild(typedSpan);
      box.appendChild(nextSpan);
      box.appendChild(restSpan);
      overlay.appendChild(box);
      return { box, typedSpan, nextSpan, restSpan };
    };

    const syncLabelContent = (ob: Obstacle, isLocked: boolean) => {
      ob.typedSpan.textContent = ob.word.slice(0, ob.typedIndex);
      const rem = ob.word.slice(ob.typedIndex);
      ob.nextSpan.textContent = rem ? rem[0] : '';
      ob.restSpan.textContent = rem.length > 1 ? rem.slice(1) : '';
      ob.nextSpan.className = isLocked ? 'text-cyan-300 underline' : 'text-white';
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
    };

    const spawnBurst = (x: number, y: number, z: number, isOrb: boolean) => {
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
    };

    const fireTracerAt = (targetX: number, targetZ: number) => {
      const g = gameStateRef.current;
      const m = new THREE.Mesh(boltGeo, boltMat);
      const startX = g.playerX;
      const startY = g.playerY + 0.9;
      const startZ = -1.2;
      m.position.set(startX, startY, startZ);
      scene.add(m);

      const dx = targetX - startX;
      const dz = targetZ - startZ;
      const dist = Math.hypot(dx, dz) || 1;
      const speed = 85;
      bolts.push({
        mesh: m,
        x: startX,
        y: startY,
        z: startZ,
        vx: (dx / dist) * speed,
        vz: (dz / dist) * speed,
        life: 0.6,
      });
    };

    const lanes = [-4.0, -1.4, 1.4, 4.0];

    const spawnTarget = (initialZ = -78) => {
      const g = gameStateRef.current;
      const usedFirst = new Set(obstacles.map((o) => o.word[0]));
      const pool = WORDS_3D[g.difficulty];
      const distinct = pool.filter((w) => !usedFirst.has(w[0]));
      const pickPool = distinct.length > 0 ? distinct : pool;
      const word = pickPool[Math.floor(Math.random() * pickPool.length)];

      const laneX = lanes[Math.floor(Math.random() * lanes.length)];
      const roll = Math.random();
      let kind: Obstacle['kind'] = 'drone';
      let mesh: THREE.Group;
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
      const ob: Obstacle = {
        id: g.nextId++,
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
    };

    const handleTypedChar = (ch: string) => {
      const g = gameStateRef.current;
      if (g.status !== 'playing') return;

      const now = performance.now();
      const deltaMs = g.lastKeyAt !== null ? now - g.lastKeyAt : 260;
      g.lastKeyAt = now;

      let target =
        g.lockedId !== null ? obstacles.find((o) => o.id === g.lockedId) || null : null;

      if (!target) {
        const candidates = obstacles
          .filter((o) => o.word[0] === ch && o.z < 2)
          .sort((a, b) => b.z - a.z);
        if (candidates.length === 0) {
          g.combo = 1;
          playErrorSound();
          emitFunnyError(undefined, ch);
          return;
        }
        target = candidates[0];
        g.lockedId = target.id;
      }

      const expected = target.word[target.typedIndex];
      const isCorrect = ch === expected;
      recordKeyAttempt(expected, isCorrect, deltaMs);

      if (!isCorrect) {
        g.combo = 1;
        playErrorSound();
        emitFunnyError(expected, ch);
        return;
      }

      resetErrorStreak();
      g.correctKeys++;
      target.typedIndex++;
      fireTracerAt(target.x, target.z);
      syncLabelContent(target, true);

      if (target.typedIndex >= target.word.length) {
        playShootSound(true);
        spawnBurst(target.x, 1.2, target.z, target.kind === 'orb');
        scene.remove(target.mesh);
        target.labelEl.remove();
        const idx = obstacles.findIndex((o) => o.id === target!.id);
        if (idx >= 0) obstacles.splice(idx, 1);
        g.lockedId = null;
        g.destroyed++;
        g.score += (target.kind === 'orb' ? 160 : 110) * g.combo;
        g.combo = Math.min(8, g.combo + 1);
        g.wave = 1 + Math.floor(g.destroyed / 7);
        if (target.kind === 'orb' && g.shields < 3) {
          g.shields++;
          playBounceSound(820);
        }
      } else {
        playTypingSound();
      }
    };

    const resetWorld = () => {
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
    };

    const spawnInitial = () => {
      spawnTarget(-46);
      spawnTarget(-68);
    };

    actionsRef.current = { resetWorld, handleTypedChar, spawnInitial };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let hudTimer = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const syncState = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (syncState === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const g = gameStateRef.current;

      if (g.status === 'playing') {
        const baseSpeed = SPEED_PRESET[g.difficulty] + (g.wave - 1) * 1.8;
        runwayTex.offset.y -= (baseSpeed * dt) / 14;

        // Auto-steer toward locked 3D typing target OR manual ArrowLeft/Right
        const lockedTarget =
          g.lockedId !== null ? obstacles.find((o) => o.id === g.lockedId) || null : null;

        if (lockedTarget && !g.keys.left && !g.keys.right) {
          const prevX = g.playerX;
          g.playerX = THREE.MathUtils.damp(g.playerX, lockedTarget.x, 9, dt);
          g.playerVx = (g.playerX - prevX) / Math.max(dt, 0.001);
        } else {
          const targetVx = (g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0);
          g.playerVx = THREE.MathUtils.damp(g.playerVx, targetVx * 15, 11, dt);
          g.playerX = THREE.MathUtils.clamp(g.playerX + g.playerVx * dt, -5.2, 5.2);
        }

        // Jump physics
        if (g.keys.jump && g.onGround) {
          g.playerVy = 12.8;
          g.onGround = false;
          playerGroup.scale.set(0.9, 1.15, 1);
          playJumpSound();
        }
        if (!g.onGround) {
          g.playerVy -= 34 * dt;
          g.playerY += g.playerVy * dt;
          if (g.playerY <= 0) {
            g.playerY = 0;
            g.playerVy = 0;
            g.onGround = true;
            playerGroup.scale.set(1.12, 0.88, 1);
          }
        }

        playerGroup.scale.x = THREE.MathUtils.damp(playerGroup.scale.x, 1, 12, dt);
        playerGroup.scale.y = THREE.MathUtils.damp(playerGroup.scale.y, 1, 12, dt);

        playerGroup.position.set(g.playerX, g.playerY, 0);
        playerGroup.rotation.z = THREE.MathUtils.damp(playerGroup.rotation.z, -g.playerVx * 0.032, 10, dt);
        playerGroup.visible = g.invulnTimer > 0 ? Math.floor(g.invulnTimer * 16) % 2 === 0 : true;
        shadowPlane.position.set(g.playerX, 0.02, 0);
        (shadowPlane.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, 0.55 - g.playerY * 0.12);

        _vec3.set(g.playerX * 0.45, 4.8 + g.playerY * 0.3, 9.5);
        camera.position.lerp(_vec3, 1 - Math.exp(-7 * dt));
        camera.lookAt(g.playerX * 0.25, 1.3 + g.playerY * 0.2, -14);

        if (g.invulnTimer > 0) g.invulnTimer = Math.max(0, g.invulnTimer - dt);

        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0 && obstacles.length < 7) {
          g.spawnTimer = Math.max(0.95, 2.0 - g.wave * 0.12);
          spawnTarget(-85);
        }

        // Update tracer bolts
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

        const cw = container.clientWidth || 960;
        const ch = container.clientHeight || 580;

        // Update obstacles & project 3D -> 2D word labels
        for (let oi = obstacles.length - 1; oi >= 0; oi--) {
          const ob = obstacles[oi];
          ob.z += baseSpeed * dt;
          ob.mesh.position.z = ob.z;

          if (ob.kind === 'drone') ob.mesh.rotation.y += dt * 1.8;
          else if (ob.kind === 'orb') ob.mesh.rotation.y += dt * 2.6;

          const dx = Math.abs(g.playerX - ob.x);
          const dz = Math.abs(ob.z);
          const hitHeight = ob.kind === 'pillar' ? 2.4 : 1.7;

          if (dx < ob.radius + 0.65 && dz < ob.radius + 0.8 && g.playerY < hitHeight) {
            if (ob.kind === 'orb') {
              spawnBurst(ob.x, 1.0, ob.z, true);
              scene.remove(ob.mesh);
              ob.labelEl.remove();
              obstacles.splice(oi, 1);
              if (g.lockedId === ob.id) g.lockedId = null;
              g.score += 150 * g.combo;
              g.combo = Math.min(8, g.combo + 1);
              playBounceSound(760);
              continue;
            } else if (g.invulnTimer <= 0) {
              spawnBurst(ob.x, 1.2, ob.z, false);
              scene.remove(ob.mesh);
              ob.labelEl.remove();
              obstacles.splice(oi, 1);
              if (g.lockedId === ob.id) g.lockedId = null;
              g.shields--;
              g.combo = 1;
              g.invulnTimer = 1.4;
              playImpactSound();

              if (g.shields <= 0) {
                g.status = 'gameover';
                setStatus('gameover');
                onSaveScoreRef.current(g.score, g.wave);
                if (g.score >= 300) onAddCoinsRef.current(Math.min(6, Math.floor(g.score / 300)));
                playDefeatSound();
                const mins = Math.max((Date.now() - g.startTime) / 60000, 1 / 600);
                setHud({
                  score: g.score,
                  wave: g.wave,
                  shields: 0,
                  combo: 1,
                  wpm: g.correctKeys > 0 ? Math.round(g.correctKeys / 5 / mins) : 0,
                });
              }
              continue;
            }
          }

          if (ob.z > 6) {
            scene.remove(ob.mesh);
            ob.labelEl.remove();
            obstacles.splice(oi, 1);
            if (g.lockedId === ob.id) g.lockedId = null;
            continue;
          }

          // Project 3D position above obstacle onto DOM overlay
          _proj.set(ob.x, ob.kind === 'pillar' ? 3.2 : 2.35, ob.z);
          _proj.project(camera);
          if (_proj.z < 1 && ob.z < 2 && ob.z > -82) {
            const sx = ((_proj.x + 1) * 0.5) * cw;
            const sy = ((-_proj.y + 1) * 0.5) * ch;
            ob.labelEl.style.display = 'block';
            ob.labelEl.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
            syncLabelContent(ob, g.lockedId === ob.id);
          } else {
            ob.labelEl.style.display = 'none';
          }
        }

        // Particles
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
          const mins = Math.max((Date.now() - g.startTime) / 60000, 1 / 600);
          setHud({
            score: g.score,
            wave: g.wave,
            shields: g.shields,
            combo: g.combo,
            wpm: g.correctKeys > 0 ? Math.round(g.correctKeys / 5 / mins) : 0,
          });
        }
      } else {
        if (g.status === 'start') {
          playerGroup.position.y = Math.sin(clock.elapsedTime * 2) * 0.12;
          playerGroup.rotation.z = Math.sin(clock.elapsedTime * 1.2) * 0.05;
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      obstacles.forEach((o) => o.labelEl.remove());
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      runwayTex.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="space-y-4">
      {onBackToHub && (
        <button
          type="button"
          onClick={onBackToHub}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Typing Games</span>
        </button>
      )}

      {/* Hidden mobile keyboard input */}
      <input
        ref={mobileInputRef}
        type="text"
        value=""
        aria-label="Mobile 3D typing input"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          const val = e.target.value;
          for (const ch of val) {
            if (/^[a-zA-Z]$/.test(ch)) actionsRef.current?.handleTypedChar(ch.toLowerCase());
          }
        }}
        className="sr-only"
      />

      <div className="relative h-[540px] sm:h-[600px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#070b14]">
        {/* WebGL Canvas */}
        <div ref={mountRef} className="h-full w-full" />

        {/* 3D-Projected Floating Word Targets */}
        <div
          ref={labelOverlayRef}
          className="pointer-events-none absolute inset-0 overflow-hidden"
        />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#090d14] p-6 text-center">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">WebGL Unavailable</h2>
              <p className="mt-2 text-sm text-slate-400">
                Your browser does not currently support WebGL 3D rendering.
              </p>
            </div>
          </div>
        )}

        {/* Top HUD (No backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-4 rounded-xl border border-white/15 bg-slate-950/90 px-4 py-2.5 font-mono-tabular text-xs sm:text-sm">
            <span className="font-display font-bold text-white">Vector Type 3D</span>
            <span className="text-slate-400">Score <strong className="text-cyan-400">{hud.score}</strong></span>
            <span className="text-slate-400">Wave <strong className="text-white">{hud.wave}</strong></span>
            <span className="text-slate-400">WPM <strong className="text-emerald-400">{hud.wpm}</strong></span>
            <span className="text-slate-400">Combo <strong className="text-amber-400">{hud.combo}×</strong></span>
            <span className="text-slate-400">Shields <strong className="text-rose-400">{hud.shields}</strong></span>
          </div>

          {status === 'playing' || status === 'paused' ? (
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => mobileInputRef.current?.focus()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-slate-950/90 px-3 py-2 text-xs font-semibold text-cyan-300 sm:hidden"
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span>Type</span>
              </button>
              <button
                type="button"
                onClick={togglePause}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2 text-xs font-semibold text-white hover:border-cyan-400"
              >
                {status === 'playing' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{status === 'playing' ? 'Pause' : 'Resume'}</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Start Overlay */}
        {status === 'start' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80 p-4">
            <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#111722] p-6 sm:p-8 text-center">
              <p className="font-mono-tabular text-xs text-cyan-400">
                High Score: {scores.vector3dBestScore} · Best Wave: {scores.vector3dBestWave}
              </p>
              <h1 className="mt-2 font-display text-3xl font-extrabold text-white">
                Vector Type 3D
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Type the words floating above approaching 3D drones, pillars, and emerald energy cores.
                Each letter auto-steers your striker and fires plasma bolts to shatter targets in 3D space.
              </p>

              <div className="mt-5 flex justify-center gap-2">
                {(['cadet', 'ace', 'overdrive'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-lg border px-4 py-2 text-xs font-semibold capitalize ${
                      difficulty === d
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                        : 'border-white/10 bg-[#090d14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              <p className="mt-4 font-mono-tabular text-xs text-slate-400">
                Type A–Z: Lock & Shoot · Space/↑: Jump · ←/→: Manual Dodge · Tab: Switch Target
              </p>

              <button
                type="button"
                onClick={startGame}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-4 w-4" />
                <span>Launch 3D Typing Mission</span>
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {status === 'paused' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-4">
            <h2 className="font-display text-3xl font-bold text-white">Mission Paused</h2>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={togglePause}
                className="rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={startGame}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-2.5 text-sm font-medium text-white"
              >
                Restart
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {status === 'gameover' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-4 text-center">
            <h2 className="font-display text-3xl font-extrabold text-rose-400">Hull Breached</h2>
            <p className="font-mono-tabular text-sm text-slate-300">
              Final Score: <strong className="text-cyan-400">{hud.score}</strong> · Wave {hud.wave} · {hud.wpm} WPM
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameStateRef.current.status = 'start';
                  setStatus('start');
                }}
                className="rounded-lg border border-white/15 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 hover:text-white"
              >
                Change Difficulty
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        {(status === 'playing' || status === 'paused') && (
          <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
            <button
              type="button"
              onClick={() => setControlsOpen((o) => !o)}
              className="mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-slate-950/90 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              {controlsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              <span>{controlsOpen ? 'Hide Dodge Controls' : 'Dodge & Mobile Controls'}</span>
            </button>

            {controlsOpen && (
              <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/90 px-3 py-2">
                <button
                  type="button"
                  aria-label="Dodge left"
                  onTouchStart={() => { gameStateRef.current.keys.left = true; }}
                  onTouchEnd={() => { gameStateRef.current.keys.left = false; }}
                  onMouseDown={() => { gameStateRef.current.keys.left = true; }}
                  onMouseUp={() => { gameStateRef.current.keys.left = false; }}
                  className="flex h-10 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-white active:bg-cyan-500/25"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Dodge right"
                  onTouchStart={() => { gameStateRef.current.keys.right = true; }}
                  onTouchEnd={() => { gameStateRef.current.keys.right = false; }}
                  onMouseDown={() => { gameStateRef.current.keys.right = true; }}
                  onMouseUp={() => { gameStateRef.current.keys.right = false; }}
                  className="flex h-10 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-white active:bg-cyan-500/25"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onTouchStart={() => { gameStateRef.current.keys.jump = true; }}
                  onTouchEnd={() => { gameStateRef.current.keys.jump = false; }}
                  onMouseDown={() => { gameStateRef.current.keys.jump = true; }}
                  onMouseUp={() => { gameStateRef.current.keys.jump = false; }}
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-3 text-xs font-semibold text-white active:bg-cyan-500/25"
                >
                  <ArrowUp className="h-4 w-4" />
                  <span>Jump</span>
                </button>
                <button
                  type="button"
                  onClick={() => mobileInputRef.current?.focus()}
                  className="inline-flex h-10 items-center gap-1 rounded-lg bg-cyan-500 px-3.5 text-xs font-bold text-slate-950"
                >
                  <Keyboard className="h-4 w-4" />
                  <span>Type</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

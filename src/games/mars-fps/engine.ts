import type {
  GameMode,
  TargetInstance,
  Vec3Tuple,
  WeaponId,
  WeaponSpec,
} from './types';

export const PLAYER_BAY_BOUNDS = {
  minX: -4.0,
  maxX: 4.0,
  minZ: -1.2,
  maxZ: 1.2,
  eyeHeight: 1.65,
} as const;

export const RANGE_TARGET_BOUNDS = {
  minX: -8.5,
  maxX: 8.5,
  minY: 1.2,
  maxY: 4.8,
} as const;

export const DRILL_DURATION_SEC = 60;
export const DEFAULT_HIP_FOV = 74;

const HIGH_SCORE_STORAGE_KEY = 'mars_fps_high_score_v1';
const MAX_VALID_SCORE = 9_999_999;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function clampDt(dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, 0.05);
}

export function clampPlayerPosition(x: number, z: number): { x: number; z: number } {
  return {
    x: clamp(x, PLAYER_BAY_BOUNDS.minX, PLAYER_BAY_BOUNDS.maxX),
    z: clamp(z, PLAYER_BAY_BOUNDS.minZ, PLAYER_BAY_BOUNDS.maxZ),
  };
}

/**
 * 12 targets across the 15m, 30m, and 50m lanes:
 * - Static holographic bullseyes
 * - Strafing range targets
 * - Hovering bonus discs (drones)
 * Strictly non-humanoid range targets only (no NPCs).
 */
export function createInitialTargets(): TargetInstance[] {
  const configs: Array<{
    id: string;
    kind: TargetInstance['kind'];
    pos: Vec3Tuple;
    radius: number;
    hp: number;
    phase: number;
    speed: number;
    points: number;
    strafeAmp?: number;
    laneDistance: number;
  }> = [
    // 15M LANE (z = -15)
    {
      id: 't-15-bull-l',
      kind: 'bullseye',
      pos: [-5.4, 1.75, -15],
      radius: 0.72,
      hp: 100,
      phase: 0,
      speed: 0,
      points: 100,
      laneDistance: 15,
    },
    {
      id: 't-15-strafe-c',
      kind: 'strafer',
      pos: [0.0, 1.85, -15],
      radius: 0.68,
      hp: 100,
      phase: 0.4,
      speed: 1.45,
      points: 150,
      strafeAmp: 2.8,
      laneDistance: 15,
    },
    {
      id: 't-15-bull-r',
      kind: 'bullseye',
      pos: [5.4, 1.75, -15],
      radius: 0.72,
      hp: 100,
      phase: 0,
      speed: 0,
      points: 100,
      laneDistance: 15,
    },
    {
      id: 't-15-drone-l',
      kind: 'drone',
      pos: [-2.4, 3.55, -15],
      radius: 0.46,
      hp: 50,
      phase: 1.1,
      speed: 1.75,
      points: 220,
      strafeAmp: 1.6,
      laneDistance: 15,
    },

    // 30M LANE (z = -30)
    {
      id: 't-30-bull-l',
      kind: 'bullseye',
      pos: [-6.2, 1.9, -30],
      radius: 0.78,
      hp: 100,
      phase: 0,
      speed: 0,
      points: 125,
      laneDistance: 30,
    },
    {
      id: 't-30-strafe-l',
      kind: 'strafer',
      pos: [-1.8, 1.95, -30],
      radius: 0.74,
      hp: 100,
      phase: 2.0,
      speed: 1.7,
      points: 175,
      strafeAmp: 2.5,
      laneDistance: 30,
    },
    {
      id: 't-30-strafe-r',
      kind: 'strafer',
      pos: [4.2, 2.05, -30],
      radius: 0.74,
      hp: 100,
      phase: 4.1,
      speed: 1.55,
      points: 175,
      strafeAmp: 2.7,
      laneDistance: 30,
    },
    {
      id: 't-30-drone-r',
      kind: 'drone',
      pos: [1.6, 3.85, -30],
      radius: 0.5,
      hp: 50,
      phase: 2.7,
      speed: 1.95,
      points: 260,
      strafeAmp: 2.2,
      laneDistance: 30,
    },

    // 50M LANE (z = -50)
    {
      id: 't-50-bull-l',
      kind: 'bullseye',
      pos: [-5.8, 2.15, -50],
      radius: 0.9,
      hp: 120,
      phase: 0,
      speed: 0,
      points: 180,
      laneDistance: 50,
    },
    {
      id: 't-50-strafe-c',
      kind: 'strafer',
      pos: [0.0, 2.25, -50],
      radius: 0.85,
      hp: 120,
      phase: 0.9,
      speed: 1.9,
      points: 240,
      strafeAmp: 3.9,
      laneDistance: 50,
    },
    {
      id: 't-50-bull-r',
      kind: 'bullseye',
      pos: [5.8, 2.15, -50],
      radius: 0.9,
      hp: 120,
      phase: 0,
      speed: 0,
      points: 180,
      laneDistance: 50,
    },
    {
      id: 't-50-drone-c',
      kind: 'drone',
      pos: [0.0, 4.15, -50],
      radius: 0.56,
      hp: 60,
      phase: 3.5,
      speed: 2.2,
      points: 320,
      strafeAmp: 3.1,
      laneDistance: 50,
    },
  ];

  return configs.map((c) => ({
    id: c.id,
    kind: c.kind,
    position: [c.pos[0], c.pos[1], c.pos[2]],
    basePosition: [c.pos[0], c.pos[1], c.pos[2]],
    radius: c.radius,
    hp: c.hp,
    maxHp: c.hp,
    active: true,
    respawnAt: 0,
    phase: c.phase,
    speed: c.speed,
    points: c.points,
    strafeAmp: c.strafeAmp,
    laneDistance: c.laneDistance,
    lastHitAt: 0,
  }));
}

/**
 * Updates target positions (smooth strafing & bobbing) and handles automatic
 * pop-up respawn after destruction. Mutates array elements in place for
 * allocation-free 60fps updates inside useFrame.
 */
export function updateTargets(
  targets: TargetInstance[],
  elapsedSec: number,
  nowMs: number
): void {
  const t = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const now = Number.isFinite(nowMs) ? nowMs : 0;

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];

    if (!target.active) {
      if (target.respawnAt > 0 && now >= target.respawnAt) {
        target.active = true;
        target.hp = target.maxHp;
        target.respawnAt = 0;
        target.lastHitAt = 0;
      } else {
        continue;
      }
    }

    const [bx, by, bz] = target.basePosition;

    if (target.kind === 'strafer') {
      const amp = target.strafeAmp ?? 2.4;
      const nx = clamp(
        bx + Math.sin(t * target.speed + target.phase) * amp,
        RANGE_TARGET_BOUNDS.minX,
        RANGE_TARGET_BOUNDS.maxX
      );
      target.position[0] = nx;
      target.position[1] = by;
      target.position[2] = bz;
    } else if (target.kind === 'drone') {
      const amp = target.strafeAmp ?? 2.0;
      const nx = clamp(
        bx + Math.sin(t * target.speed + target.phase) * amp,
        RANGE_TARGET_BOUNDS.minX,
        RANGE_TARGET_BOUNDS.maxX
      );
      const ny = clamp(
        by + Math.sin(t * target.speed * 1.45 + target.phase * 1.3) * 0.4,
        RANGE_TARGET_BOUNDS.minY,
        RANGE_TARGET_BOUNDS.maxY
      );
      target.position[0] = nx;
      target.position[1] = ny;
      target.position[2] = bz;
    } else {
      target.position[0] = bx;
      target.position[1] = by;
      target.position[2] = bz;
    }
  }
}

export function getStreakMultiplier(streak: number): number {
  const safeStreak = Math.max(0, Math.floor(Number.isFinite(streak) ? streak : 0));
  return 1 + Math.min(safeStreak, 15) * 0.1;
}

export interface DamageOutcome {
  applied: boolean;
  effectiveDamage: number;
  destroyed: boolean;
  pointsAwarded: number;
}

/**
 * Applies damage to a target with bullseye 2x critical multiplier and combo
 * streak bonus. Guards against double-counting hits on already destroyed targets.
 */
export function applyTargetDamage(
  target: TargetInstance,
  baseDamage: number,
  isBullseye: boolean,
  streak: number,
  nowMs: number,
  out?: DamageOutcome
): DamageOutcome {
  const result: DamageOutcome = out ?? {
    applied: false,
    effectiveDamage: 0,
    destroyed: false,
    pointsAwarded: 0,
  };

  if (!target.active || target.hp <= 0) {
    result.applied = false;
    result.effectiveDamage = 0;
    result.destroyed = false;
    result.pointsAwarded = 0;
    return result;
  }

  const critMultiplier = isBullseye ? 2 : 1;
  const effectiveDamage = Math.max(1, Math.round(baseDamage * critMultiplier));
  target.hp = Math.max(0, target.hp - effectiveDamage);
  target.lastHitAt = nowMs;

  const destroyed = target.hp <= 0;
  if (destroyed) {
    target.active = false;
    const respawnDelayMs =
      target.kind === 'drone' ? 3200 : target.kind === 'strafer' ? 2400 : 2600;
    target.respawnAt = nowMs + respawnDelayMs;
  }

  const basePts = destroyed ? target.points : Math.round(target.points * 0.25);
  const streakMult = getStreakMultiplier(streak);
  const pointsAwarded = Math.round(basePts * critMultiplier * streakMult);

  result.applied = true;
  result.effectiveDamage = effectiveDamage;
  result.destroyed = destroyed;
  result.pointsAwarded = pointsAwarded;
  return result;
}

export interface RecoilState {
  offset: number;
  velocity: number;
  pitchKick: number;
  pitchVel: number;
  yawKick: number;
  yawVel: number;
  fovKick: number;
  rollKick: number;
  muzzleFlash: number;
}

export interface RecoilClimbImpulse {
  climbPitch: number;
  climbYaw: number;
}

export function createRecoilState(): RecoilState {
  return {
    offset: 0,
    velocity: 0,
    pitchKick: 0,
    pitchVel: 0,
    yawKick: 0,
    yawVel: 0,
    fovKick: 0,
    rollKick: 0,
    muzzleFlash: 0,
  };
}

export function resetRecoilState(state: RecoilState): void {
  state.offset = 0;
  state.velocity = 0;
  state.pitchKick = 0;
  state.pitchVel = 0;
  state.yawKick = 0;
  state.yawVel = 0;
  state.fovKick = 0;
  state.rollKick = 0;
  state.muzzleFlash = 0;
}

interface RecoilWeaponProfile {
  vmOffset: number;
  vmVel: number;
  pitchSnap: number;
  pitchVel: number;
  yawSnap: number;
  climbPitch: number;
  climbYawAmp: number;
  fovPunch: number;
  rollPunch: number;
}

const RECOIL_PROFILES: Record<WeaponId, RecoilWeaponProfile> = {
  'rail-pistol': {
    vmOffset: 0.72,
    vmVel: 5.2,
    pitchSnap: 0.04,
    pitchVel: 0.36,
    yawSnap: 0.0024,
    climbPitch: 0.012,
    climbYawAmp: 0.0014,
    fovPunch: 0.52,
    rollPunch: 0.0022,
  },
  'pulse-carbine': {
    vmOffset: 0.44,
    vmVel: 3.7,
    pitchSnap: 0.02,
    pitchVel: 0.24,
    yawSnap: 0.003,
    climbPitch: 0.011,
    climbYawAmp: 0.0026,
    fovPunch: 0.34,
    rollPunch: 0.0018,
  },
  'beam-rifle': {
    // beam-rifle: taut, clean vertical kick with minimal lateral drift
    vmOffset: 0.35,
    vmVel: 3.1,
    pitchSnap: 0.015,
    pitchVel: 0.2,
    yawSnap: 0.0016,
    climbPitch: 0.0065,
    climbYawAmp: 0.0011,
    fovPunch: 0.26,
    rollPunch: 0.001,
  },
};

export function applyRecoilImpulse(
  state: RecoilState,
  kick: number,
  isAds: boolean,
  weaponId: WeaponId = 'beam-rifle',
  out?: RecoilClimbImpulse
): RecoilClimbImpulse {
  // ADS reduces vertical recoil by ~35%, and horizontal/sight shake by ~85%
  const scale = isAds ? 0.65 : 1.0;
  const horizScale = isAds ? 0.25 : 1.0;
  const shakeScale = isAds ? 0.35 : 1.0;
  const horizSign = Math.random() < 0.5 ? -1 : 1;

  // Per-weapon tuned recoil feel (clean vertical track, minimal horizontal drift & sight shake)
  const profile = RECOIL_PROFILES[weaponId];
  const kickFactor = clamp(kick / 0.4, 0.55, 1.5);

  state.offset = clamp(state.offset + profile.vmOffset * scale, 0, 1.4);
  state.velocity = clamp(state.velocity + profile.vmVel * scale, -8, 10);

  state.pitchKick = clamp(state.pitchKick + profile.pitchSnap * scale, 0, 0.16);
  state.pitchVel = clamp(state.pitchVel + profile.pitchVel * scale, -2.2, 2.2);

  state.yawKick = clamp(
    state.yawKick + horizSign * profile.yawSnap * horizScale,
    -0.02,
    0.02
  );
  state.yawVel = clamp(
    state.yawVel + horizSign * profile.yawSnap * 4 * horizScale,
    -0.3,
    0.3
  );

  state.fovKick = clamp(
    state.fovKick + profile.fovPunch * shakeScale,
    0,
    0.85
  );
  state.rollKick = clamp(
    state.rollKick + horizSign * profile.rollPunch * kickFactor * horizScale,
    -0.006,
    0.006
  );
  state.muzzleFlash = 1.0;

  const climbPitch = profile.climbPitch * scale;
  const climbYaw = (Math.random() - 0.5) * 2 * profile.climbYawAmp * horizScale;
  if (out) {
    out.climbPitch = climbPitch;
    out.climbYaw = climbYaw;
    return out;
  }
  return { climbPitch, climbYaw };
}

export function stepRecoilSpring(state: RecoilState, dt: number): void {
  const safeDt = clampDt(dt);
  if (safeDt <= 0) return;

  // Viewmodel recoil kickback spring
  const vmAccel = -125 * state.offset - 17 * state.velocity;
  state.velocity += vmAccel * safeDt;
  state.offset = clamp(state.offset + state.velocity * safeDt, 0, 1.5);
  if (Math.abs(state.offset) < 0.0004 && Math.abs(state.velocity) < 0.001) {
    state.offset = 0;
    state.velocity = 0;
  }

  // Camera pitch snap recovery spring
  const pitchAccel = -140 * state.pitchKick - 19 * state.pitchVel;
  state.pitchVel += pitchAccel * safeDt;
  state.pitchKick = clamp(state.pitchKick + state.pitchVel * safeDt, -0.02, 0.18);
  if (Math.abs(state.pitchKick) < 0.0001 && Math.abs(state.pitchVel) < 0.0005) {
    state.pitchKick = 0;
    state.pitchVel = 0;
  }

  // Camera yaw snap recovery spring
  const yawAccel = -155 * state.yawKick - 20 * state.yawVel;
  state.yawVel += yawAccel * safeDt;
  state.yawKick = clamp(state.yawKick + state.yawVel * safeDt, -0.08, 0.08);
  if (Math.abs(state.yawKick) < 0.0001 && Math.abs(state.yawVel) < 0.0005) {
    state.yawKick = 0;
    state.yawVel = 0;
  }

  // Fast ~90ms FOV punch & roll kick recovery
  state.fovKick *= Math.exp(-26 * safeDt);
  if (state.fovKick < 0.01) state.fovKick = 0;

  state.rollKick *= Math.exp(-22 * safeDt);
  if (Math.abs(state.rollKick) < 0.0001) state.rollKick = 0;

  state.muzzleFlash = Math.max(0, state.muzzleFlash - safeDt * 14);
}

export interface SwayState {
  x: number;
  y: number;
}

export function stepWeaponSway(
  current: SwayState,
  mouseDeltaX: number,
  mouseDeltaY: number,
  strafeInput: number,
  isMoving: boolean,
  elapsedSec: number,
  isAds: boolean,
  dt: number
): SwayState {
  const safeDt = clampDt(dt);
  const adsScale = isAds ? 0.3 : 1.0;

  const lookSwayX = clamp(-mouseDeltaX * 0.0018, -0.06, 0.06) * adsScale;
  const lookSwayY = clamp(mouseDeltaY * 0.0018, -0.05, 0.05) * adsScale;
  const strafeSwayX = -strafeInput * 0.022 * adsScale;

  const bobAmp = isMoving ? 0.011 * adsScale : 0.0025 * adsScale;
  const bobFreq = isMoving ? 9.5 : 2.2;
  const bobX = Math.cos(elapsedSec * bobFreq * 0.5) * bobAmp;
  const bobY = Math.abs(Math.sin(elapsedSec * bobFreq * 0.5)) * -bobAmp;

  const targetX = clamp(lookSwayX + strafeSwayX + bobX, -0.08, 0.08);
  const targetY = clamp(lookSwayY + bobY, -0.07, 0.07);

  const smooth = 1 - Math.exp(-12 * safeDt);
  current.x += (targetX - current.x) * smooth;
  current.y += (targetY - current.y) * smooth;
  return current;
}

export function computeSpreadRad(
  spec: WeaponSpec,
  isAds: boolean,
  isMoving: boolean,
  recoilOffset: number
): number {
  const base = isAds ? spec.adsSpread : spec.hipSpread;
  const movePenalty = isMoving ? (isAds ? 0.002 : 0.0075) : 0;
  const bloom = clamp(recoilOffset, 0, 1.4) * (isAds ? 0.008 : 0.022);
  return clamp(base + movePenalty + bloom, 0.0005, 0.09);
}

export function computeCrosshairSpreadPx(spreadRad: number, isAds: boolean): number {
  const safe = clamp(spreadRad, 0, 0.1);
  if (isAds) {
    return Math.round(clamp(5 + safe * 420, 4, 16));
  }
  return Math.round(clamp(10 + safe * 620, 10, 44));
}

export function computeAccuracy(shotsFired: number, shotsHit: number): number {
  if (!Number.isFinite(shotsFired) || shotsFired <= 0) return 0;
  if (!Number.isFinite(shotsHit) || shotsHit <= 0) return 0;
  const pct = (Math.min(shotsHit, shotsFired) / shotsFired) * 100;
  return Math.round(clamp(pct, 0, 100) * 10) / 10;
}

export function loadHighScore(mode: GameMode = 'drill60'): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(`${HIGH_SCORE_STORAGE_KEY}_${mode}`);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      Object.prototype.hasOwnProperty.call(parsed, 'bestScore')
    ) {
      const val = (parsed as { bestScore: unknown }).bestScore;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        return Math.floor(clamp(val, 0, MAX_VALID_SCORE));
      }
    }
    return 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number, mode: GameMode = 'drill60'): number {
  const safeScore = Number.isFinite(score)
    ? Math.floor(clamp(score, 0, MAX_VALID_SCORE))
    : 0;
  const currentBest = loadHighScore(mode);
  const nextBest = Math.max(currentBest, safeScore);

  if (typeof window !== 'undefined' && nextBest > currentBest) {
    try {
      const payload = JSON.stringify({ v: 1, bestScore: nextBest });
      window.localStorage.setItem(`${HIGH_SCORE_STORAGE_KEY}_${mode}`, payload);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return nextBest;
}

/**
 * Dedicated FPS audio controller reusing the portfolio's CC0 sci-fi samples
 * via import.meta.env.BASE_URL plus crisp synthesized COD-style hitmarker &
 * reload mechanical cues.
 */
type FpsSampleKey =
  | 'phaser_beam'
  | 'asteroid_shatter'
  | 'ui_click'
  | 'ui_hover'
  | 'scan_lock'
  | 'hitmarker'
  | 'hitmarker_crit';

const FPS_SAMPLE_PATHS: Record<FpsSampleKey, string> = {
  phaser_beam: 'audio/phaser_beam.ogg',
  asteroid_shatter: 'audio/asteroid_shatter.ogg',
  ui_click: 'audio/ui_click.wav',
  ui_hover: 'audio/ui_hover.wav',
  scan_lock: 'audio/scan_lock.wav',
  hitmarker: 'audio/hitmarker.ogg',
  hitmarker_crit: 'audio/hitmarker_crit.ogg',
};

class MarsFpsAudioEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<FpsSampleKey, AudioBuffer>();
  private loading = new Map<FpsSampleKey, Promise<AudioBuffer | null>>();
  private muted = true;
  private hitFilterBus: BiquadFilterNode | null = null;
  private critFilterBus: BiquadFilterNode | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      // Preload weapon, hitmarker, and UI samples so the very first shot/hit has zero fetch/decode hitch
      void this.loadBuffer('phaser_beam');
      void this.loadBuffer('hitmarker');
      void this.loadBuffer('hitmarker_crit');
      void this.loadBuffer('ui_click');
      void this.loadBuffer('ui_hover');
      void this.loadBuffer('scan_lock');
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.initFilterBuses(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private initFilterBuses(ctx: AudioContext): void {
    try {
      // Persistent lowpass -> lowshelf bus for standard bassy hitmarkers
      const hitLp = ctx.createBiquadFilter();
      hitLp.type = 'lowpass';
      hitLp.frequency.value = 1950;
      hitLp.Q.value = 0.7;
      const hitLs = ctx.createBiquadFilter();
      hitLs.type = 'lowshelf';
      hitLs.frequency.value = 180;
      hitLs.gain.value = 8;
      hitLp.connect(hitLs);
      hitLs.connect(ctx.destination);
      this.hitFilterBus = hitLp;

      // Persistent lowpass -> lowshelf bus for crit/bullseye hitmarkers
      const critLp = ctx.createBiquadFilter();
      critLp.type = 'lowpass';
      critLp.frequency.value = 2200;
      critLp.Q.value = 0.7;
      const critLs = ctx.createBiquadFilter();
      critLs.type = 'lowshelf';
      critLs.frequency.value = 180;
      critLs.gain.value = 9;
      critLp.connect(critLs);
      critLs.connect(ctx.destination);
      this.critFilterBus = critLp;
    } catch {
      this.hitFilterBus = null;
      this.critFilterBus = null;
    }
  }

  private async loadBuffer(key: FpsSampleKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const url = `${import.meta.env.BASE_URL}${FPS_SAMPLE_PATHS[key]}`;
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.buffers.set(key, buf);
        return buf;
      })
      .catch(() => null);

    this.loading.set(key, promise);
    return promise;
  }

  private startBufferNow(
    ctx: AudioContext,
    buffer: AudioBuffer,
    volume: number,
    playbackRate: number,
    maxDuration?: number,
    destination?: AudioNode
  ): void {
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;

      const now = ctx.currentTime;
      gain.gain.setValueAtTime(volume, now);
      source.connect(gain);
      gain.connect(destination ?? ctx.destination);

      source.onended = () => {
        try {
          source.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };

      if (maxDuration !== undefined) {
        const stopAt = now + maxDuration;
        gain.gain.setValueAtTime(volume, Math.max(now, stopAt - 0.03));
        gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
        source.start(now);
        source.stop(stopAt + 0.015);
      } else {
        source.start(now);
      }
    } catch {
      // ignore transient audio scheduling errors
    }
  }

  private playSample(
    key: FpsSampleKey,
    volume: number,
    playbackRate: number,
    maxDuration?: number
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Fast synchronous path when buffer is already decoded (zero Promise allocation)
    const cached = this.buffers.get(key);
    if (cached) {
      this.startBufferNow(ctx, cached, volume, playbackRate, maxDuration);
      return;
    }

    void this.loadBuffer(key).then((buffer) => {
      if (!buffer || this.muted || !this.ctx) return;
      this.startBufferNow(this.ctx, buffer, volume, playbackRate, maxDuration);
    });
  }

  public playWeaponFire(weaponId: WeaponId): void {
    if (this.muted) return;
    const jitter = 0.96 + Math.random() * 0.08;
    if (weaponId === 'beam-rifle') {
      this.playSample('phaser_beam', 0.24, 1.38 * jitter, 0.14);
    } else if (weaponId === 'pulse-carbine') {
      this.playSample('phaser_beam', 0.22, 1.72 * jitter, 0.095);
    } else {
      // Heavy plasma rail pistol punch
      this.playSample('phaser_beam', 0.34, 0.84 * jitter, 0.24);
    }
  }

  /**
   * Plays a dry, EQ-shaped hitmarker sample through the persistent lowpass + lowshelf
   * filter bus to remove high-frequency "splash" hiss and boost low-end punch without
   * allocating BiquadFilterNodes on every hit.
   */
  private playFilteredHitSample(
    key: FpsSampleKey,
    isCritBus: boolean,
    volume: number,
    playbackRate: number,
    maxDuration: number
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bus = (isCritBus ? this.critFilterBus : this.hitFilterBus) ?? ctx.destination;
    const cached = this.buffers.get(key);
    if (cached) {
      this.startBufferNow(ctx, cached, volume, playbackRate, maxDuration, bus);
      return;
    }

    void this.loadBuffer(key).then((buffer) => {
      if (!buffer || this.muted || !this.ctx) return;
      const liveBus =
        (isCritBus ? this.critFilterBus : this.hitFilterBus) ?? this.ctx.destination;
      this.startBufferNow(this.ctx, buffer, volume, playbackRate, maxDuration, liveBus);
    });
  }

  /**
   * Synthesizes a tight, dry percussive low-end COD thump body.
   */
  private playHitBassBody(isCrit: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const startHz = isCrit ? 230 : 190;
      const endHz = isCrit ? 48 : 58;
      const dropSec = isCrit ? 0.065 : 0.045;
      const decaySec = isCrit ? 0.09 : 0.065;
      const peakGain = isCrit ? 0.56 : 0.42;

      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(endHz, now + dropSec);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };

      osc.start(now);
      osc.stop(now + decaySec + 0.008);
    } catch {
      // ignore
    }
  }

  /**
   * Deep, dry, bassy COD-style hitmarker audio:
   * - Pitched-down & lowpass/lowshelf EQ-shaped hitmarker samples (zero watery hiss)
   * - Layered with a tight percussive low-end thump body (heavier on bullseye/kill).
   */
  public playHitmarker(isBullseye: boolean, destroyed: boolean): void {
    if (this.muted) return;
    const jitter = 0.98 + Math.random() * 0.04;
    const isCrit = isBullseye || destroyed;

    if (isCrit) {
      this.playFilteredHitSample('hitmarker', true, 0.44, 0.64 * jitter, 0.09);
      this.playFilteredHitSample(
        'hitmarker_crit',
        true,
        0.56,
        (destroyed ? 0.6 : 0.64) * jitter,
        0.135
      );
      this.playHitBassBody(true);
    } else {
      this.playFilteredHitSample('hitmarker', false, 0.52, 0.65 * jitter, 0.085);
      this.playHitBassBody(false);
    }
  }

  public playReloadStart(): void {
    this.playSample('ui_click', 0.22, 0.78);
  }

  public playReloadComplete(): void {
    this.playSample('scan_lock', 0.26, 1.12, 0.22);
  }

  public playWeaponSwitch(): void {
    this.playSample('ui_click', 0.2, 1.18);
  }

  public playDryFire(): void {
    this.playSample('ui_hover', 0.2, 0.72);
  }

  public playAdsToggle(entering: boolean): void {
    this.playSample('ui_hover', 0.11, entering ? 1.35 : 0.92);
  }
}

export const marsFpsAudio = new MarsFpsAudioEngine();

import type * as THREE from 'three';

export type WeaponId = 'beam-rifle' | 'pulse-carbine' | 'rail-pistol';

export type FireMode = 'auto' | 'semi' | 'beam';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: string;
  fireMode: FireMode;
  rpm: number;
  magSize: number;
  reloadSec: number;
  adsFov: number;
  hipSpread: number;
  adsSpread: number;
  recoilKick: number;
  beamColor: string;
  accentColor: string;
  damage: number;
  range: number;
}

export type TargetKind = 'bullseye' | 'strafer' | 'drone';

export type Vec3Tuple = [number, number, number];

export interface TargetInstance {
  id: string;
  kind: TargetKind;
  position: Vec3Tuple;
  basePosition: Vec3Tuple;
  radius: number;
  hp: number;
  maxHp: number;
  active: boolean;
  respawnAt: number;
  phase: number;
  speed: number;
  points: number;
  strafeAmp?: number;
  laneDistance?: number;
  lastHitAt?: number;
}

export interface TargetMeshUserData {
  targetId: string;
  isBullseye: boolean;
  targetKind: TargetKind;
}

export interface HitResult {
  hit: boolean;
  targetId: string | null;
  isBullseye: boolean;
  destroyed: boolean;
  damage: number;
  pointsAwarded: number;
  hitPoint: Vec3Tuple;
  distance: number;
}

export interface BeamTracer {
  id: string;
  start: Vec3Tuple;
  end: Vec3Tuple;
  color: string;
  createdAt: number;
  duration: number;
  isHit: boolean;
  isBullseye: boolean;
}

export type GameMode = 'drill60' | 'practice';

export type GamePhase = 'ready' | 'playing' | 'paused' | 'finished';

export type HitmarkerKind = 'none' | 'hit' | 'crit';

export interface HudState {
  mode: GameMode;
  phase: GamePhase;
  weaponId: WeaponId;
  ammo: number;
  magSize: number;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  score: number;
  highScore: number;
  streak: number;
  bestStreak: number;
  shotsFired: number;
  shotsHit: number;
  bullseyeHits: number;
  targetsDestroyed: number;
  accuracy: number;
  timeLeftSec: number;
  hitmarker: HitmarkerKind;
  spreadPx: number;
  pointerLocked: boolean;
}

export interface WeaponLiveState {
  weaponId: WeaponId;
  isAds: boolean;
  isFiring: boolean;
  isReloading: boolean;
  reloadProgress: number;
  recoilOffset: number;
  swayX: number;
  swayY: number;
  muzzleFlash: number;
}

export interface FirstPersonWeaponProps {
  weaponLiveRef: React.RefObject<WeaponLiveState>;
  muzzleAnchorRef?: React.RefObject<THREE.Object3D | null>;
}

export interface HittableTargetMesh {
  targetIndex: number;
  mesh: THREE.Mesh;
}

export interface MarsBaseArenaProps {
  targets: TargetInstance[];
  targetsRef?: React.RefObject<TargetInstance[]>;
  targetGroupRef?: React.RefObject<THREE.Group | null>;
  hittableMeshesRef?: React.RefObject<HittableTargetMesh[]>;
  onTargetGroupReady?: (group: THREE.Group | null) => void;
}

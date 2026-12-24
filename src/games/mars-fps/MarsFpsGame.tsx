import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Crosshair, Play, RotateCcw, Shield, Target, Trophy, Zap } from 'lucide-react';
import type {
  GameMode,
  GamePhase,
  HittableTargetMesh,
  TargetInstance,
  TargetMeshUserData,
  WeaponId,
  WeaponLiveState,
} from './types';
import { FirstPersonWeapon, WEAPONS, WEAPON_ORDER } from './weapons';
import { BeamTracerPool, MarsBaseArena, type TracerPoolHandle } from './MarsBaseArena';
import {
  DEFAULT_HIP_FOV,
  DRILL_DURATION_SEC,
  PLAYER_BAY_BOUNDS,
  applyRecoilImpulse,
  applyTargetDamage,
  clamp,
  clampDt,
  computeAccuracy,
  computeCrosshairSpreadPx,
  computeSpreadRad,
  createInitialTargets,
  createRecoilState,
  getStreakMultiplier,
  loadHighScore,
  marsFpsAudio,
  resetRecoilState,
  saveHighScore,
  stepRecoilSpring,
  stepWeaponSway,
  updateTargets,
  type DamageOutcome,
  type RecoilClimbImpulse,
  type RecoilState,
  type SwayState,
} from './engine';

interface MarsFpsGameProps {
  isMuted: boolean;
}

interface CodHitmarkerHandle {
  trigger: (kind: 'hit' | 'crit', points: number, label: string) => void;
  reset: () => void;
}

const COD_TICK_ANGLES = [45, 135, 225, 315] as const;

const CANVAS_DPR: [number, number] = [1, 1.5];
const CANVAS_CAMERA = {
  fov: DEFAULT_HIP_FOV,
  near: 0.05,
  far: 260,
  position: [0, 1.65, 0] as [number, number, number],
};
const CANVAS_GL = {
  antialias: true,
  powerPreference: 'high-performance' as const,
};

/**
 * Imperative COD-style 4-tick hitmarker + floating score popup.
 * Zero React re-renders on hit, zero SVG drop-shadow filter over WebGL.
 */
const CodHitmarkerOverlay = React.memo(
  React.forwardRef<CodHitmarkerHandle>(function CodHitmarkerOverlay(_props, ref) {
    const markerRef = useRef<SVGSVGElement | null>(null);
    const scoreWrapRef = useRef<HTMLDivElement | null>(null);
    const pointsSpanRef = useRef<HTMLSpanElement | null>(null);
    const labelSpanRef = useRef<HTMLSpanElement | null>(null);
    const innerLinesRef = useRef<Array<SVGLineElement | null>>([]);
    const outlineLinesRef = useRef<Array<SVGLineElement | null>>([]);
    const critGroupsRef = useRef<Array<SVGGElement | null>>([]);
    const markerAnimRef = useRef<Animation | null>(null);
    const scoreAnimRef = useRef<Animation | null>(null);

    useEffect(() => {
      return () => {
        markerAnimRef.current?.cancel();
        scoreAnimRef.current?.cancel();
        markerAnimRef.current = null;
        scoreAnimRef.current = null;
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        trigger: (kind, points, label) => {
          const isCrit = kind === 'crit';
          const strokeColor = isCrit ? '#ff2e3b' : '#ffffff';
          const y2 = isCrit ? '-17.5' : '-15';
          const outlineW = isCrit ? '5.2' : '4.4';
          const innerW = isCrit ? '2.6' : '2.1';

          for (let i = 0; i < 4; i++) {
            const ol = outlineLinesRef.current[i];
            if (ol) {
              ol.setAttribute('y2', y2);
              ol.setAttribute('stroke-width', outlineW);
            }
            const il = innerLinesRef.current[i];
            if (il) {
              il.setAttribute('y2', y2);
              il.setAttribute('stroke', strokeColor);
              il.setAttribute('stroke-width', innerW);
            }
            const cg = critGroupsRef.current[i];
            if (cg) {
              cg.style.display = isCrit ? '' : 'none';
            }
          }

          const pointsEl = pointsSpanRef.current;
          if (pointsEl) {
            pointsEl.textContent = `+${points}`;
            pointsEl.className = isCrit
              ? 'font-lcars leading-none tracking-wider text-xl font-bold text-red-400'
              : 'font-lcars leading-none tracking-wider text-base font-bold text-white';
          }

          const labelEl = labelSpanRef.current;
          if (labelEl) {
            labelEl.textContent = label;
            labelEl.style.display = label ? '' : 'none';
            labelEl.className = isCrit
              ? 'font-mono text-[10px] font-bold tracking-[0.16em] text-amber-300'
              : 'font-mono text-[10px] font-bold tracking-[0.16em] text-cyan-200';
          }

          const markerEl = markerRef.current;
          if (markerEl && typeof markerEl.animate === 'function') {
            markerAnimRef.current?.cancel();
            markerEl.style.opacity = '1';
            markerAnimRef.current = markerEl.animate(
              [
                { transform: `scale(${isCrit ? 1.52 : 1.38})`, opacity: 1 },
                { transform: 'scale(0.94)', opacity: 1, offset: 0.24 },
                { transform: 'scale(1.0)', opacity: 0.95, offset: 0.58 },
                { transform: `scale(${isCrit ? 1.14 : 1.06})`, opacity: 0 },
              ],
              {
                duration: isCrit ? 210 : 145,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                fill: 'forwards',
              }
            );
          }

          const scoreEl = scoreWrapRef.current;
          if (scoreEl && typeof scoreEl.animate === 'function') {
            scoreAnimRef.current?.cancel();
            scoreEl.style.opacity = '1';
            scoreAnimRef.current = scoreEl.animate(
              [
                { transform: 'translate3d(0, 6px, 0) scale(0.88)', opacity: 0 },
                { transform: 'translate3d(0, -4px, 0) scale(1.04)', opacity: 1, offset: 0.16 },
                { transform: 'translate3d(0, -10px, 0) scale(1)', opacity: 0.96, offset: 0.65 },
                { transform: 'translate3d(0, -22px, 0) scale(0.96)', opacity: 0 },
              ],
              {
                duration: isCrit ? 620 : 440,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'forwards',
              }
            );
          }
        },
        reset: () => {
          markerAnimRef.current?.cancel();
          scoreAnimRef.current?.cancel();
          if (markerRef.current) markerRef.current.style.opacity = '0';
          if (scoreWrapRef.current) scoreWrapRef.current.style.opacity = '0';
        },
      }),
      []
    );

    return (
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {/* Iconic 4-diagonal-tick COD hitmarker with crisp dark outline (no CSS filter over WebGL) */}
        <svg
          ref={markerRef}
          width="56"
          height="56"
          viewBox="-28 -28 56 56"
          className="overflow-visible"
          style={{ opacity: 0, willChange: 'transform, opacity' }}
        >
          {COD_TICK_ANGLES.map((deg, idx) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <line
                ref={(el) => {
                  outlineLinesRef.current[idx] = el;
                }}
                x1="0"
                y1="-7"
                x2="0"
                y2="-15"
                stroke="#020617"
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              <line
                ref={(el) => {
                  innerLinesRef.current[idx] = el;
                }}
                x1="0"
                y1="-7"
                x2="0"
                y2="-15"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <g
                ref={(el) => {
                  critGroupsRef.current[idx] = el;
                }}
                style={{ display: 'none' }}
              >
                <line
                  x1="0"
                  y1="-20.5"
                  x2="0"
                  y2="-24.5"
                  stroke="#020617"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <line
                  x1="0"
                  y1="-20.5"
                  x2="0"
                  y2="-24.5"
                  stroke="#ff5c66"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              </g>
            </g>
          ))}
        </svg>

        {/* Crisp floating score popup cleanly offset beside reticle */}
        <div
          ref={scoreWrapRef}
          className="absolute flex items-baseline gap-1.5 whitespace-nowrap"
          style={{
            left: 'calc(50% + 28px)',
            top: 'calc(50% - 14px)',
            opacity: 0,
            willChange: 'transform, opacity',
            textShadow: '0 1px 4px rgba(2, 6, 23, 0.95)',
          }}
        >
          <span
            ref={pointsSpanRef}
            className="font-lcars text-base leading-none font-bold tracking-wider text-white"
          />
          <span
            ref={labelSpanRef}
            className="font-mono text-[10px] font-bold tracking-[0.16em] text-cyan-200"
            style={{ display: 'none' }}
          />
        </div>
      </div>
    );
  })
);

interface SimState {
  phase: GamePhase;
  mode: GameMode;
  weaponId: WeaponId;
  ammoByWeapon: Record<WeaponId, number>;
  isReloading: boolean;
  reloadElapsed: number;
  isFiring: boolean;
  semiConsumed: boolean;
  isAds: boolean;
  lastShotAtMs: number;
  score: number;
  highScore: number;
  highScoreDirty: boolean;
  streak: number;
  bestStreak: number;
  shotsFired: number;
  shotsHit: number;
  bullseyeHits: number;
  targetsDestroyed: number;
  timeLeftSec: number;
  yaw: number;
  pitch: number;
  playerX: number;
  playerZ: number;
  recoil: RecoilState;
  sway: SwayState;
  mouseDeltaX: number;
  mouseDeltaY: number;
  keys: Set<string>;
  pointerLocked: boolean;
  dryFireCooldownUntilMs: number;
}

function createInitialAmmo(): Record<WeaponId, number> {
  return {
    'beam-rifle': WEAPONS['beam-rifle'].magSize,
    'pulse-carbine': WEAPONS['pulse-carbine'].magSize,
    'rail-pistol': WEAPONS['rail-pistol'].magSize,
  };
}

function createInitialSim(mode: GameMode): SimState {
  return {
    phase: 'ready',
    mode,
    weaponId: 'beam-rifle',
    ammoByWeapon: createInitialAmmo(),
    isReloading: false,
    reloadElapsed: 0,
    isFiring: false,
    semiConsumed: false,
    isAds: false,
    lastShotAtMs: 0,
    score: 0,
    highScore: loadHighScore(mode),
    highScoreDirty: false,
    streak: 0,
    bestStreak: 0,
    shotsFired: 0,
    shotsHit: 0,
    bullseyeHits: 0,
    targetsDestroyed: 0,
    timeLeftSec: DRILL_DURATION_SEC,
    yaw: 0,
    pitch: 0,
    playerX: 0,
    playerZ: 0,
    recoil: createRecoilState(),
    sway: { x: 0, y: 0 },
    mouseDeltaX: 0,
    mouseDeltaY: 0,
    keys: new Set<string>(),
    pointerLocked: false,
    dryFireCooldownUntilMs: 0,
  };
}

function flushHighScore(sim: SimState): void {
  if (!sim.highScoreDirty) return;
  sim.highScore = saveHighScore(sim.score, sim.mode);
  sim.highScoreDirty = false;
}

interface UiSummaryState {
  phase: GamePhase;
  mode: GameMode;
  weaponId: WeaponId;
  score: number;
  highScore: number;
  accuracy: number;
  bullseyeHits: number;
  bestStreak: number;
}

function buildUiSummary(sim: SimState): UiSummaryState {
  return {
    phase: sim.phase,
    mode: sim.mode,
    weaponId: sim.weaponId,
    score: sim.score,
    highScore: sim.highScore,
    accuracy: computeAccuracy(sim.shotsFired, sim.shotsHit),
    bullseyeHits: sim.bullseyeHits,
    bestStreak: sim.bestStreak,
  };
}

interface LiveHudHandle {
  sync: (sim: SimState, isMoving: boolean) => void;
}

interface LiveGameplayHudProps {
  hitmarkerRef: React.RefObject<CodHitmarkerHandle | null>;
}

/**
 * Isolated, React.memo'd live gameplay HUD updated strictly via DOM refs.
 * Takes ONLY stable refs — mounts once and NEVER re-renders during gameplay,
 * so React can never clobber ref-managed DOM text/styles and Lucide icons never re-render!
 */
const LiveGameplayHud = React.memo(
  React.forwardRef<LiveHudHandle, LiveGameplayHudProps>(
    function LiveGameplayHud({ hitmarkerRef }, ref) {
      const adsVignetteRef = useRef<HTMLDivElement | null>(null);
      const adsDotRef = useRef<HTMLDivElement | null>(null);
      const hipCrosshairRef = useRef<HTMLDivElement | null>(null);
      const prongTopRef = useRef<HTMLDivElement | null>(null);
      const prongBottomRef = useRef<HTMLDivElement | null>(null);
      const prongLeftRef = useRef<HTMLDivElement | null>(null);
      const prongRightRef = useRef<HTMLDivElement | null>(null);

      const modeLabelRef = useRef<HTMLSpanElement | null>(null);
      const timerTextRef = useRef<HTMLSpanElement | null>(null);
      const bestTextRef = useRef<HTMLSpanElement | null>(null);
      const scoreTextRef = useRef<HTMLDivElement | null>(null);
      const streakTextRef = useRef<HTMLSpanElement | null>(null);
      const streakMultRef = useRef<HTMLSpanElement | null>(null);
      const accuracyTextRef = useRef<HTMLDivElement | null>(null);

      const weaponPillRefs = useRef<Array<HTMLDivElement | null>>([]);
      const weaponCatRef = useRef<HTMLDivElement | null>(null);
      const weaponNameRef = useRef<HTMLDivElement | null>(null);
      const weaponModeRef = useRef<HTMLSpanElement | null>(null);
      const cellStatusRef = useRef<HTMLDivElement | null>(null);
      const ammoTextRef = useRef<HTMLSpanElement | null>(null);
      const magSizeTextRef = useRef<HTMLSpanElement | null>(null);
      const reloadTrackRef = useRef<HTMLDivElement | null>(null);
      const reloadFillRef = useRef<HTMLDivElement | null>(null);

      // Cached previous DOM values to avoid redundant DOM writes & style invalidation
      const prevRef = useRef({
        weaponId: '' as WeaponId | '',
        adsVignette: false,
        showAdsDot: false,
        reloadingOpacity: false,
        spreadPx: -1,
        modeLabel: '',
        timerStr: '',
        lowTime: false,
        highScore: -1,
        score: -1,
        streak: -1,
        accuracyStr: '',
        cellStatus: '',
        ammoStr: '',
        ammoTone: '',
        magSize: -1,
        isReloading: false,
        reloadPct: -1,
      });

      useImperativeHandle(
        ref,
        () => ({
          sync: (sim, isMoving) => {
            const p = prevRef.current;
            const spec = WEAPONS[sim.weaponId];
            const isPlaying = sim.phase === 'playing';

            if (p.weaponId !== sim.weaponId) {
              p.weaponId = sim.weaponId;
              for (let i = 0; i < WEAPON_ORDER.length; i++) {
                const pill = weaponPillRefs.current[i];
                if (!pill) continue;
                const active = WEAPON_ORDER[i] === sim.weaponId;
                pill.className = active
                  ? 'rounded-md border px-2 py-0.5 font-mono text-[10px] tracking-wider transition border-amber-300/80 bg-amber-400/20 text-amber-200 shadow-[0_0_12px_rgba(255,159,28,0.25)]'
                  : 'rounded-md border px-2 py-0.5 font-mono text-[10px] tracking-wider transition border-cyan-400/25 bg-slate-950/75 text-cyan-300/60';
              }
              if (weaponCatRef.current) weaponCatRef.current.textContent = spec.category;
              if (weaponNameRef.current) weaponNameRef.current.textContent = spec.name;
              if (weaponModeRef.current) {
                weaponModeRef.current.textContent = spec.fireMode;
                weaponModeRef.current.style.borderColor = `${spec.beamColor}88`;
                weaponModeRef.current.style.color = spec.beamColor;
              }
            }

            const showVignette = sim.isAds && isPlaying;
            if (p.adsVignette !== showVignette) {
              p.adsVignette = showVignette;
              if (adsVignetteRef.current) {
                adsVignetteRef.current.style.opacity = showVignette ? '0.35' : '0';
              }
            }

            const showAdsDot = sim.isAds && !sim.isReloading && isPlaying;
            if (p.showAdsDot !== showAdsDot) {
              p.showAdsDot = showAdsDot;
              if (adsDotRef.current) {
                adsDotRef.current.style.display = showAdsDot ? 'block' : 'none';
              }
              if (hipCrosshairRef.current) {
                hipCrosshairRef.current.style.display = showAdsDot ? 'none' : 'block';
              }
            }

            if (!showAdsDot) {
              if (p.reloadingOpacity !== sim.isReloading) {
                p.reloadingOpacity = sim.isReloading;
                if (hipCrosshairRef.current) {
                  hipCrosshairRef.current.style.opacity = sim.isReloading ? '0.25' : '0.9';
                }
              }

              const spreadRad = computeSpreadRad(spec, sim.isAds, isMoving, sim.recoil.offset);
              const spreadPx = computeCrosshairSpreadPx(spreadRad, sim.isAds);
              if (p.spreadPx !== spreadPx) {
                p.spreadPx = spreadPx;
                if (prongTopRef.current) {
                  prongTopRef.current.style.transform = `translate3d(-50%, ${-spreadPx}px, 0)`;
                }
                if (prongBottomRef.current) {
                  prongBottomRef.current.style.transform = `translate3d(-50%, ${spreadPx}px, 0)`;
                }
                if (prongLeftRef.current) {
                  prongLeftRef.current.style.transform = `translate3d(${-spreadPx}px, -50%, 0)`;
                }
                if (prongRightRef.current) {
                  prongRightRef.current.style.transform = `translate3d(${spreadPx}px, -50%, 0)`;
                }
              }
            }

            const modeLabel =
              sim.mode === 'drill60' ? '60S RANGE DRILL' : 'ENDLESS PRACTICE';
            if (p.modeLabel !== modeLabel) {
              p.modeLabel = modeLabel;
              if (modeLabelRef.current) modeLabelRef.current.textContent = modeLabel;
            }

            const timeLeft = Math.max(0, sim.timeLeftSec);
            const timerStr =
              sim.mode === 'drill60' ? `${timeLeft.toFixed(1)}S` : 'FREE FIRE';
            if (p.timerStr !== timerStr) {
              p.timerStr = timerStr;
              if (timerTextRef.current) timerTextRef.current.textContent = timerStr;
            }

            const lowTime = sim.mode === 'drill60' && timeLeft <= 10;
            if (p.lowTime !== lowTime) {
              p.lowTime = lowTime;
              if (timerTextRef.current) {
                timerTextRef.current.className = lowTime
                  ? 'font-lcars text-3xl leading-none tracking-wider animate-pulse text-red-400'
                  : 'font-lcars text-3xl leading-none tracking-wider text-cyan-50 holo-glow-cyan';
              }
            }

            if (p.highScore !== sim.highScore) {
              p.highScore = sim.highScore;
              if (bestTextRef.current) {
                bestTextRef.current.textContent = `BEST ${sim.highScore.toLocaleString()}`;
              }
            }

            if (p.score !== sim.score) {
              p.score = sim.score;
              if (scoreTextRef.current) {
                scoreTextRef.current.textContent = sim.score.toLocaleString();
              }
            }

            if (p.streak !== sim.streak) {
              p.streak = sim.streak;
              if (streakTextRef.current) {
                streakTextRef.current.textContent = String(sim.streak);
              }
              if (streakMultRef.current) {
                streakMultRef.current.textContent = `x${getStreakMultiplier(sim.streak).toFixed(1)}`;
              }
            }

            const accStr = `${computeAccuracy(sim.shotsFired, sim.shotsHit).toFixed(1)}%`;
            if (p.accuracyStr !== accStr) {
              p.accuracyStr = accStr;
              if (accuracyTextRef.current) {
                accuracyTextRef.current.textContent = accStr;
              }
            }

            const cellStatus = sim.isReloading
              ? 'RECHARGING CELL...'
              : sim.isAds
                ? 'OPTIC LOCKED'
                : 'ENERGY CELL';
            if (p.cellStatus !== cellStatus) {
              p.cellStatus = cellStatus;
              if (cellStatusRef.current) cellStatusRef.current.textContent = cellStatus;
            }

            const ammo = sim.ammoByWeapon[sim.weaponId];
            const ammoStr = String(ammo).padStart(2, '0');
            if (p.ammoStr !== ammoStr) {
              p.ammoStr = ammoStr;
              if (ammoTextRef.current) ammoTextRef.current.textContent = ammoStr;
            }

            const lowAmmo = ammo <= Math.ceil(spec.magSize * 0.25);
            const ammoTone = sim.isReloading ? 'reload' : lowAmmo ? 'low' : 'normal';
            if (p.ammoTone !== ammoTone) {
              p.ammoTone = ammoTone;
              if (ammoTextRef.current) {
                ammoTextRef.current.className =
                  ammoTone === 'reload'
                    ? 'text-3xl text-amber-300'
                    : ammoTone === 'low'
                      ? 'text-3xl animate-pulse text-red-400'
                      : 'text-3xl text-cyan-50 holo-glow-cyan';
              }
            }

            if (p.magSize !== spec.magSize) {
              p.magSize = spec.magSize;
              if (magSizeTextRef.current) {
                magSizeTextRef.current.textContent = `/ ${spec.magSize}`;
              }
            }

            if (p.isReloading !== sim.isReloading) {
              p.isReloading = sim.isReloading;
              if (reloadTrackRef.current) {
                reloadTrackRef.current.style.display = sim.isReloading ? 'block' : 'none';
              }
            }

            if (sim.isReloading) {
              const pct = Math.round(clamp(sim.reloadElapsed / spec.reloadSec, 0, 1) * 100);
              if (p.reloadPct !== pct) {
                p.reloadPct = pct;
                if (reloadFillRef.current) {
                  reloadFillRef.current.style.transform = `scaleX(${pct / 100})`;
                }
              }
            } else if (p.reloadPct !== 0) {
              p.reloadPct = 0;
              if (reloadFillRef.current) {
                reloadFillRef.current.style.transform = 'scaleX(0)';
              }
            }
          },
        }),
        []
      );

      return (
        <>
          {/* Subtle ADS Optic Vignette */}
          <div
            ref={adsVignetteRef}
            className="pointer-events-none absolute inset-0 transition-opacity duration-150"
            style={{
              opacity: 0,
              background:
                'radial-gradient(circle at center, transparent 48%, rgba(3, 7, 18, 0.8) 100%)',
            }}
          />

          {/* Hip-Fire Crosshair vs Single Pinpoint ADS Red Dot (mutually exclusive) + Hitmarker */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {/* Single small crisp pinpoint red dot while ADS (zero duplicate dots/rings/brackets) */}
            <div
              ref={adsDotRef}
              className="h-1 w-1 rounded-full"
              style={{
                display: 'none',
                backgroundColor: '#ff2e3b',
                boxShadow: '0 0 5px rgba(255, 46, 59, 0.9)',
              }}
            />

            {/* Clean hip-fire crosshair with GPU-composited translate3d prongs */}
            <div
              ref={hipCrosshairRef}
              className="relative transition-opacity duration-100"
              style={{ opacity: 0.9 }}
            >
              {/* Center dot */}
              <div className="h-1 w-1 rounded-full bg-white/95 shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
              {/* Top prong */}
              <div
                ref={prongTopRef}
                className="absolute bottom-1/2 left-1/2 h-2 w-[2px] rounded-full bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.85)]"
                style={{ transform: 'translate3d(-50%, -16px, 0)' }}
              />
              {/* Bottom prong */}
              <div
                ref={prongBottomRef}
                className="absolute top-1/2 left-1/2 h-2 w-[2px] rounded-full bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.85)]"
                style={{ transform: 'translate3d(-50%, 16px, 0)' }}
              />
              {/* Left prong */}
              <div
                ref={prongLeftRef}
                className="absolute top-1/2 right-1/2 h-[2px] w-2 rounded-full bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.85)]"
                style={{ transform: 'translate3d(-16px, -50%, 0)' }}
              />
              {/* Right prong */}
              <div
                ref={prongRightRef}
                className="absolute top-1/2 left-1/2 h-[2px] w-2 rounded-full bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.85)]"
                style={{ transform: 'translate3d(16px, -50%, 0)' }}
              />
            </div>

            {/* Authentic COD-style animated 4-tick Hitmarker + floating score popup */}
            <CodHitmarkerOverlay ref={hitmarkerRef} />
          </div>

          {/* Top-Left HUD: Mode, Timer & High Score (zero backdrop-blur) */}
          <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-2 sm:top-4 sm:left-4">
            <div className="fps-hud-panel rounded-xl px-3.5 py-2">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-cyan-300/80">
                <Target className="h-3 w-3 text-amber-300" />
                <span ref={modeLabelRef} />
              </div>
              <div className="mt-0.5 flex items-baseline gap-3">
                <span
                  ref={timerTextRef}
                  className="font-lcars text-3xl leading-none tracking-wider text-cyan-50 holo-glow-cyan"
                />
                <span ref={bestTextRef} className="font-mono text-[11px] text-amber-300/90" />
              </div>
            </div>
          </div>

          {/* Top-Right HUD: Score, Streak & Accuracy */}
          <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-stretch gap-2 sm:top-4 sm:right-4">
            <div className="fps-hud-panel-amber rounded-xl px-3.5 py-2 text-right">
              <div className="font-mono text-[10px] tracking-[0.2em] text-amber-300/85">
                SCORE
              </div>
              <div
                ref={scoreTextRef}
                className="font-lcars text-3xl leading-none tracking-wider text-amber-200 holo-glow-amber"
              />
            </div>

            <div className="fps-hud-panel hidden rounded-xl px-3 py-2 text-right sm:block">
              <div className="font-mono text-[10px] tracking-[0.18em] text-cyan-300/80">
                STREAK
              </div>
              <div className="mt-0.5 flex items-baseline justify-end gap-1.5">
                <span ref={streakTextRef} className="font-lcars text-2xl leading-none text-cyan-100" />
                <span ref={streakMultRef} className="font-mono text-[10px] text-amber-300" />
              </div>
            </div>

            <div className="fps-hud-panel hidden rounded-xl px-3 py-2 text-right md:block">
              <div className="font-mono text-[10px] tracking-[0.18em] text-cyan-300/80">
                ACCURACY
              </div>
              <div
                ref={accuracyTextRef}
                className="font-lcars mt-0.5 text-2xl leading-none text-cyan-100"
              />
            </div>
          </div>

          {/* Bottom-Left HUD: Tactical Keybinds */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:bottom-4 sm:left-4 md:block">
            <div className="fps-hud-panel rounded-xl px-3 py-2 font-mono text-[10px] tracking-wider text-cyan-200/85">
              <span className="text-amber-300">WASD</span> MOVE ·{' '}
              <span className="text-amber-300">LMB</span> FIRE ·{' '}
              <span className="text-amber-300">RMB</span> ADS ·{' '}
              <span className="text-amber-300">R</span> RELOAD ·{' '}
              <span className="text-amber-300">1-3 / SCROLL</span> WEAPON ·{' '}
              <span className="text-amber-300">ESC</span> PAUSE
            </div>
          </div>

          {/* Bottom-Right HUD: Weapon Loadout & Ammo Counter */}
          <div className="pointer-events-none absolute right-3 bottom-3 z-10 flex flex-col items-end gap-2 sm:right-4 sm:bottom-4">
            <div className="flex items-center gap-1.5">
              {WEAPON_ORDER.map((id, idx) => {
                const spec = WEAPONS[id];
                return (
                  <div
                    key={id}
                    ref={(el) => {
                      weaponPillRefs.current[idx] = el;
                    }}
                    className="rounded-md border border-cyan-400/25 bg-slate-950/75 px-2 py-0.5 font-mono text-[10px] tracking-wider text-cyan-300/60 transition"
                  >
                    [{idx + 1}] {spec.shortName}
                  </div>
                );
              })}
            </div>

            <div className="fps-hud-panel min-w-[230px] rounded-xl px-4 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div
                    ref={weaponCatRef}
                    className="font-mono text-[10px] tracking-[0.18em] text-cyan-300/75"
                  />
                  <div
                    ref={weaponNameRef}
                    className="font-lcars text-lg leading-tight tracking-wider text-white"
                  />
                </div>
                <span
                  ref={weaponModeRef}
                  className="rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase"
                />
              </div>

              <div className="mt-2 flex items-end justify-between border-t border-cyan-400/20 pt-2">
                <div
                  ref={cellStatusRef}
                  className="font-mono text-[10px] tracking-widest text-cyan-300/80"
                />
                <div className="flex items-baseline gap-1 font-lcars leading-none">
                  <span
                    ref={ammoTextRef}
                    className="text-3xl text-cyan-50 holo-glow-cyan"
                  />
                  <span ref={magSizeTextRef} className="font-mono text-xs text-cyan-300/65" />
                </div>
              </div>

              {/* Reload progress bar (GPU-composited scaleX, zero layout reflow) */}
              <div
                ref={reloadTrackRef}
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90"
                style={{ display: 'none' }}
              >
                <div
                  ref={reloadFillRef}
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-cyan-300"
                  style={{ transform: 'scaleX(0)', willChange: 'transform' }}
                />
              </div>
            </div>
          </div>
        </>
      );
    }
  )
);

interface FpsSceneProps {
  simRef: React.RefObject<SimState>;
  targetsRef: React.RefObject<TargetInstance[]>;
  initialTargets: TargetInstance[];
  tracerPoolRef: React.RefObject<TracerPoolHandle | null>;
  hudDomRef: React.RefObject<LiveHudHandle | null>;
  hitmarkerRef: React.RefObject<CodHitmarkerHandle | null>;
  onDrillFinished: () => void;
}

function FpsScene({
  simRef,
  targetsRef,
  initialTargets,
  tracerPoolRef,
  hudDomRef,
  hitmarkerRef,
  onDrillFinished,
}: FpsSceneProps) {
  const { camera } = useThree();
  const targetGroupRef = useRef<THREE.Group | null>(null);
  const hittableMeshesRef = useRef<HittableTargetMesh[]>([]);
  const muzzleAnchorRef = useRef<THREE.Object3D | null>(null);

  // Imperative live weapon state ref (replaces 60Hz React WeaponViewmodelBridge)
  const weaponLiveRef = useRef<WeaponLiveState>({
    weaponId: 'beam-rifle',
    isAds: false,
    isFiring: false,
    isReloading: false,
    reloadProgress: 0,
    recoilOffset: 0,
    swayX: 0,
    swayY: 0,
    muzzleFlash: 0,
  });

  // Pre-allocated scratch math & raycast containers (zero GC in useFrame)
  const eulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const raycasterRef = useRef(new THREE.Raycaster());
  const rayOriginRef = useRef(new THREE.Vector3());
  const rayDirRef = useRef(new THREE.Vector3());
  const muzzlePosRef = useRef(new THREE.Vector3());
  const rightVecRef = useRef(new THREE.Vector3());
  const upVecRef = useRef(new THREE.Vector3());
  const activeMeshesScratchRef = useRef<THREE.Mesh[]>([]);
  const damageOutcomeScratchRef = useRef<DamageOutcome>({
    applied: false,
    effectiveDamage: 0,
    destroyed: false,
    pointsAwarded: 0,
  });
  const recoilClimbScratchRef = useRef<RecoilClimbImpulse>({
    climbPitch: 0,
    climbYaw: 0,
  });
  const baseFovRef = useRef(DEFAULT_HIP_FOV);
  const lastHudSyncRef = useRef(0);

  // O(1) targetId -> index lookup map
  const targetIndexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < initialTargets.length; i++) {
      map.set(initialTargets[i].id, i);
    }
    return map;
  }, [initialTargets]);

  useEffect(() => {
    camera.position.set(0, PLAYER_BAY_BOUNDS.eyeHeight, 0);
    camera.rotation.set(0, 0, 0);
  }, [camera]);

  useFrame((state, rawDelta) => {
    const dt = clampDt(rawDelta);
    const sim = simRef.current;
    const targets = targetsRef.current;
    if (!sim || !targets) return;

    const nowMs = performance.now();
    const elapsedSec = state.clock.elapsedTime;
    const spec = WEAPONS[sim.weaponId];
    let forceHudSync = false;
    let isMoving = false;

    // Update range targets in place
    if (sim.phase === 'playing' || sim.phase === 'ready') {
      updateTargets(targets, elapsedSec, nowMs);
    }

    if (sim.phase === 'playing') {
      // Drill countdown
      if (sim.mode === 'drill60') {
        sim.timeLeftSec = Math.max(0, sim.timeLeftSec - dt);
        if (sim.timeLeftSec <= 0) {
          sim.phase = 'finished';
          sim.isFiring = false;
          sim.isAds = false;
          sim.keys.clear();
          sim.highScore = saveHighScore(sim.score, sim.mode);
          sim.highScoreDirty = false;
          hudDomRef.current?.sync(sim, false);
          onDrillFinished();
          return;
        }
      }

      // WASD movement clamped inside Mars firing bay (allocation-free)
      const moveFwd =
        (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0) -
        (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0);
      const moveRight =
        (sim.keys.has('KeyD') || sim.keys.has('ArrowRight') ? 1 : 0) -
        (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft') ? 1 : 0);

      isMoving = moveFwd !== 0 || moveRight !== 0;
      if (isMoving) {
        const speed = sim.isAds ? 2.4 : 4.2;
        const len = Math.hypot(moveFwd, moveRight) || 1;
        const nf = moveFwd / len;
        const nr = moveRight / len;
        const sinY = Math.sin(sim.yaw);
        const cosY = Math.cos(sim.yaw);

        const dx = (-sinY * nf + cosY * nr) * speed * dt;
        const dz = (-cosY * nf - sinY * nr) * speed * dt;
        sim.playerX = clamp(sim.playerX + dx, PLAYER_BAY_BOUNDS.minX, PLAYER_BAY_BOUNDS.maxX);
        sim.playerZ = clamp(sim.playerZ + dz, PLAYER_BAY_BOUNDS.minZ, PLAYER_BAY_BOUNDS.maxZ);
      }

      // Reload progression
      if (sim.isReloading) {
        sim.isAds = false;
        sim.reloadElapsed += dt;
        if (sim.reloadElapsed >= spec.reloadSec) {
          sim.isReloading = false;
          sim.reloadElapsed = 0;
          sim.ammoByWeapon[sim.weaponId] = spec.magSize;
          marsFpsAudio.playReloadComplete();
          forceHudSync = true;
        }
      }

      // Weapon sway (mutates sim.sway in place, zero allocation)
      stepWeaponSway(
        sim.sway,
        sim.mouseDeltaX,
        sim.mouseDeltaY,
        moveRight,
        isMoving,
        elapsedSec,
        sim.isAds,
        dt
      );
      sim.mouseDeltaX = 0;
      sim.mouseDeltaY = 0;

      // Recoil spring recovery
      stepRecoilSpring(sim.recoil, dt);

      // Update camera transform before firing raycast so shot aligns with crosshair
      camera.position.set(sim.playerX, PLAYER_BAY_BOUNDS.eyeHeight, sim.playerZ);
      eulerRef.current.set(
        clamp(sim.pitch + sim.recoil.pitchKick, -1.35, 1.35),
        sim.yaw + sim.recoil.yawKick,
        sim.recoil.rollKick,
        'YXZ'
      );
      camera.quaternion.setFromEuler(eulerRef.current);
      camera.updateMatrixWorld();

      // Smooth ADS FOV zoom + instant COD screen-punch FOV kick
      if (camera instanceof THREE.PerspectiveCamera) {
        const targetBaseFov =
          sim.isAds && !sim.isReloading ? spec.adsFov : DEFAULT_HIP_FOV;
        baseFovRef.current = THREE.MathUtils.lerp(
          baseFovRef.current,
          targetBaseFov,
          1 - Math.exp(-16 * dt)
        );
        const desiredFov = baseFovRef.current + sim.recoil.fovKick;
        if (Math.abs(desiredFov - camera.fov) > 0.015) {
          camera.fov = desiredFov;
          camera.updateProjectionMatrix();
        }
      }

      // Firing logic
      if (sim.isFiring && !sim.isReloading) {
        const intervalMs = 60_000 / spec.rpm;
        const canFireSemi = spec.fireMode !== 'semi' || !sim.semiConsumed;

        if (canFireSemi && nowMs - sim.lastShotAtMs >= intervalMs) {
          const currentAmmo = sim.ammoByWeapon[sim.weaponId];
          if (currentAmmo <= 0) {
            if (nowMs >= sim.dryFireCooldownUntilMs) {
              marsFpsAudio.playDryFire();
              sim.dryFireCooldownUntilMs = nowMs + 320;
              sim.isReloading = true;
              sim.reloadElapsed = 0;
              sim.isAds = false;
              marsFpsAudio.playReloadStart();
              forceHudSync = true;
            }
          } else {
            sim.ammoByWeapon[sim.weaponId] = Math.max(0, currentAmmo - 1);
            sim.lastShotAtMs = nowMs;
            sim.shotsFired += 1;
            if (spec.fireMode === 'semi') {
              sim.semiConsumed = true;
            }

            // Compute spread ray from camera center
            const spreadRad = computeSpreadRad(spec, sim.isAds, isMoving, sim.recoil.offset);
            const spreadAngle = Math.random() * Math.PI * 2;
            const spreadMag = Math.random() * spreadRad;

            camera.getWorldPosition(rayOriginRef.current);
            camera.getWorldDirection(rayDirRef.current);
            rightVecRef.current.set(1, 0, 0).applyQuaternion(camera.quaternion);
            upVecRef.current.set(0, 1, 0).applyQuaternion(camera.quaternion);

            rayDirRef.current
              .addScaledVector(rightVecRef.current, Math.cos(spreadAngle) * spreadMag)
              .addScaledVector(upVecRef.current, Math.sin(spreadAngle) * spreadMag)
              .normalize();

            raycasterRef.current.set(rayOriginRef.current, rayDirRef.current);
            raycasterRef.current.far = spec.range;

            let hitX = rayOriginRef.current.x + rayDirRef.current.x * spec.range;
            let hitY = rayOriginRef.current.y + rayDirRef.current.y * spec.range;
            let hitZ = rayOriginRef.current.z + rayDirRef.current.z * spec.range;
            let didHit = false;
            let didBullseye = false;

            // Non-recursive raycast strictly against active/alive hittable target meshes (no stands, no ghost hits)
            const cachedHittables = hittableMeshesRef.current;
            const activeMeshes = activeMeshesScratchRef.current;
            activeMeshes.length = 0;

            for (let i = 0; i < cachedHittables.length; i++) {
              const entry = cachedHittables[i];
              const tObj = targets[entry.targetIndex];
              if (tObj && tObj.active && tObj.hp > 0 && entry.mesh.parent?.visible) {
                activeMeshes.push(entry.mesh);
              }
            }

            if (activeMeshes.length > 0) {
              const intersections = raycasterRef.current.intersectObjects(activeMeshes, false);

              for (let i = 0; i < intersections.length; i++) {
                const hit = intersections[i];
                const ud = hit.object.userData as TargetMeshUserData | undefined;
                if (!ud || typeof ud.targetId !== 'string') continue;

                const tIdx = targetIndexById.get(ud.targetId);
                if (tIdx === undefined) continue;
                const targetObj = targets[tIdx];
                if (!targetObj || !targetObj.active || targetObj.hp <= 0) continue;

                const isBullseye = Boolean(ud.isBullseye);
                const outcome = applyTargetDamage(
                  targetObj,
                  spec.damage,
                  isBullseye,
                  sim.streak,
                  nowMs,
                  damageOutcomeScratchRef.current
                );

                if (outcome.applied) {
                  didHit = true;
                  didBullseye = isBullseye;
                  hitX = hit.point.x;
                  hitY = hit.point.y;
                  hitZ = hit.point.z;

                  sim.shotsHit += 1;
                  sim.streak += 1;
                  if (sim.streak > sim.bestStreak) {
                    sim.bestStreak = sim.streak;
                  }
                  if (isBullseye) {
                    sim.bullseyeHits += 1;
                  }
                  if (outcome.destroyed) {
                    sim.targetsDestroyed += 1;
                  }
                  sim.score += outcome.pointsAwarded;
                  // Update highScore in memory (no synchronous localStorage I/O in useFrame!)
                  if (sim.score > sim.highScore) {
                    sim.highScore = sim.score;
                    sim.highScoreDirty = true;
                  }

                  const isCrit = isBullseye || outcome.destroyed;
                  marsFpsAudio.playHitmarker(isBullseye, outcome.destroyed);

                  const hitLabel =
                    isBullseye && outcome.destroyed
                      ? 'BULLSEYE KILL'
                      : isBullseye
                        ? 'BULLSEYE'
                        : outcome.destroyed
                          ? 'TARGET DOWN'
                          : '';
                  hitmarkerRef.current?.trigger(
                    isCrit ? 'crit' : 'hit',
                    outcome.pointsAwarded,
                    hitLabel
                  );
                  break;
                }
              }
            }

            if (!didHit) {
              sim.streak = 0;
            }

            // Spawn pooled muzzle-to-impact energy beam tracer imperatively (zero React state / GC)
            let startX: number;
            let startY: number;
            let startZ: number;
            if (muzzleAnchorRef.current) {
              muzzleAnchorRef.current.getWorldPosition(muzzlePosRef.current);
              startX = muzzlePosRef.current.x;
              startY = muzzlePosRef.current.y;
              startZ = muzzlePosRef.current.z;
            } else {
              startX = rayOriginRef.current.x + rightVecRef.current.x * 0.16;
              startY = rayOriginRef.current.y - 0.12;
              startZ = rayOriginRef.current.z + rayDirRef.current.z * 0.5;
            }

            tracerPoolRef.current?.spawn(
              startX,
              startY,
              startZ,
              hitX,
              hitY,
              hitZ,
              spec.beamColor,
              spec.fireMode === 'beam' ? 110 : 90,
              didHit,
              didBullseye,
              nowMs
            );

            // Camera + aim climb recoil + viewmodel kick + Audio
            const climb = applyRecoilImpulse(
              sim.recoil,
              spec.recoilKick,
              sim.isAds,
              sim.weaponId,
              recoilClimbScratchRef.current
            );
            sim.pitch = clamp(sim.pitch + climb.climbPitch, -1.25, 1.25);
            sim.yaw += climb.climbYaw;
            marsFpsAudio.playWeaponFire(sim.weaponId);

            // Auto-reload when magazine hits 0
            if (sim.ammoByWeapon[sim.weaponId] === 0) {
              sim.isReloading = true;
              sim.reloadElapsed = 0;
              sim.isAds = false;
              marsFpsAudio.playReloadStart();
            }

            forceHudSync = true;
          }
        }
      }
    } else {
      // Smoothly return camera to neutral hip FOV when not playing
      stepRecoilSpring(sim.recoil, dt);
      camera.position.set(sim.playerX, PLAYER_BAY_BOUNDS.eyeHeight, sim.playerZ);
      eulerRef.current.set(clamp(sim.pitch, -1.35, 1.35), sim.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(eulerRef.current);
      if (camera instanceof THREE.PerspectiveCamera) {
        baseFovRef.current = THREE.MathUtils.lerp(
          baseFovRef.current,
          DEFAULT_HIP_FOV,
          1 - Math.exp(-10 * dt)
        );
        if (Math.abs(baseFovRef.current - camera.fov) > 0.02) {
          camera.fov = baseFovRef.current;
          camera.updateProjectionMatrix();
        }
      }
    }

    // Write live weapon animation state directly into ref (zero React setState)
    const wLive = weaponLiveRef.current;
    wLive.weaponId = sim.weaponId;
    wLive.isAds = sim.isAds && !sim.isReloading && sim.phase === 'playing';
    wLive.isFiring = sim.isFiring && !sim.isReloading && sim.phase === 'playing';
    wLive.isReloading = sim.isReloading;
    wLive.reloadProgress = sim.isReloading
      ? clamp(sim.reloadElapsed / spec.reloadSec, 0, 1)
      : 0;
    wLive.recoilOffset = sim.recoil.offset;
    wLive.swayX = sim.sway.x;
    wLive.swayY = sim.sway.y;
    wLive.muzzleFlash = sim.recoil.muzzleFlash;

    // Direct DOM HUD sync (~20Hz or immediate on combat events, zero React renders)
    if (forceHudSync || nowMs - lastHudSyncRef.current >= 50) {
      lastHudSyncRef.current = nowMs;
      hudDomRef.current?.sync(sim, isMoving);
    }
  });

  return (
    <>
      <MarsBaseArena
        targets={initialTargets}
        targetsRef={targetsRef}
        targetGroupRef={targetGroupRef}
        hittableMeshesRef={hittableMeshesRef}
      />
      <BeamTracerPool poolRef={tracerPoolRef} />
      <FirstPersonWeapon
        weaponLiveRef={weaponLiveRef}
        muzzleAnchorRef={muzzleAnchorRef}
      />
    </>
  );
}

/**
 * Memoized <Canvas> stage with module-level constant props and NO unused shadows pipeline.
 * Completely isolated from HUD / overlay React state updates.
 */
const FpsCanvasStage = React.memo(function FpsCanvasStage(props: FpsSceneProps) {
  return (
    <Canvas dpr={CANVAS_DPR} camera={CANVAS_CAMERA} gl={CANVAS_GL}>
      <FpsScene {...props} />
    </Canvas>
  );
});

export function MarsFpsGame({ isMuted }: MarsFpsGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<SimState>(createInitialSim('drill60'));
  const initialTargets = useMemo(() => createInitialTargets(), []);
  const targetsRef = useRef<TargetInstance[]>(initialTargets);
  const tracerPoolRef = useRef<TracerPoolHandle | null>(null);
  const hudDomRef = useRef<LiveHudHandle | null>(null);
  const hitmarkerRef = useRef<CodHitmarkerHandle | null>(null);

  // Only discrete UI phase / mode / weapon / debrief summary lives in React state
  const [ui, setUi] = useState<UiSummaryState>(() => buildUiSummary(simRef.current));
  const [newHighScoreBanner, setNewHighScoreBanner] = useState(false);

  // Initial DOM HUD sync on mount
  useEffect(() => {
    hudDomRef.current?.sync(simRef.current, false);
  }, []);

  // Keep FPS audio engine mute state synced with portfolio mute toggle
  useEffect(() => {
    marsFpsAudio.setMuted(isMuted);
  }, [isMuted]);

  const clearInputs = useCallback(() => {
    const sim = simRef.current;
    sim.keys.clear();
    sim.isFiring = false;
    sim.semiConsumed = false;
    sim.isAds = false;
    sim.mouseDeltaX = 0;
    sim.mouseDeltaY = 0;
    resetRecoilState(sim.recoil);
  }, []);

  const requestLock = useCallback(() => {
    const el = containerRef.current;
    if (!el || typeof el.requestPointerLock !== 'function') return;
    try {
      const res = el.requestPointerLock() as unknown;
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in headless or restricted environments
    }
  }, []);

  const safeExitLock = useCallback(() => {
    try {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }, []);

  const selectWeapon = useCallback((nextId: WeaponId) => {
    const sim = simRef.current;
    if (sim.weaponId === nextId) return;
    sim.weaponId = nextId;
    sim.isReloading = false;
    sim.reloadElapsed = 0;
    sim.semiConsumed = false;
    marsFpsAudio.playWeaponSwitch();
    hudDomRef.current?.sync(sim, false);
    if (sim.phase !== 'playing') {
      setUi((prev) => (prev.weaponId === nextId ? prev : { ...prev, weaponId: nextId }));
    }
  }, []);

  const triggerReload = useCallback(() => {
    const sim = simRef.current;
    const spec = WEAPONS[sim.weaponId];
    if (sim.isReloading) return;
    if (sim.ammoByWeapon[sim.weaponId] >= spec.magSize) return;
    sim.isReloading = true;
    sim.reloadElapsed = 0;
    sim.isAds = false;
    marsFpsAudio.playReloadStart();
    hudDomRef.current?.sync(sim, false);
  }, []);

  const startNewRun = useCallback(
    (modeOverride?: GameMode, shouldLock = true) => {
      const sim = simRef.current;
      flushHighScore(sim);
      const nextMode = modeOverride ?? sim.mode;
      const prevWeapon = sim.weaponId;
      const fresh = createInitialSim(nextMode);
      fresh.weaponId = prevWeapon;
      fresh.phase = 'playing';
      fresh.pointerLocked =
        typeof document !== 'undefined' &&
        document.pointerLockElement === containerRef.current;

      simRef.current = fresh;
      targetsRef.current = createInitialTargets();
      tracerPoolRef.current?.clear();
      hitmarkerRef.current?.reset();
      setNewHighScoreBanner(false);
      hudDomRef.current?.sync(fresh, false);
      setUi(buildUiSummary(fresh));

      if (shouldLock) {
        requestLock();
      }
    },
    [requestLock]
  );

  const resumeRun = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase === 'finished') {
      startNewRun(sim.mode, true);
      return;
    }
    sim.phase = 'playing';
    hudDomRef.current?.sync(sim, false);
    setUi(buildUiSummary(sim));
    requestLock();
  }, [requestLock, startNewRun]);

  const handleModeSelect = useCallback((nextMode: GameMode) => {
    const sim = simRef.current;
    if (nextMode === sim.mode) return;
    flushHighScore(sim);

    if (sim.phase === 'paused') {
      const prevWeapon = sim.weaponId;
      const fresh = createInitialSim(nextMode);
      fresh.weaponId = prevWeapon;
      simRef.current = fresh;
      targetsRef.current = createInitialTargets();
      tracerPoolRef.current?.clear();
      hitmarkerRef.current?.reset();
      setNewHighScoreBanner(false);
      hudDomRef.current?.sync(fresh, false);
      setUi(buildUiSummary(fresh));
      return;
    }

    sim.mode = nextMode;
    sim.highScore = loadHighScore(nextMode);
    sim.highScoreDirty = false;
    sim.timeLeftSec = DRILL_DURATION_SEC;
    hudDomRef.current?.sync(sim, false);
    setUi(buildUiSummary(sim));
  }, []);

  const handleDrillFinished = useCallback(() => {
    const sim = simRef.current;
    flushHighScore(sim);
    clearInputs();
    safeExitLock();
    if (sim.score > 0 && sim.score >= sim.highScore) {
      setNewHighScoreBanner(true);
    }
    setUi(buildUiSummary(sim));
  }, [clearInputs, safeExitLock]);

  // Global keyboard, mouse, wheel, blur, and pointerlock listeners with full cleanup
  useEffect(() => {
    const onPointerLockChange = () => {
      const locked =
        typeof document !== 'undefined' &&
        document.pointerLockElement === containerRef.current;
      const sim = simRef.current;
      sim.pointerLocked = locked;

      if (!locked) {
        flushHighScore(sim);
        clearInputs();
        if (sim.phase === 'playing') {
          sim.phase = 'paused';
          setUi(buildUiSummary(sim));
        }
      }
      hudDomRef.current?.sync(sim, false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (sim.phase !== 'playing') return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        sim.keys.add(e.code);
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        triggerReload();
      } else if (e.code === 'Digit1') {
        selectWeapon('beam-rifle');
      } else if (e.code === 'Digit2') {
        selectWeapon('pulse-carbine');
      } else if (e.code === 'Digit3') {
        selectWeapon('rail-pistol');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.code);
    };

    const onMouseMove = (e: MouseEvent) => {
      const sim = simRef.current;
      if (sim.phase !== 'playing' || !sim.pointerLocked) return;

      const mx = clamp(e.movementX, -120, 120);
      const my = clamp(e.movementY, -120, 120);
      const sens = sim.isAds ? 0.00115 : 0.00215;

      sim.yaw -= mx * sens;
      sim.pitch = clamp(sim.pitch - my * sens, -1.25, 1.25);
      sim.mouseDeltaX += mx;
      sim.mouseDeltaY += my;
    };

    const onMouseDown = (e: MouseEvent) => {
      const sim = simRef.current;
      if (sim.phase !== 'playing' || !sim.pointerLocked) return;

      if (e.button === 0) {
        sim.isFiring = true;
        sim.semiConsumed = false;
      } else if (e.button === 2) {
        if (!sim.isReloading && !sim.isAds) {
          sim.isAds = true;
          marsFpsAudio.playAdsToggle(true);
          hudDomRef.current?.sync(sim, false);
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      const sim = simRef.current;
      if (e.button === 0) {
        sim.isFiring = false;
        sim.semiConsumed = false;
      } else if (e.button === 2) {
        if (sim.isAds) {
          sim.isAds = false;
          marsFpsAudio.playAdsToggle(false);
          hudDomRef.current?.sync(sim, false);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      const sim = simRef.current;
      if (sim.phase !== 'playing' || !sim.pointerLocked) return;
      if (Math.abs(e.deltaY) < 4) return;
      const idx = WEAPON_ORDER.indexOf(sim.weaponId);
      const dir = e.deltaY > 0 ? 1 : -1;
      const nextIdx = (idx + dir + WEAPON_ORDER.length) % WEAPON_ORDER.length;
      selectWeapon(WEAPON_ORDER[nextIdx]);
    };

    const onBlurOrHidden = () => {
      const sim = simRef.current;
      flushHighScore(sim);
      clearInputs();
      if (sim.phase === 'playing') {
        sim.phase = 'paused';
        hudDomRef.current?.sync(sim, false);
        setUi(buildUiSummary(sim));
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        onBlurOrHidden();
      }
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', onBlurOrHidden);

    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlurOrHidden);
      flushHighScore(simRef.current);
      clearInputs();
      safeExitLock();
    };
  }, [clearInputs, safeExitLock, selectWeapon, triggerReload]);

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (simRef.current.phase === 'playing' && !simRef.current.pointerLocked) {
          requestLock();
        }
      }}
      className="relative h-full w-full overflow-hidden bg-[#1a0d0a]"
    >
      {/* Memoized 3D Mars Base FPS Canvas (never reconciles on HUD/overlay state) */}
      <FpsCanvasStage
        simRef={simRef}
        targetsRef={targetsRef}
        initialTargets={initialTargets}
        tracerPoolRef={tracerPoolRef}
        hudDomRef={hudDomRef}
        hitmarkerRef={hitmarkerRef}
        onDrillFinished={handleDrillFinished}
      />

      {/* Imperative Live Gameplay HUD (zero React renders during active combat) */}
      <LiveGameplayHud
        ref={hudDomRef}
        hitmarkerRef={hitmarkerRef}
      />

      {/* Start / Pause / Results Tactical Overlay (no backdrop-blur over WebGL) */}
      {ui.phase !== 'playing' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#030712]/65 p-4">
          <div className="lcars-reticle-card w-full max-w-lg p-6 text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.22em] text-amber-300">
                <Shield className="h-3.5 w-3.5" />
                {ui.phase === 'ready'
                  ? 'ARES OUTPOST // FIRING BAY 04'
                  : ui.phase === 'paused'
                    ? 'SIMULATION PAUSED'
                    : 'DRILL COMPLETE'}
              </span>
              <span className="font-mono text-[11px] text-cyan-300">
                BEST: {ui.highScore.toLocaleString()}
              </span>
            </div>

            <h2 className="font-lcars mt-1.5 text-3xl tracking-[0.14em] text-white holo-glow-cyan sm:text-4xl">
              {ui.phase === 'ready'
                ? 'MARS BASE TARGET RANGE'
                : ui.phase === 'paused'
                  ? 'RANGE STANDING BY'
                  : 'TACTICAL DEBRIEF'}
            </h2>

            {ui.phase === 'ready' && (
              <p className="mt-2 font-mono text-xs leading-relaxed text-cyan-100/80">
                Test futuristic Starfleet directed-energy weaponry across 15m, 30m, and
                50m Martian range lanes. Hit glowing bullseye cores for{' '}
                <span className="text-amber-300">2x CRITICAL</span> damage and build
                combo streaks.
              </p>
            )}

            {ui.phase === 'finished' && (
              <div className="mt-4">
                {newHighScoreBanner && (
                  <div className="mb-3 flex items-center justify-center gap-2 rounded-lg border border-amber-400/60 bg-amber-400/15 py-1.5 font-mono text-xs font-bold tracking-[0.2em] text-amber-200">
                    <Trophy className="h-4 w-4 text-amber-300" />
                    NEW RANGE RECORD!
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="fps-hud-panel-amber rounded-lg p-2.5 text-center">
                    <div className="font-mono text-[10px] text-amber-300/80">SCORE</div>
                    <div className="font-lcars mt-0.5 text-2xl text-amber-200">
                      {ui.score.toLocaleString()}
                    </div>
                  </div>
                  <div className="fps-hud-panel rounded-lg p-2.5 text-center">
                    <div className="font-mono text-[10px] text-cyan-300/80">ACCURACY</div>
                    <div className="font-lcars mt-0.5 text-2xl text-cyan-100">
                      {ui.accuracy.toFixed(1)}%
                    </div>
                  </div>
                  <div className="fps-hud-panel rounded-lg p-2.5 text-center">
                    <div className="font-mono text-[10px] text-cyan-300/80">CRITS</div>
                    <div className="font-lcars mt-0.5 text-2xl text-red-300">
                      {ui.bullseyeHits}
                    </div>
                  </div>
                  <div className="fps-hud-panel rounded-lg p-2.5 text-center">
                    <div className="font-mono text-[10px] text-cyan-300/80">BEST STREAK</div>
                    <div className="font-lcars mt-0.5 text-2xl text-cyan-100">
                      {ui.bestStreak}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Mode Selector */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleModeSelect('drill60')}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left font-mono text-xs transition ${
                  ui.mode === 'drill60'
                    ? 'border-amber-300/80 bg-amber-400/20 text-amber-100'
                    : 'border-cyan-400/30 bg-slate-950/60 text-cyan-200/75 hover:border-cyan-300/60'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Zap className="h-3.5 w-3.5 text-amber-300" />
                  60S RANGE DRILL
                </div>
                <div className="mt-0.5 text-[10px] opacity-75">
                  Timed score &amp; streak trial
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeSelect('practice')}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left font-mono text-xs transition ${
                  ui.mode === 'practice'
                    ? 'border-cyan-300/80 bg-cyan-400/20 text-cyan-50'
                    : 'border-cyan-400/30 bg-slate-950/60 text-cyan-200/75 hover:border-cyan-300/60'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Crosshair className="h-3.5 w-3.5 text-cyan-300" />
                  ENDLESS PRACTICE
                </div>
                <div className="mt-0.5 text-[10px] opacity-75">
                  No timer · free weapon testing
                </div>
              </button>
            </div>

            {/* Weapon quick-pick while in overlay */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {WEAPON_ORDER.map((id, idx) => {
                const spec = WEAPONS[id];
                const selected = id === ui.weaponId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectWeapon(id)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                      selected
                        ? 'border-cyan-300 bg-cyan-400/20 text-white'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50'
                    }`}
                  >
                    [{idx + 1}] {spec.shortName}
                  </button>
                );
              })}
            </div>

            {/* Primary Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {ui.phase === 'paused' ? (
                <>
                  <button
                    type="button"
                    onClick={resumeRun}
                    className="fps-hud-panel-amber flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 font-lcars text-base font-bold tracking-[0.18em] text-amber-100 transition hover:bg-amber-400/30"
                  >
                    <Play className="h-4 w-4" />
                    RESUME RANGE
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewRun(ui.mode, true)}
                    className="fps-hud-panel flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2.5 font-lcars text-sm tracking-[0.16em] text-cyan-100 transition hover:border-amber-300/70"
                  >
                    <RotateCcw className="h-4 w-4" />
                    RESTART
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => startNewRun(ui.mode, true)}
                  className="fps-hud-panel-amber flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 font-lcars text-lg font-bold tracking-[0.2em] text-amber-100 transition hover:bg-amber-400/30"
                >
                  <Play className="h-5 w-5" />
                  {ui.phase === 'finished' ? 'RUN DRILL AGAIN' : 'ENGAGE FIRING RANGE'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

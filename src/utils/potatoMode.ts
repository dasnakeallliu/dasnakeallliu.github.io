import { useEffect, useRef } from 'react';

export type PotatoPreference = 'auto' | 'on' | 'off';

export type PotatoReason =
  | 'manual'
  | 'mobile'
  | 'low-spec'
  | 'no-webgl'
  | 'low-fps'
  | null;

export interface PotatoDetectionResult {
  isPotato: boolean;
  reason: PotatoReason;
}

const STORAGE_KEY = 'sol-sector-potato-mode';

const MOBILE_UA_REGEX =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

const SOFTWARE_WEBGL_REGEX =
  /SwiftShader|llvmpipe|Microsoft Basic Render Driver|Software Renderer|Mesa OffScreen/i;

const WARMUP_MS = 3000;
const LOW_FPS_THRESHOLD = 24;
const LOW_FPS_DURATION_MS = 2500;
const ROLLING_WINDOW_MS = 1000;

export function loadPotatoPreference(): PotatoPreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'auto';
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'auto' || raw === 'on' || raw === 'off') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'auto';
}

export function savePotatoPreference(preference: PotatoPreference): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Ignore storage write errors (private mode / quota / disabled storage)
  }
}

function hasHardwareWebGL(): boolean {
  if (typeof document === 'undefined') {
    return true;
  }

  let canvas: HTMLCanvasElement | null = null;
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;

  try {
    canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;

    gl =
      (canvas.getContext('webgl2', {
        failIfMajorPerformanceCaveat: true,
      }) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', {
        failIfMajorPerformanceCaveat: true,
      }) as WebGLRenderingContext | null) ??
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl') as WebGLRenderingContext | null);

    if (!gl) {
      return false;
    }

    let renderer = '';
    try {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const unmasked = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        if (typeof unmasked === 'string') {
          renderer = unmasked;
        }
      }
      if (!renderer) {
        const fallbackRenderer = gl.getParameter(gl.RENDERER);
        if (typeof fallbackRenderer === 'string') {
          renderer = fallbackRenderer;
        }
      }
    } catch {
      // Ignore parameter query errors
    }

    if (renderer && SOFTWARE_WEBGL_REGEX.test(renderer)) {
      return false;
    }

    return true;
  } catch {
    return false;
  } finally {
    try {
      if (gl) {
        const loseContext = gl.getExtension('WEBGL_lose_context');
        loseContext?.loseContext();
      }
    } catch {
      // Ignore cleanup errors
    }
    canvas = null;
    gl = null;
  }
}

export function detectPotatoDevice(): PotatoDetectionResult {
  if (typeof window === 'undefined') {
    return { isPotato: false, reason: null };
  }

  // 1. Mobile / phone detection (coarse pointer, mobile UA, or compact viewport)
  try {
    const isCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const isMobileUa =
      typeof navigator !== 'undefined' &&
      typeof navigator.userAgent === 'string' &&
      MOBILE_UA_REGEX.test(navigator.userAgent);
    const isSmallViewport = window.innerWidth > 0 && window.innerWidth <= 768;

    if (isCoarsePointer || isMobileUa || isSmallViewport) {
      return { isPotato: true, reason: 'mobile' };
    }
  } catch {
    // Continue to remaining checks
  }

  // 2. Missing or software-emulated WebGL check
  if (!hasHardwareWebGL()) {
    return { isPotato: true, reason: 'no-webgl' };
  }

  // 3. Low-spec hardware or reduced-motion preference
  try {
    const cores =
      typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
    if (typeof cores === 'number' && cores > 0 && cores <= 4) {
      return { isPotato: true, reason: 'low-spec' };
    }

    const deviceMemory =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
        : undefined;
    if (typeof deviceMemory === 'number' && deviceMemory > 0 && deviceMemory <= 4) {
      return { isPotato: true, reason: 'low-spec' };
    }

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      return { isPotato: true, reason: 'low-spec' };
    }
  } catch {
    // Ignore unsupported navigator properties
  }

  return { isPotato: false, reason: null };
}

export function formatPotatoReason(reason: PotatoReason): string {
  switch (reason) {
    case 'mobile':
      return 'MOBILE DEVICE DETECTED';
    case 'low-spec':
      return 'LOW-SPEC / REDUCED MOTION DETECTED';
    case 'no-webgl':
      return 'NO HARDWARE WEBGL DETECTED';
    case 'low-fps':
      return 'LOW FPS DETECTED';
    case 'manual':
      return 'MANUAL LIGHTWEIGHT MODE';
    default:
      return 'LIGHTWEIGHT 2D MODE';
  }
}

export function useLowFpsDetector(
  enabled: boolean,
  onLowFps: () => void
): void {
  const onLowFpsRef = useRef(onLowFps);
  onLowFpsRef.current = onLowFps;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return;
    }

    let rafId = 0;
    let triggered = false;
    let warmupStart = performance.now();
    let lowFpsSince: number | null = null;
    const frameTimestamps: number[] = [];

    const resetSampling = () => {
      warmupStart = performance.now();
      lowFpsSince = null;
      frameTimestamps.length = 0;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        lowFpsSince = null;
        frameTimestamps.length = 0;
      } else {
        resetSampling();
      }
    };

    const tick = (now: number) => {
      if (triggered) {
        return;
      }

      if (document.hidden) {
        lowFpsSince = null;
        frameTimestamps.length = 0;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Wait out initial warmup before evaluating FPS
      if (now - warmupStart < WARMUP_MS) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      frameTimestamps.push(now);

      // Keep only timestamps within the rolling 1-second window
      const cutoff = now - ROLLING_WINDOW_MS;
      while (frameTimestamps.length > 0 && frameTimestamps[0] < cutoff) {
        frameTimestamps.shift();
      }

      if (frameTimestamps.length >= 2) {
        const spanMs = now - frameTimestamps[0];
        if (spanMs >= 500) {
          const rollingFps = ((frameTimestamps.length - 1) * 1000) / spanMs;

          if (rollingFps < LOW_FPS_THRESHOLD) {
            if (lowFpsSince === null) {
              lowFpsSince = now;
            } else if (now - lowFpsSince >= LOW_FPS_DURATION_MS) {
              triggered = true;
              onLowFpsRef.current();
              return;
            }
          } else {
            lowFpsSince = null;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      triggered = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled]);
}

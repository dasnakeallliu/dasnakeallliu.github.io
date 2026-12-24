import { useCallback, useEffect } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import type { PlanetConfig } from '../data/planets';
import { SITE_CONFIG } from '../data/siteConfig';
import { lcarsAudio } from '../audio/lcarsAudio';
import { MarsFpsGame } from '../games/mars-fps/MarsFpsGame';

interface MarsFpsPageProps {
  planet: PlanetConfig;
  isMuted: boolean;
  onToggleMute: () => void;
  onReturnToOrbit: () => void;
}

function safeExitPointerLock(): void {
  try {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  } catch {
    // Ignore browser pointer lock exit errors
  }
}

export function MarsFpsPage({
  planet,
  isMuted,
  onToggleMute,
  onReturnToOrbit,
}: MarsFpsPageProps) {
  useEffect(() => {
    return () => {
      safeExitPointerLock();
    };
  }, []);

  const handleReturn = useCallback(() => {
    safeExitPointerLock();
    lcarsAudio.playChirp();
    onReturnToOrbit();
  }, [onReturnToOrbit]);

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#030712] text-slate-100 select-none">
      {/* Compact Starfleet LCARS Sector Header (no backdrop-blur over WebGL) */}
      <header className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/25 bg-[#030712]/95 px-3 py-2 sm:px-5">
        <div className="flex items-stretch">
          <div
            className="w-3.5 rounded-tl-xl rounded-bl-sm sm:w-4"
            style={{
              backgroundColor: planet.accentColor,
              boxShadow: `0 0 16px ${planet.accentColor}88`,
            }}
          />
          <div className="fps-hud-panel rounded-tr-lg rounded-br-sm border-l-0 px-3 py-1">
            <div className="font-mono text-[10px] tracking-[0.22em] text-amber-300 holo-glow-amber">
              {SITE_CONFIG.registry} // {planet.sectorCode} // TACTICAL FIRING BAY
            </div>
            <h1 className="font-lcars mt-0.5 text-lg leading-none tracking-[0.14em] text-cyan-50 holo-glow-cyan sm:text-xl">
              {planet.name} — {planet.destinationLabel}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="fps-hud-panel flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] text-cyan-200 transition hover:border-amber-300/75"
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{isMuted ? 'AUDIO OFF' : 'AUDIO ON'}</span>
          </button>

          <button
            type="button"
            onClick={handleReturn}
            className="fps-hud-panel-amber flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-lcars text-xs font-bold tracking-[0.16em] text-amber-200 transition hover:bg-amber-400/25 sm:text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>RETURN TO SOLAR SYSTEM</span>
          </button>
        </div>
      </header>

      {/* Full-bleed 3D Mars Base FPS Range */}
      <main className="relative min-h-0 flex-1 w-full overflow-hidden">
        <MarsFpsGame isMuted={isMuted} />
      </main>
    </div>
  );
}

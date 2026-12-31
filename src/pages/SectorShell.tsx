import type { ReactNode } from 'react';
import { ArrowLeft, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import type { PlanetConfig } from '../data/planets';
import { SITE_CONFIG } from '../data/siteConfig';
import { lcarsAudio } from '../audio/lcarsAudio';

interface SectorShellProps {
  planet: PlanetConfig;
  isMuted: boolean;
  onToggleMute: () => void;
  onReturnToOrbit: () => void;
  children: ReactNode;
}

export function SectorShell({
  planet,
  isMuted,
  onToggleMute,
  onReturnToOrbit,
  children,
}: SectorShellProps) {
  return (
    <div className="relative h-dvh w-full overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin] bg-[#02060d] text-slate-100 lcars-scanlines">
      {/* Subtle sector radial glow */}
      <div
        className="pointer-events-none fixed inset-0 opacity-25"
        style={{
          background: `radial-gradient(circle at 82% 14%, ${planet.accentColor}38 0%, transparent 45%)`,
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-12 sm:pt-8 sm:pb-16">
        {/* Holographic LCARS Top Navigation Elbow */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-700/60">
          <div className="flex items-stretch">
            <div className="w-4 sm:w-5 rounded-tl-2xl rounded-bl-sm bg-gradient-to-b from-slate-200/80 via-sky-300/55 to-slate-500/35" />
            <div className="holo-panel px-3.5 py-1.5 rounded-tr-xl rounded-br-sm border-l-0">
              <div className="font-mono text-[10px] tracking-[0.22em] text-sky-300/85">
                {SITE_CONFIG.registry} // {planet.sectorCode}
              </div>
              <h1 className="font-lcars text-2xl sm:text-3xl tracking-[0.14em] text-slate-50 leading-none mt-0.5">
                {planet.name} — {planet.destinationLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="holo-panel flex items-center gap-1.5 px-3 py-2 rounded-full font-mono text-[11px] text-slate-200 hover:border-sky-300/60 transition cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{isMuted ? 'AUDIO OFF' : 'AUDIO ON'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                lcarsAudio.playChirp();
                onReturnToOrbit();
              }}
              className="holo-panel-amber flex items-center gap-1.5 px-4 py-2 rounded-full text-sky-100 font-lcars text-sm tracking-[0.16em] font-bold hover:bg-sky-400/15 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>RETURN TO SOLAR SYSTEM</span>
            </button>
          </div>
        </header>

        {/* Holographic Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-5 font-mono text-[11px]">
          <div className="holo-panel px-3 py-2 rounded-lg">
            <div className="text-slate-400 text-[10px]">CLASSIFICATION</div>
            <div className="text-sky-200 mt-0.5">{planet.telemetry.classification}</div>
          </div>
          <div className="holo-panel px-3 py-2 rounded-lg">
            <div className="text-slate-400 text-[10px]">MEAN DISTANCE</div>
            <div className="text-slate-100 mt-0.5">{planet.telemetry.meanDistance}</div>
          </div>
          <div className="holo-panel px-3 py-2 rounded-lg">
            <div className="text-slate-400 text-[10px]">ORBITAL PERIOD</div>
            <div className="text-slate-200 mt-0.5">{planet.telemetry.orbitalPeriod}</div>
          </div>
          <div className="holo-panel px-3 py-2 rounded-lg">
            <div className="text-slate-400 text-[10px]">MEAN RADIUS</div>
            <div className="text-slate-200 mt-0.5">{planet.telemetry.radiusKm}</div>
          </div>
        </div>

        {/* Optional external link notice if configured */}
        {planet.externalUrl && (
          <div className="mb-5 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-sky-950/40 border border-sky-400/40 font-mono text-xs text-sky-200">
            <span>EXTERNAL REDIRECT CONFIGURED: {planet.externalUrl}</span>
            <a
              href={planet.externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-amber-300 hover:underline"
            >
              OPEN <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Main Sector Content */}
        <main>{children}</main>
      </div>
    </div>
  );
}

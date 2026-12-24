import { Compass, Layers, Orbit, Sparkles, Wind } from 'lucide-react';
import type { PlanetConfig } from '../data/planets';
import { PLANET_ENCYCLOPEDIA } from '../data/planetEncyclopedia';
import { SectorShell } from './SectorShell';

interface BlankSectorPageProps {
  planet: PlanetConfig;
  isMuted: boolean;
  onToggleMute: () => void;
  onReturnToOrbit: () => void;
}

export function BlankSectorPage({
  planet,
  isMuted,
  onToggleMute,
  onReturnToOrbit,
}: BlankSectorPageProps) {
  const intro = PLANET_ENCYCLOPEDIA[planet.id];

  if (!intro) {
    return (
      <SectorShell
        planet={planet}
        isMuted={isMuted}
        onToggleMute={onToggleMute}
        onReturnToOrbit={onReturnToOrbit}
      >
        <section className="holo-panel rounded-2xl p-10 sm:p-14 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 font-mono text-[11px] tracking-[0.2em] text-slate-400">
            {planet.sectorCode} // PLANETARY ARCHIVE
          </div>
          <h2 className="font-lcars text-3xl tracking-[0.14em] text-slate-200 mt-4">
            {planet.name}
          </h2>
        </section>
      </SectorShell>
    );
  }

  return (
    <SectorShell
      planet={planet}
      isMuted={isMuted}
      onToggleMute={onToggleMute}
      onReturnToOrbit={onReturnToOrbit}
    >
      <div className="space-y-5">
        {/* Overview Hero Card */}
        <section className="holo-panel-amber rounded-2xl p-5 sm:p-7">
          <div className="font-mono text-[10px] tracking-[0.22em] text-sky-300/85">
            {planet.sectorCode} // ASTRONOMICAL DOSSIER
          </div>
          <h2 className="font-lcars text-2xl sm:text-3xl tracking-[0.14em] text-slate-50 mt-1">
            {planet.name} — {intro.subtitle}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-4xl">
            {intro.overview}
          </p>

          {/* Secondary Science Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 font-mono text-[11px]">
            <div className="rounded-lg border border-slate-700/70 bg-slate-950/60 px-3 py-2">
              <div className="text-[10px] text-slate-400">SURFACE GRAVITY</div>
              <div className="text-sky-200 mt-0.5">{intro.metrics.gravity}</div>
            </div>
            <div className="rounded-lg border border-slate-700/70 bg-slate-950/60 px-3 py-2">
              <div className="text-[10px] text-slate-400">ROTATION PERIOD</div>
              <div className="text-slate-100 mt-0.5">{intro.metrics.dayLength}</div>
            </div>
            <div className="rounded-lg border border-slate-700/70 bg-slate-950/60 px-3 py-2">
              <div className="text-[10px] text-slate-400">KNOWN MOONS</div>
              <div className="text-slate-100 mt-0.5">{intro.metrics.moons}</div>
            </div>
            <div className="rounded-lg border border-slate-700/70 bg-slate-950/60 px-3 py-2">
              <div className="text-[10px] text-slate-400">ESCAPE VELOCITY</div>
              <div className="text-slate-100 mt-0.5">{intro.metrics.escapeVelocity}</div>
            </div>
          </div>
        </section>

        {/* Three-Column Science Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <article className="holo-panel rounded-xl p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-sky-300">
              <Wind className="w-4 h-4" />
              <span>ATMOSPHERE</span>
            </div>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">{intro.atmosphere}</p>
          </article>

          <article className="holo-panel rounded-xl p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-sky-300">
              <Layers className="w-4 h-4" />
              <span>STRUCTURE</span>
            </div>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">{intro.structure}</p>
          </article>

          <article className="holo-panel rounded-xl p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-sky-300">
              <Orbit className="w-4 h-4" />
              <span>MOONS & RINGS</span>
            </div>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">{intro.moonsAndRings}</p>
          </article>
        </div>

        {/* Notable Facts & Landmarks */}
        <section className="holo-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-sky-300">
            <Sparkles className="w-4 h-4" />
            <span>NOTABLE FEATURES & FACTS</span>
          </div>
          <ul className="mt-3.5 space-y-2.5">
            {intro.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-slate-200/90 leading-relaxed"
              >
                <Compass className="w-4 h-4 text-sky-300/80 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SectorShell>
  );
}

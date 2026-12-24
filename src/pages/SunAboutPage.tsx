import type { PlanetConfig } from '../data/planets';
import { SectorShell } from './SectorShell';

interface SunAboutPageProps {
  planet: PlanetConfig;
  isMuted: boolean;
  onToggleMute: () => void;
  onReturnToOrbit: () => void;
}

export function SunAboutPage({
  planet,
  isMuted,
  onToggleMute,
  onReturnToOrbit,
}: SunAboutPageProps) {
  return (
    <SectorShell
      planet={planet}
      isMuted={isMuted}
      onToggleMute={onToggleMute}
      onReturnToOrbit={onReturnToOrbit}
    >
      <section className="holo-panel-amber rounded-2xl p-8 sm:p-12 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 font-mono text-[11px] tracking-[0.2em] text-amber-300">
          SOL-00 // PERSONNEL DOSSIER
        </div>
        <h2 className="font-lcars text-3xl sm:text-4xl tracking-[0.14em] text-white mt-4">
          ABOUT ME — LAW MAO MAO / dansnakeallliu
        </h2>
        <p className="max-w-lg mx-auto mt-3 font-mono text-xs sm:text-sm text-slate-400 leading-relaxed">
          Fullstack developer, creator of JEA (Just Enough Agents) and this site.
		  You can view my other Minecraft projects with pressing the Earth or just visit my Github.
        </p>
      </section>
    </SectorShell>
  );
}

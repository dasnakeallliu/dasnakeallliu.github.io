import { Crosshair, Magnet, X, Zap } from 'lucide-react';
import type { AsteroidTelemetry } from '../scene/AsteroidBelt';

interface AsteroidScannerPanelProps {
  asteroid: AsteroidTelemetry | null;
  onNudge: () => void;
  onShatter: () => void;
  onClose: () => void;
}

export function AsteroidScannerPanel({
  asteroid,
  onNudge,
  onShatter,
  onClose,
}: AsteroidScannerPanelProps) {
  if (!asteroid) return null;

  const mineralBars = [
    { label: 'IRON-NICKEL', value: asteroid.minerals.ironNickel, color: '#94a3b8' },
    { label: 'SILICATES', value: asteroid.minerals.silicates, color: '#7dd3fc' },
    { label: 'PLATINUM GRP', value: asteroid.minerals.platinumGroup, color: '#a5b4fc' },
    { label: 'WATER ICE', value: asteroid.minerals.waterIce, color: '#bae6fd' },
  ];

  return (
    <div className="holo-panel-amber pointer-events-auto fixed right-3 sm:right-5 top-20 z-20 w-[calc(100vw-1.5rem)] max-w-[330px] rounded-tr-2xl rounded-bl-2xl rounded-tl-sm rounded-br-sm overflow-hidden lg:[transform:perspective(1100px)_rotateY(-7deg)] lg:origin-right">
      {/* Holographic Top Emitter Strip */}
      <div className="flex items-center justify-between bg-sky-400/12 border-b border-sky-300/30 text-slate-100 px-3 py-1.5">
        <div className="flex items-center gap-1.5 font-lcars text-sm tracking-[0.16em] font-bold">
          <Crosshair className="w-4 h-4 text-sky-300" />
          <span>TACTICAL SENSOR LOCK</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Release lock"
          className="p-0.5 rounded text-slate-300 hover:bg-sky-400/15 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 space-y-3">
        <div>
          <div className="font-mono text-[10px] tracking-[0.2em] text-sky-300/85">
            MAIN BELT OBJECT // {asteroid.orbitAu} AU
          </div>
          <div className="font-lcars text-2xl tracking-wider text-slate-50 leading-tight">
            {asteroid.designation}
          </div>
          <div className="font-mono text-[11px] text-slate-400 mt-0.5">
            {asteroid.spectralClass}
          </div>
        </div>

        {/* Holographic Telemetry Cells */}
        <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
          <div className="bg-cyan-950/30 border border-cyan-400/30 px-2 py-1.5 rounded">
            <div className="text-cyan-300/70">DIAMETER</div>
            <div className="text-cyan-100 font-semibold mt-0.5">{asteroid.diameterM} M</div>
          </div>
          <div className="bg-cyan-950/30 border border-cyan-400/30 px-2 py-1.5 rounded">
            <div className="text-cyan-300/70">MASS</div>
            <div className="text-cyan-100 font-semibold mt-0.5">{asteroid.massTons}</div>
          </div>
          <div className="bg-cyan-950/30 border border-cyan-400/30 px-2 py-1.5 rounded">
            <div className="text-cyan-300/70">VELOCITY</div>
            <div className="text-cyan-100 font-semibold mt-0.5">{asteroid.velocityKms} KM/S</div>
          </div>
        </div>

        {/* Mineral Composition Bars */}
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] tracking-widest text-cyan-300/75">
            SPECTRAL COMPOSITION
          </div>
          {mineralBars.map((m) => (
            <div key={m.label} className="space-y-0.5">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-cyan-100/85">{m.label}</span>
                <span style={{ color: m.color }}>{m.value}%</span>
              </div>
              <div className="h-1.5 w-full bg-cyan-950/50 border border-cyan-400/20 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${m.value}%`,
                    backgroundColor: m.color,
                    boxShadow: `0 0 10px ${m.color}`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Holographic Emitter Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onNudge}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full bg-sky-400/12 border border-sky-300/55 text-sky-100 hover:bg-sky-400/22 font-lcars text-xs tracking-[0.14em] transition cursor-pointer"
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>TRACTOR NUDGE</span>
          </button>

          <button
            type="button"
            onClick={onShatter}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full bg-rose-500/12 border border-rose-400/55 text-rose-200 hover:bg-rose-500/22 font-lcars text-xs tracking-[0.14em] transition cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>PHASER SHATTER</span>
          </button>
        </div>
      </div>
    </div>
  );
}

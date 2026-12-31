import { useEffect, useState } from 'react';
import {
  Compass,
  Cpu,
  Grid,
  Menu,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PLANETS, type PlanetConfig } from '../data/planets';
import { SITE_CONFIG, computeStardate } from '../data/siteConfig';
import { lcarsAudio } from '../audio/lcarsAudio';

interface LcarsHudProps {
  hoveredPlanet: PlanetConfig | null;
  divingPlanet: PlanetConfig | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  orbitSpeed: number;
  onChangeOrbitSpeed: (speed: number) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onResetView: () => void;
  onSelectPlanet: (planet: PlanetConfig) => void;
  intactAsteroids: number;
  totalAsteroids: number;
  onRespawnAsteroids: () => void;
  onEnablePotatoMode: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 2];

export function LcarsHud({
  hoveredPlanet,
  divingPlanet,
  isPlaying,
  onTogglePlay,
  orbitSpeed,
  onChangeOrbitSpeed,
  showGrid,
  onToggleGrid,
  isMuted,
  onToggleMute,
  onResetView,
  onSelectPlanet,
  intactAsteroids,
  totalAsteroids,
  onRespawnAsteroids,
  onEnablePotatoMode,
}: LcarsHudProps) {
  const [stardate, setStardate] = useState(() => computeStardate());
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setStardate(computeStardate()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const isDiving = divingPlanet !== null;
  const shatteredCount = totalAsteroids - intactAsteroids;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 transition-opacity duration-500 ${
        isDiving ? 'opacity-15' : 'opacity-100'
      }`}
    >
      {/* Subtle holographic viewport corner brackets */}
      <div className="pointer-events-none fixed inset-2.5 z-0 hidden sm:block">
        <div className="absolute top-0 left-0 w-4 h-4 border-t border-l border-slate-400/35" />
        <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-slate-400/35" />
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-slate-400/35" />
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-slate-400/35" />
      </div>

      {/* TOP HOLOGRAPHIC LCARS HEADER */}
      <header className="relative z-10 flex flex-wrap items-start gap-2 sm:flex-nowrap sm:gap-3">
        {/* Cold brushed-steel LCARS curved elbow */}
        <div className="pointer-events-auto flex min-w-0 max-w-full items-stretch sm:shrink-0">
          <div className="w-3 sm:w-5 shrink-0 bg-gradient-to-b from-slate-200/85 via-sky-300/60 to-slate-500/35 rounded-tl-[22px] rounded-bl-sm shadow-[0_0_12px_rgba(147,197,253,0.22)]" />
          <div className="holo-panel-amber flex min-w-0 flex-col justify-between px-2.5 sm:px-3.5 py-1.5 rounded-tr-xl rounded-br-sm border-l-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] sm:text-[10px] tracking-[0.2em] text-sky-200/85 truncate">
                {SITE_CONFIG.registry}
              </span>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-300/90 animate-pulse" />
            </div>
            <h1 className="font-lcars text-sm sm:text-2xl tracking-[0.12em] sm:tracking-[0.14em] text-slate-50 holo-glow-cyan leading-tight sm:leading-none mt-0.5 truncate">
              {SITE_CONFIG.title}
            </h1>
          </div>
        </div>

        {/* Cold segmented telemetry conduit */}
        <div className="hidden md:flex flex-1 items-center gap-2 self-start mt-1">
          <div className="h-1.5 w-12 rounded-full bg-slate-400/55" />
          <div className="h-[1px] flex-1 bg-gradient-to-r from-sky-300/50 via-slate-400/25 to-transparent" />
          <div className="holo-panel pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-full font-mono text-[11px] text-slate-200">
            <span className="text-slate-400">STARDATE</span>
            <span className="text-sky-200">{stardate}</span>
          </div>
        </div>

        {/* Top-right holographic utility pills */}
        <div className="pointer-events-auto ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onEnablePotatoMode}
            title="Switch to Lightweight 2D Potato Mode (No 3D / WebGL)"
            className="holo-panel-amber flex items-center gap-1.5 px-2.5 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-wider text-sky-100 hover:border-sky-300/75 hover:bg-sky-400/15 transition cursor-pointer"
          >
            <Cpu className="w-3.5 h-3.5 text-sky-300" />
            <span className="hidden sm:inline">POTATO MODE</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleGrid();
              lcarsAudio.playChirp();
            }}
            title="Toggle Astrometrics Grid"
            className={`holo-panel flex items-center gap-1.5 px-2.5 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-wider transition cursor-pointer ${
              showGrid
                ? 'text-sky-100 border-sky-300/55'
                : 'text-slate-400 border-slate-700/60 hover:text-slate-200'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">GRID</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Enable Holographic Audio' : 'Mute Holographic Audio'}
            className={`holo-panel flex items-center gap-1.5 px-2.5 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-wider transition cursor-pointer ${
              !isMuted
                ? 'text-sky-100 border-sky-300/55'
                : 'text-slate-400 border-slate-700/60 hover:text-slate-200'
            }`}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isMuted ? 'AUDIO OFF' : 'AUDIO ON'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNavOpen((v) => !v);
              lcarsAudio.playChirp();
            }}
            className="lg:hidden holo-panel-amber flex items-center gap-1 px-2.5 py-1.5 rounded-full text-sky-100 font-lcars text-xs tracking-widest cursor-pointer"
          >
            {navOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span>SECTORS</span>
          </button>
        </div>
      </header>

      {/* MIDDLE ROW: FLOATING 3D-TILTED HOLOGRAPHIC SECTOR RAIL */}
      <div className="relative z-10 flex-1 flex items-center my-2 min-h-0">
        <aside
          className={`flex flex-col gap-1.5 w-56 max-h-full overflow-y-auto overscroll-contain pr-1 transition-all duration-300 lg:[transform:perspective(1100px)_rotateY(7deg)] lg:origin-left ${
            navOpen
              ? 'pointer-events-auto translate-x-0 holo-panel p-2.5 rounded-xl lg:bg-none lg:border-0 lg:shadow-none lg:p-0'
              : 'pointer-events-none -translate-x-[125%] lg:pointer-events-auto lg:translate-x-0'
          }`}
        >
          <div className="holo-panel flex items-center justify-between px-2.5 py-1 border-l-2 border-l-sky-300/75 rounded-r-md">
            <span className="font-mono text-[10px] tracking-[0.2em] text-slate-200">
              SOL SECTOR INDEX
            </span>
            <span className="font-mono text-[10px] text-sky-300/80">09</span>
          </div>

          {PLANETS.map((planet) => {
            const isHighlighted = hoveredPlanet?.id === planet.id;
            const isActiveSector =
              planet.id === 'sun' || planet.status === 'ACTIVE';

            return (
              <button
                key={planet.id}
                type="button"
                onClick={() => {
                  setNavOpen(false);
                  onSelectPlanet(planet);
                }}
                onMouseEnter={() => lcarsAudio.playHoverTick()}
                className={`group flex items-stretch text-left rounded-r-full overflow-hidden transition-all cursor-pointer ${
                  isHighlighted
                    ? 'holo-panel border-sky-300/80 translate-x-1.5'
                    : isActiveSector
                      ? 'holo-panel-amber hover:border-sky-300/80 hover:translate-x-1'
                      : 'holo-panel border-slate-600/35 hover:border-sky-300/55 hover:translate-x-1 opacity-80 hover:opacity-100'
                }`}
              >
                <span
                  className="w-1.5 shrink-0 transition-all group-hover:w-2.5 opacity-85"
                  style={{
                    backgroundColor: isActiveSector ? '#7dd3fc' : '#64748b',
                  }}
                />
                <div className="flex-1 px-2.5 py-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-lcars text-sm tracking-[0.12em] text-slate-100">
                      {planet.name}
                    </span>
                    <span className="font-mono text-[9px] text-slate-400">
                      {planet.sectorCode}
                    </span>
                  </div>
                  <div
                    className={`font-mono text-[9px] tracking-wider truncate ${
                      isActiveSector ? 'text-sky-300/90' : 'text-slate-400/65'
                    }`}
                  >
                    {planet.destinationLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>
      </div>

      {/* BOTTOM HOLOGRAPHIC TELEMETRY & SIMULATION BAR */}
      <footer className="relative z-10 flex flex-wrap items-end justify-between gap-2">
        {/* Simulation Controls */}
        <div className="holo-panel pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-r-2xl rounded-tl-sm rounded-bl-[18px] pl-2.5 pr-2.5 py-1.5">
          <button
            type="button"
            onClick={() => {
              onTogglePlay();
              lcarsAudio.playChirp();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-400/15 border border-sky-300/55 text-sky-100 hover:bg-sky-400/25 font-lcars text-xs tracking-[0.14em] transition cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'PAUSE' : 'RESUME'}</span>
          </button>

          <div className="flex items-center gap-1 px-1">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => {
                  onChangeOrbitSpeed(spd);
                  lcarsAudio.playChirp();
                }}
                className={`px-2 py-0.5 rounded-full font-mono text-[10px] transition cursor-pointer ${
                  orbitSpeed === spd
                    ? 'bg-sky-400/20 text-sky-100 border border-sky-300/55'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onResetView();
              lcarsAudio.playChirp();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/60 border border-slate-600/50 text-slate-200 hover:border-sky-300/60 font-mono text-[10px] transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET VIEW</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 pl-2 ml-1 border-l border-slate-600/40 font-mono text-[10px] text-slate-200">
            <span className="text-slate-400">BELT:</span>
            <span>
              {intactAsteroids}/{totalAsteroids}
            </span>
            {shatteredCount > 0 && (
              <button
                type="button"
                onClick={onRespawnAsteroids}
                title="Respawn shattered asteroids"
                className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-400/15 border border-sky-300/50 text-sky-200 hover:bg-sky-400/25 transition cursor-pointer"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                <span>RESPAWN</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Holographic Sensor Guidance Strip */}
        <div className="holo-panel pointer-events-auto flex items-center gap-3 rounded-l-2xl rounded-tr-sm rounded-br-[18px] px-3.5 py-1.5">
          <Compass className="w-4 h-4 text-sky-300/85 shrink-0" />
          {hoveredPlanet ? (
            <div className="font-mono text-[11px] flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="text-slate-100 font-semibold">
                LOCK: {hoveredPlanet.name} ({hoveredPlanet.sectorCode})
              </span>
              <span className="text-sky-300">
                {hoveredPlanet.telemetry.classification}
              </span>
              <span className="hidden md:inline text-slate-400">
                DIST {hoveredPlanet.telemetry.meanDistance} · TEMP {hoveredPlanet.telemetry.surfaceTemp}
              </span>
            </div>
          ) : (
            <div className="font-mono text-[10px] sm:text-[11px] text-slate-300/85">
              <span className="hidden sm:inline">
                <span className="text-sky-200">CLICK ANY PLANET</span> TO WARP ·{' '}
                <span className="text-slate-100">CLICK ASTEROIDS</span> TO SCAN / ENGAGE
              </span>
              <span className="sm:hidden">
                <span className="text-sky-200">DRAG</span> ORBIT ·{' '}
                <span className="text-sky-200">PINCH</span> ZOOM ·{' '}
                <span className="text-slate-100">TAP</span> PLANET
              </span>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

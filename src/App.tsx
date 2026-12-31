import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Box, Cpu, ShieldAlert } from 'lucide-react';
import { PLANET_BY_ID, type PlanetConfig, type PlanetId } from './data/planets';
import { SITE_CONFIG } from './data/siteConfig';
import type { AsteroidTelemetry } from './scene/AsteroidBelt';
import { LcarsHud } from './components/LcarsHud';
import { AsteroidScannerPanel } from './components/AsteroidScannerPanel';
import { WarpOverlay } from './components/WarpOverlay';
import { PotatoModeHome } from './components/PotatoModeHome';
import { SunAboutPage } from './pages/SunAboutPage';
import { EarthMinecraftPage } from './pages/EarthMinecraftPage';
import { JupiterProjectsPage } from './pages/JupiterProjectsPage';
import { BlankSectorPage } from './pages/BlankSectorPage';
import { SectorShell } from './pages/SectorShell';
import { lcarsAudio } from './audio/lcarsAudio';
import {
  detectPotatoDevice,
  loadPotatoPreference,
  savePotatoPreference,
  useLowFpsDetector,
  type PotatoPreference,
  type PotatoReason,
} from './utils/potatoMode';

// Lazy-load all Three.js / WebGL scenes so Potato Mode never downloads or mounts Three.js
const LazySolarSystemScene = lazy(() =>
  import('./scene/SolarSystemScene').then((m) => ({
    default: m.SolarSystemScene,
  }))
);

const LazyMarsFpsPage = lazy(() =>
  import('./pages/MarsFpsPage').then((m) => ({
    default: m.MarsFpsPage,
  }))
);

function parseHashToPlanetId(hash: string): PlanetId | null {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!cleaned) return null;
  if (cleaned in PLANET_BY_ID) {
    return cleaned as PlanetId;
  }
  return null;
}

function HolodeckLoadingScreen({ label }: { label: string }) {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#030712] text-cyan-100 lcars-scanlines">
      <div className="holo-panel flex flex-col items-center gap-3 rounded-2xl px-8 py-6 text-center">
        <div className="h-2 w-24 overflow-hidden rounded-full bg-cyan-950/80">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-amber-400 shadow-[0_0_12px_rgba(255,159,28,0.8)]" />
        </div>
        <div className="font-lcars text-lg tracking-[0.2em] text-cyan-50 holo-glow-cyan">
          {label}
        </div>
        <div className="font-mono text-[10px] tracking-[0.22em] text-amber-300/85">
          {SITE_CONFIG.registry} // INITIALIZING 3D SUBSYSTEM
        </div>
      </div>
    </div>
  );
}

interface MarsPotatoNoticeProps {
  planet: PlanetConfig;
  isMuted: boolean;
  onToggleMute: () => void;
  onLaunchMars3D: () => void;
  onReturnToHub: () => void;
}

function MarsPotatoNotice({
  planet,
  isMuted,
  onToggleMute,
  onLaunchMars3D,
  onReturnToHub,
}: MarsPotatoNoticeProps) {
  return (
    <SectorShell
      planet={planet}
      isMuted={isMuted}
      onToggleMute={onToggleMute}
      onReturnToOrbit={onReturnToHub}
    >
      <div className="mx-auto max-w-2xl py-6">
        <div className="holo-panel-amber rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-500/15 text-amber-300">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <div className="font-mono text-[10px] tracking-[0.22em] text-amber-300 holo-glow-amber">
                POTATO MODE PROTECTION // 3D WEBGL GUARD
              </div>
              <h2 className="font-lcars text-2xl tracking-[0.14em] text-cyan-50 holo-glow-cyan">
                3D MINIGAME ON DEMAND
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-200/90 sm:text-base">
            <span className="font-semibold text-amber-200">Mars Base FPS Range</span> is an
            interactive 3D WebGL firing bay powered by Three.js. Because Potato Mode is active,
            the 3D engine has not been downloaded or started.
          </p>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-slate-950/60 px-3.5 py-2.5 font-mono text-[11px] text-cyan-200/90">
            <Cpu className="h-4 w-4 shrink-0 text-cyan-300" />
            <span>
              Best experienced on desktop with keyboard + mouse pointer lock. You can still launch
              it on demand below.
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                lcarsAudio.playChirp();
                onLaunchMars3D();
              }}
              className="holo-panel-amber flex cursor-pointer items-center gap-2 rounded-full border-amber-300/80 bg-amber-400/20 px-5 py-2.5 font-lcars text-sm font-bold tracking-[0.16em] text-amber-100 transition hover:bg-amber-400/35"
            >
              <Box className="h-4 w-4 text-cyan-300" />
              <span>LAUNCH 3D MARS RANGE</span>
            </button>

            <button
              type="button"
              onClick={() => {
                lcarsAudio.playChirp();
                onReturnToHub();
              }}
              className="holo-panel flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 font-lcars text-sm tracking-[0.16em] text-cyan-100 transition hover:border-cyan-300/80"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>RETURN TO HUB</span>
            </button>
          </div>
        </div>
      </div>
    </SectorShell>
  );
}

export default function App() {
  const [activeSectorId, setActiveSectorId] = useState<PlanetId | null>(() =>
    parseHashToPlanetId(window.location.hash)
  );
  const [divingPlanet, setDivingPlanet] = useState<PlanetConfig | null>(null);
  const [hoveredPlanet, setHoveredPlanet] = useState<PlanetConfig | null>(null);
  const [selectedAsteroid, setSelectedAsteroid] = useState<AsteroidTelemetry | null>(null);

  const [potatoPreference, setPotatoPreference] = useState<PotatoPreference>(() =>
    loadPotatoPreference()
  );
  const deviceDetection = useMemo(() => detectPotatoDevice(), []);
  const [lowFpsTriggered, setLowFpsTriggered] = useState(false);
  const [mars3DConfirmed, setMars3DConfirmed] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [orbitSpeed, setOrbitSpeed] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [isMuted, setIsMuted] = useState<boolean>(SITE_CONFIG.defaultAudioMuted);
  const [resetSignal, setResetSignal] = useState(0);

  const [intactAsteroids, setIntactAsteroids] = useState(220);
  const [totalAsteroids, setTotalAsteroids] = useState(220);
  const [nudgeSignal, setNudgeSignal] = useState(0);
  const [shatterSignal, setShatterSignal] = useState(0);
  const [respawnSignal, setRespawnSignal] = useState(0);

  const { isPotatoMode, potatoReason } = useMemo<{
    isPotatoMode: boolean;
    potatoReason: PotatoReason;
  }>(() => {
    if (potatoPreference === 'on') {
      return { isPotatoMode: true, potatoReason: 'manual' };
    }
    if (potatoPreference === 'off') {
      return { isPotatoMode: false, potatoReason: null };
    }
    if (deviceDetection.isPotato) {
      return { isPotatoMode: true, potatoReason: deviceDetection.reason };
    }
    if (lowFpsTriggered) {
      return { isPotatoMode: true, potatoReason: 'low-fps' };
    }
    return { isPotatoMode: false, potatoReason: null };
  }, [potatoPreference, deviceDetection, lowFpsTriggered]);

  const handleLowFpsDetected = useCallback(() => {
    setLowFpsTriggered(true);
    setDivingPlanet(null);
    setHoveredPlanet(null);
    setSelectedAsteroid(null);
  }, []);

  // Only monitor FPS while actively running the 3D solar system in 'auto' mode
  useLowFpsDetector(
    potatoPreference === 'auto' && !isPotatoMode && activeSectorId === null,
    handleLowFpsDetected
  );

  useEffect(() => {
    lcarsAudio.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    const onHashChange = () => {
      const nextSector = parseHashToPlanetId(window.location.hash);
      setActiveSectorId(nextSector);
      setDivingPlanet(null);
      setHoveredPlanet(null);
      setSelectedAsteroid(null);
      if (nextSector !== 'mars') {
        setMars3DConfirmed(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      lcarsAudio.setMuted(next);
      if (!next) {
        lcarsAudio.playChirp();
      }
      return next;
    });
  }, []);

  const handleEnablePotatoMode = useCallback(() => {
    lcarsAudio.playChirp();
    savePotatoPreference('on');
    setPotatoPreference('on');
    setDivingPlanet(null);
    setHoveredPlanet(null);
    setSelectedAsteroid(null);
    setMars3DConfirmed(false);
  }, []);

  const handleSwitchTo3D = useCallback(() => {
    lcarsAudio.playChirp();
    savePotatoPreference('off');
    setPotatoPreference('off');
    setLowFpsTriggered(false);
  }, []);

  const handleDirectNavigatePlanet = useCallback((planet: PlanetConfig) => {
    if (planet.externalUrl) {
      window.location.assign(planet.externalUrl);
      return;
    }
    window.location.hash = `#${planet.route}`;
    setActiveSectorId(planet.id);
    if (planet.id !== 'mars') {
      setMars3DConfirmed(false);
    }
  }, []);

  const handleTriggerDive = useCallback((planet: PlanetConfig) => {
    setSelectedAsteroid(null);
    setHoveredPlanet(null);
    setDivingPlanet(planet);
    lcarsAudio.playWarpDive();
  }, []);

  const handleDiveComplete = useCallback((planet: PlanetConfig) => {
    if (planet.externalUrl) {
      window.location.assign(planet.externalUrl);
      return;
    }
    window.location.hash = `#${planet.route}`;
    setActiveSectorId(planet.id);
    setDivingPlanet(null);
  }, []);

  const handleReturnToOrbit = useCallback(() => {
    window.location.hash = '#/';
    setActiveSectorId(null);
    setDivingPlanet(null);
    setHoveredPlanet(null);
    setSelectedAsteroid(null);
    setMars3DConfirmed(false);
  }, []);

  const handleIntactCountChange = useCallback((intact: number, total: number) => {
    setIntactAsteroids(intact);
    setTotalAsteroids(total);
  }, []);

  // Render destination sector page when navigated to a planet
  if (activeSectorId) {
    const planet = PLANET_BY_ID[activeSectorId];
    if (activeSectorId === 'sun') {
      return (
        <SunAboutPage
          planet={planet}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onReturnToOrbit={handleReturnToOrbit}
        />
      );
    }
    if (activeSectorId === 'earth') {
      return (
        <EarthMinecraftPage
          planet={planet}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onReturnToOrbit={handleReturnToOrbit}
        />
      );
    }
    if (activeSectorId === 'mars') {
      if (isPotatoMode && !mars3DConfirmed) {
        return (
          <MarsPotatoNotice
            planet={planet}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onLaunchMars3D={() => setMars3DConfirmed(true)}
            onReturnToHub={handleReturnToOrbit}
          />
        );
      }
      return (
        <Suspense fallback={<HolodeckLoadingScreen label="LOADING MARS TACTICAL BAY..." />}>
          <LazyMarsFpsPage
            planet={planet}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onReturnToOrbit={handleReturnToOrbit}
          />
        </Suspense>
      );
    }
    if (activeSectorId === 'jupiter') {
      return (
        <JupiterProjectsPage
          planet={planet}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onReturnToOrbit={handleReturnToOrbit}
        />
      );
    }
    return (
      <BlankSectorPage
        planet={planet}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onReturnToOrbit={handleReturnToOrbit}
      />
    );
  }

  // Render Potato Mode 2D LCARS Hub (ZERO Three.js / WebGL loaded or mounted)
  if (isPotatoMode) {
    return (
      <PotatoModeHome
        reason={potatoReason}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onSwitchTo3D={handleSwitchTo3D}
        onNavigatePlanet={handleDirectNavigatePlanet}
      />
    );
  }

  // Render 3D Heliocentric Solar System + Starfleet LCARS HUD
  return (
    <div className="relative h-dvh w-screen overflow-hidden overscroll-none select-none touch-none bg-[#02060d]">
      <Suspense fallback={<HolodeckLoadingScreen label="INITIALIZING 3D HOLODECK..." />}>
        <LazySolarSystemScene
          isPlaying={isPlaying}
          orbitSpeed={orbitSpeed}
          showGrid={showGrid}
          resetSignal={resetSignal}
          divingPlanetId={divingPlanet?.id ?? null}
          onTriggerDive={handleTriggerDive}
          onDiveComplete={handleDiveComplete}
          onHoverPlanetChange={setHoveredPlanet}
          selectedAsteroidId={selectedAsteroid?.id ?? null}
          onSelectAsteroid={setSelectedAsteroid}
          onIntactCountChange={handleIntactCountChange}
          nudgeSignal={nudgeSignal}
          shatterSignal={shatterSignal}
          respawnSignal={respawnSignal}
        />
      </Suspense>

      <LcarsHud
        hoveredPlanet={hoveredPlanet}
        divingPlanet={divingPlanet}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        orbitSpeed={orbitSpeed}
        onChangeOrbitSpeed={setOrbitSpeed}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((g) => !g)}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onResetView={() => setResetSignal((n) => n + 1)}
        onSelectPlanet={handleTriggerDive}
        intactAsteroids={intactAsteroids}
        totalAsteroids={totalAsteroids}
        onRespawnAsteroids={() => setRespawnSignal((n) => n + 1)}
        onEnablePotatoMode={handleEnablePotatoMode}
      />

      <AsteroidScannerPanel
        asteroid={selectedAsteroid}
        onNudge={() => setNudgeSignal((n) => n + 1)}
        onShatter={() => setShatterSignal((n) => n + 1)}
        onClose={() => {
          lcarsAudio.playChirp();
          setSelectedAsteroid(null);
        }}
      />

      <WarpOverlay divingPlanet={divingPlanet} />
    </div>
  );
}

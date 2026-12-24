import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Box,
  Cpu,
  Crosshair,
  ExternalLink,
  Gamepad2,
  Github,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PLANETS, type PlanetConfig, type PlanetId } from '../data/planets';
import { SITE_CONFIG, computeStardate } from '../data/siteConfig';
import { lcarsAudio } from '../audio/lcarsAudio';
import { formatPotatoReason, type PotatoReason } from '../utils/potatoMode';

interface PotatoModeHomeProps {
  reason: PotatoReason;
  isMuted: boolean;
  onToggleMute: () => void;
  onSwitchTo3D: () => void;
  onNavigatePlanet: (planet: PlanetConfig) => void;
}

const FEATURED_IDS: PlanetId[] = ['sun', 'earth', 'mars', 'jupiter'];

const FEATURED_DESCRIPTIONS: Record<'sun' | 'earth' | 'mars' | 'jupiter', string> = {
  sun: 'Commander dossier, background, technical profile & Starfleet portfolio overview.',
  earth: 'Custom Minecraft mods, datapacks, addons, and open-source creations.',
  mars: 'Interactive Mars Base tactical firing range & target practice (3D WebGL minigame).',
  jupiter: 'Desktop utilities, AI tools, and non-Minecraft software projects.',
};

interface StarNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  amber: boolean;
  alpha: number;
}

function ReactiveBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const pointer = {
      x: width * 0.5,
      y: height * 0.35,
      active: false,
    };

    const nodeCount = width < 640 ? 22 : 36;
    const nodes: StarNode[] = Array.from({ length: nodeCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      radius: idx % 5 === 0 ? 2.1 : 1.3,
      amber: idx % 4 === 0,
      alpha: 0.35 + Math.random() * 0.45,
    }));

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      if (glowRef.current) {
        glowRef.current.style.setProperty('--mx', `${event.clientX}px`);
        glowRef.current.style.setProperty('--my', `${event.clientY}px`);
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      // Update & draw drifting star-nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (animate) {
          if (pointer.active) {
            const dx = n.x - pointer.x;
            const dy = n.y - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 4 && distSq < 22000) {
              const dist = Math.sqrt(distSq);
              const force = ((148 - dist) / 148) * 0.08;
              n.x += (dx / dist) * force;
              n.y += (dy / dist) * force;
            }
          }

          n.x += n.vx;
          n.y += n.vy;

          if (n.x < -12) n.x = width + 12;
          if (n.x > width + 12) n.x = -12;
          if (n.y < -12) n.y = height + 12;
          if (n.y > height + 12) n.y = -12;
        }
      }

      // Subtle 2D holographic links between nearby nodes
      const maxLinkDist = width < 640 ? 105 : 135;
      const maxLinkDistSq = maxLinkDist * maxLinkDist;
      ctx.lineWidth = 0.75;

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxLinkDistSq) {
            const opacity = (1 - Math.sqrt(dSq) / maxLinkDist) * 0.16;
            ctx.strokeStyle = `rgba(56, 189, 248, ${opacity.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw cold steel-blue & frost-silver nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        ctx.fillStyle = n.amber
          ? `rgba(186, 214, 244, ${(n.alpha * 0.85).toFixed(2)})`
          : `rgba(125, 195, 245, ${(n.alpha * 0.78).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (prefersReducedMotion) {
      drawFrame(false);
      window.addEventListener('resize', resize);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let lastTime = 0;
    const loop = (now: number) => {
      if (!document.hidden && now - lastTime >= 28) {
        lastTime = now;
        drawFrame(true);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    rafId = window.requestAnimationFrame(loop);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Subtle 2D astrometrics scan grid */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.11) 1px, transparent 1px)',
          backgroundSize: '52px 52px',
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 35%, black 20%, transparent 100%)',
        }}
      />

      {/* Pointer-reactive holographic radial glow */}
      <div
        ref={glowRef}
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(520px circle at var(--mx, 50%) var(--my, 28%), rgba(56, 189, 248, 0.16), rgba(255, 159, 28, 0.05) 38%, transparent 72%)',
        }}
      />

      {/* Lightweight 2D drifting star-nodes canvas (zero WebGL) */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

function getFeaturedIcon(id: PlanetId) {
  switch (id) {
    case 'sun':
      return <User className="h-5 w-5" />;
    case 'earth':
      return <Gamepad2 className="h-5 w-5" />;
    case 'mars':
      return <Crosshair className="h-5 w-5" />;
    default:
      return <Sparkles className="h-5 w-5" />;
  }
}

export function PotatoModeHome({
  reason,
  isMuted,
  onToggleMute,
  onSwitchTo3D,
  onNavigatePlanet,
}: PotatoModeHomeProps) {
  const [stardate, setStardate] = useState(() => computeStardate());

  useEffect(() => {
    const id = window.setInterval(() => setStardate(computeStardate()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const featuredPlanets = FEATURED_IDS.map(
    (id) => PLANETS.find((p) => p.id === id)!
  );
  const secondaryPlanets = PLANETS.filter(
    (p) => !FEATURED_IDS.includes(p.id)
  );

  const isAutoActivated =
    reason === 'mobile' ||
    reason === 'low-spec' ||
    reason === 'no-webgl' ||
    reason === 'low-fps';

  const handleCardClick = (planet: PlanetConfig) => {
    lcarsAudio.playChirp();
    onNavigatePlanet(planet);
  };

  return (
    <div className="relative h-screen w-full overflow-y-auto overflow-x-hidden bg-[#030712] text-slate-100 lcars-scanlines">
      <ReactiveBackdrop />

      {/* Subtle holographic viewport corner brackets */}
      <div className="pointer-events-none fixed inset-2.5 z-10 hidden sm:block">
        <div className="absolute top-0 left-0 h-4 w-4 border-t border-l border-slate-400/35" />
        <div className="absolute top-0 right-0 h-4 w-4 border-t border-r border-slate-400/35" />
        <div className="absolute bottom-0 left-0 h-4 w-4 border-b border-l border-slate-400/35" />
        <div className="absolute bottom-0 right-0 h-4 w-4 border-b border-r border-slate-400/35" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-3.5 py-4 sm:px-6 sm:py-6">
        {/* TOP HOLOGRAPHIC LCARS HEADER */}
        <header className="flex flex-wrap items-start gap-2.5 sm:gap-3">
          {/* Cold brushed-steel LCARS curved elbow */}
          <div className="flex min-w-0 max-w-full items-stretch">
            <div className="w-3.5 shrink-0 rounded-tl-[22px] rounded-bl-sm bg-gradient-to-b from-slate-200/85 via-sky-300/60 to-slate-500/35 shadow-[0_0_12px_rgba(147,197,253,0.22)] sm:w-5" />
            <div className="holo-panel-amber flex min-w-0 flex-col justify-between rounded-tr-xl rounded-br-sm border-l-0 px-3 py-1.5 sm:px-3.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] tracking-[0.22em] text-sky-200/85">
                  {SITE_CONFIG.registry}
                </span>
                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-sky-300/90" />
              </div>
              <h1 className="font-lcars mt-0.5 break-words text-base leading-tight tracking-[0.12em] text-slate-50 holo-glow-cyan sm:text-2xl sm:leading-none sm:tracking-[0.14em]">
                {SITE_CONFIG.title}
              </h1>
            </div>
          </div>

          {/* Cold segmented telemetry conduit */}
          <div className="mt-1 hidden flex-1 items-center gap-2 self-start md:flex">
            <div className="h-1.5 w-12 rounded-full bg-slate-400/55" />
            <div className="h-[1px] flex-1 bg-gradient-to-r from-sky-300/50 via-slate-400/25 to-transparent" />
            <div className="holo-panel flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[11px] text-slate-200">
              <span className="text-slate-400">STARDATE</span>
              <span className="text-sky-200">{stardate}</span>
            </div>
          </div>

          {/* Top-right holographic utility pills */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Enable Holographic Audio' : 'Mute Holographic Audio'}
              className={`holo-panel flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition ${
                !isMuted
                  ? 'border-sky-300/60 text-sky-100'
                  : 'border-slate-700/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isMuted ? 'AUDIO OFF' : 'AUDIO ON'}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchTo3D}
              className="holo-panel-amber flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 font-lcars text-xs tracking-[0.14em] text-sky-100 transition hover:border-sky-300/75 hover:bg-sky-400/15 sm:text-sm"
            >
              <Box className="h-3.5 w-3.5 text-sky-300" />
              <span>SWITCH TO 3D</span>
            </button>
          </div>
        </header>

        {/* Mobile Stardate + Potato Mode Status Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[11px] tracking-wider ${
              isAutoActivated
                ? 'holo-panel-amber text-sky-100'
                : 'holo-panel text-slate-200'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span>
              POTATO MODE ACTIVE · {formatPotatoReason(reason)}
            </span>
          </div>

          <div className="holo-panel flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] text-slate-200 md:hidden">
            <span className="text-slate-400">STARDATE</span>
            <span className="text-sky-200">{stardate}</span>
          </div>
        </div>

        {/* MAIN PORTFOLIO LINK CARDS */}
        <main className="mt-6 flex-1 space-y-8 pb-6">
          {/* Active / Featured Destinations */}
          <section aria-labelledby="featured-sectors-heading">
            <div className="mb-3.5 flex items-center gap-3">
              <div className="h-5 w-1.5 rounded-full bg-sky-300/80" />
              <h2
                id="featured-sectors-heading"
                className="font-lcars text-lg tracking-[0.18em] text-slate-100 sm:text-xl"
              >
                ACTIVE DESTINATIONS
              </h2>
              <div className="h-px flex-1 bg-gradient-to-r from-sky-300/35 to-transparent" />
              <span className="font-mono text-[10px] tracking-widest text-sky-300/80">
                0{featuredPlanets.length} ONLINE
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredPlanets.map((planet) => {
                const isMars = planet.id === 'mars';
                const isEarth = planet.id === 'earth';
                const description =
                  FEATURED_DESCRIPTIONS[planet.id as 'sun' | 'earth' | 'mars' | 'jupiter'];

                return (
                  <article
                    key={planet.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleCardClick(planet)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleCardClick(planet);
                      }
                    }}
                    onMouseEnter={() => lcarsAudio.playHoverTick()}
                    className="holo-panel group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-1 hover:border-cyan-300/80 hover:shadow-[0_0_28px_rgba(56,189,248,0.26)] focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    {/* Top accent bar */}
                    <div
                      className="h-1.5 w-full"
                      style={{
                        backgroundColor: planet.accentColor,
                        boxShadow: `0 0 14px ${planet.accentColor}99`,
                      }}
                    />

                    <div className="flex flex-1 flex-col p-5">
                      {/* Card header row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-xl border bg-slate-950/70"
                            style={{
                              borderColor: `${planet.accentColor}88`,
                              color: planet.accentColor,
                              boxShadow: `0 0 14px ${planet.accentColor}33`,
                            }}
                          >
                            {getFeaturedIcon(planet.id)}
                          </div>
                          <div>
                            <div className="font-mono text-[10px] tracking-[0.2em] text-cyan-300/80">
                              {planet.sectorCode}
                            </div>
                            <h3 className="font-lcars text-xl tracking-[0.14em] text-cyan-50 holo-glow-cyan leading-tight">
                              {planet.name}
                            </h3>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <span
                            className="rounded-full border px-2 py-0.5 font-mono text-[9px] tracking-widest"
                            style={{
                              borderColor: `${planet.accentColor}77`,
                              color: planet.accentColor,
                              backgroundColor: `${planet.accentColor}16`,
                            }}
                          >
                            {isMars ? '3D WEBGL' : planet.status}
                          </span>
                        </div>
                      </div>

                      {/* Destination title */}
                      <div className="mt-3 font-lcars text-base tracking-[0.15em] text-sky-200">
                        {planet.destinationLabel}
                      </div>

                      {/* Clean description */}
                      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-300/90">
                        {description}
                      </p>

                      {/* Footer action row */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-cyan-400/20 pt-3">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tracking-wider text-cyan-200 transition group-hover:text-amber-200">
                          <span>OPEN SECTOR</span>
                          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>

                        {isEarth && (
                          <a
                            href={SITE_CONFIG.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => {
                              e.stopPropagation();
                              lcarsAudio.playChirp();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/45 bg-cyan-950/60 px-2.5 py-1 font-mono text-[10px] text-cyan-200 transition hover:border-amber-300/80 hover:text-amber-200"
                          >
                            <Github className="h-3 w-3" />
                            <span>@{SITE_CONFIG.githubUsername}</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                          </a>
                        )}

                        {isMars && (
                          <span className="font-mono text-[10px] text-rose-300/90">
                            ON-DEMAND 3D
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Secondary / Unassigned Sector Cards */}
          <section aria-labelledby="unassigned-sectors-heading">
            <div className="mb-3 flex items-center gap-3">
              <div className="h-4 w-1.5 rounded-full bg-cyan-400/75 shadow-[0_0_10px_rgba(56,189,248,0.65)]" />
              <h2
                id="unassigned-sectors-heading"
                className="font-lcars text-base tracking-[0.18em] text-cyan-100/90 sm:text-lg"
              >
                OTHER SECTORS
              </h2>
              <div className="h-px flex-1 bg-gradient-to-r from-cyan-400/30 to-transparent" />
              <span className="font-mono text-[10px] tracking-widest text-cyan-300/70">
                0{secondaryPlanets.length} STANDBY
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {secondaryPlanets.map((planet) => (
                <button
                  key={planet.id}
                  type="button"
                  onClick={() => handleCardClick(planet)}
                  onMouseEnter={() => lcarsAudio.playHoverTick()}
                  className="holo-panel group flex cursor-pointer items-stretch overflow-hidden rounded-xl text-left opacity-85 transition-all duration-150 hover:translate-x-0.5 hover:border-cyan-300/70 hover:opacity-100"
                >
                  <span
                    className="w-2 shrink-0 transition-all group-hover:w-2.5"
                    style={{
                      backgroundColor: planet.accentColor,
                      boxShadow: `0 0 10px ${planet.accentColor}88`,
                    }}
                  />
                  <div className="flex flex-1 items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-lcars text-base tracking-[0.14em] text-cyan-50 holo-glow-cyan">
                          {planet.name}
                        </span>
                        <span className="font-mono text-[10px] text-cyan-300/70">
                          {planet.sectorCode}
                        </span>
                      </div>
                      <div className="truncate font-mono text-[10px] tracking-wider text-slate-400">
                        {planet.destinationLabel}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-cyan-300/60 transition group-hover:text-amber-300" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </main>

        {/* Compact Starfleet Footer */}
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-cyan-400/20 pt-3 font-mono text-[10px] text-cyan-200/65">
          <span>
            {SITE_CONFIG.subtitle} · 2D POTATO MODE (ZERO WEBGL)
          </span>
          <a
            href={SITE_CONFIG.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-cyan-300 transition hover:text-amber-300"
          >
            <Github className="h-3.5 w-3.5" />
            <span>GITHUB.COM/{SITE_CONFIG.githubUsername.toUpperCase()}</span>
          </a>
        </footer>
      </div>
    </div>
  );
}

import { Download, ExternalLink, FolderKanban, Github, Globe } from 'lucide-react';
import type { PlanetConfig } from '../data/planets';
import { OTHER_PROJECTS } from '../data/otherProjects';
import { SITE_CONFIG } from '../data/siteConfig';
import { lcarsAudio } from '../audio/lcarsAudio';
import { SectorShell } from './SectorShell';

interface JupiterProjectsPageProps {
  planet: PlanetConfig;
  isMuted: boolean;
  onToggleMute: () => void;
  onReturnToOrbit: () => void;
}

export function JupiterProjectsPage({
  planet,
  isMuted,
  onToggleMute,
  onReturnToOrbit,
}: JupiterProjectsPageProps) {
  return (
    <SectorShell
      planet={planet}
      isMuted={isMuted}
      onToggleMute={onToggleMute}
      onReturnToOrbit={onReturnToOrbit}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <div className="font-mono text-[11px] tracking-[0.2em] text-sky-300/85">
            SOL-05 // GENERAL SOFTWARE ARCHIVE
          </div>
          <h2 className="font-lcars text-2xl sm:text-3xl tracking-[0.12em] text-slate-50">
            OTHER PROJECTS
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={SITE_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => lcarsAudio.playChirp()}
            className="holo-panel-amber inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-mono text-xs text-sky-100 hover:bg-sky-400/15 transition"
          >
            <Github className="w-3.5 h-3.5 text-sky-300" />
            <span>@{SITE_CONFIG.githubUsername}</span>
            <ExternalLink className="w-3 h-3 opacity-80" />
          </a>
          <div className="font-mono text-xs px-3 py-1.5 rounded-full bg-slate-900/75 border border-slate-700/80 text-slate-300">
            {OTHER_PROJECTS.length} LOGGED
          </div>
        </div>
      </div>

      {/* Starfleet Holographic GitHub Uplink Banner */}
      <a
        href={SITE_CONFIG.githubUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => lcarsAudio.playChirp()}
        className="holo-panel group mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 transition hover:border-sky-300/60"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600/60 bg-slate-900/70 text-sky-200 group-hover:border-sky-300/60 transition">
            <Github className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-[10px] tracking-[0.22em] text-sky-300/85">
              SOL-05 // SOURCE REPOSITORY UPLINK
            </div>
            <div className="font-lcars text-xl tracking-[0.12em] text-slate-50 mt-0.5">
              GITHUB — {SITE_CONFIG.githubUsername}
            </div>
            <div className="font-mono text-xs text-slate-400">
              github.com/{SITE_CONFIG.githubUsername}
            </div>
          </div>
        </div>

        <span className="holo-panel-amber inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-lcars text-sm font-bold tracking-[0.16em] text-sky-100 group-hover:bg-sky-400/15 transition">
          <span>OPEN GITHUB</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </span>
      </a>

      {OTHER_PROJECTS.length === 0 ? (
        <section className="holo-panel rounded-2xl border-dashed p-10 sm:p-14 text-center">
          <FolderKanban className="w-10 h-10 text-amber-400/80 mx-auto mb-3" />
          <h3 className="font-lcars text-2xl tracking-[0.14em] text-slate-100">
            PROJECT GRID READY
          </h3>
          <p className="max-w-md mx-auto mt-2 font-mono text-xs sm:text-sm text-slate-400 leading-relaxed">
            No projects logged yet. Add entries to{' '}
            <code className="text-amber-300">src/data/otherProjects.ts</code> and they will
            automatically appear here as Starfleet project cards.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {OTHER_PROJECTS.map((proj) => (
            <article
              key={proj.id}
              className="holo-panel flex flex-col justify-between rounded-xl p-4 transition hover:border-sky-300/55"
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-sky-300">{proj.stack}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-900/80 border border-slate-700/80 text-slate-300">
                    {proj.status}
                  </span>
                </div>
                <div className="font-mono text-[10px] tracking-wider text-slate-400 mt-1">
                  {proj.category}
                </div>
                <h3 className="font-lcars text-2xl tracking-wider text-white mt-1">
                  {proj.title}
                </h3>
                <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{proj.summary}</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {proj.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-slate-900/85 border border-slate-700 font-mono text-[10px] text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {(proj.repoUrl || proj.downloadUrl || proj.liveUrl) && (
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-cyan-400/20">
                  {proj.repoUrl && (
                    <a
                      href={proj.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => lcarsAudio.playChirp()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-400/12 border border-sky-300/45 font-mono text-[11px] text-sky-100 hover:bg-sky-400/22 transition"
                    >
                      SOURCE <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {proj.downloadUrl && (
                    <a
                      href={proj.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => lcarsAudio.playChirp()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-600/70 font-mono text-[11px] text-slate-200 hover:border-sky-300/55 transition"
                    >
                      <Download className="w-3 h-3" /> RELEASES
                    </a>
                  )}
                  {proj.liveUrl && (
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => lcarsAudio.playChirp()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/50 font-mono text-[11px] text-emerald-200 hover:bg-emerald-400/30 transition"
                    >
                      <Globe className="w-3 h-3" /> LIVE
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </SectorShell>
  );
}

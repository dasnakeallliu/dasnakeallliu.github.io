/**
 * Starfleet Holographic Audio Engine powered by real CC0 sci-fi samples
 * (Kenney Sci-Fi Sounds & Interface Sounds) decoded via Web Audio API.
 * All paths use import.meta.env.BASE_URL for GitHub Pages compatibility.
 */
type SoundKey =
  | 'ui_click'
  | 'ui_hover'
  | 'scan_lock'
  | 'tractor_beam'
  | 'phaser_beam'
  | 'asteroid_shatter'
  | 'warp_engage'
  | 'bridge_hum';

const SOUND_FILES: Record<SoundKey, string> = {
  ui_click: 'audio/ui_click.wav',
  ui_hover: 'audio/ui_hover.wav',
  scan_lock: 'audio/scan_lock.wav',
  tractor_beam: 'audio/tractor_beam.ogg',
  phaser_beam: 'audio/phaser_beam.ogg',
  asteroid_shatter: 'audio/asteroid_shatter.ogg',
  warp_engage: 'audio/warp_engage.ogg',
  bridge_hum: 'audio/bridge_hum.ogg',
};

class LcarsAudioEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loading = new Map<SoundKey, Promise<AudioBuffer | null>>();
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private muted = true;
  private lastHoverAt = 0;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopAmbientHum();
    } else {
      this.startAmbientHum();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private async loadBuffer(key: SoundKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const existing = this.loading.get(key);
    if (existing) return existing;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const url = `${import.meta.env.BASE_URL}${SOUND_FILES[key]}`;
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.buffers.set(key, buf);
        return buf;
      })
      .catch(() => null);

    this.loading.set(key, promise);
    return promise;
  }

  private playSample(
    key: SoundKey,
    options: {
      volume?: number;
      playbackRate?: number;
      delay?: number;
      maxDuration?: number;
      fadeOut?: number;
    } = {}
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const {
      volume = 0.35,
      playbackRate = 1,
      delay = 0,
      maxDuration,
      fadeOut = 0.15,
    } = options;

    void this.loadBuffer(key).then((buffer) => {
      if (!buffer || this.muted) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;

      const start = ctx.currentTime + delay;
      gain.gain.setValueAtTime(volume, start);

      source.connect(gain);
      gain.connect(ctx.destination);

      if (maxDuration !== undefined) {
        const stopAt = start + maxDuration;
        gain.gain.setValueAtTime(volume, Math.max(start, stopAt - fadeOut));
        gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
        source.start(start);
        source.stop(stopAt + 0.02);
      } else {
        source.start(start);
      }
    });
  }

  private startAmbientHum() {
    if (this.muted || this.ambientSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    void this.loadBuffer('bridge_hum').then((buffer) => {
      if (!buffer || this.muted || this.ambientSource) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = 0.78;

      filter.type = 'lowpass';
      filter.frequency.value = 260;

      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.065, ctx.currentTime + 1.2);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.ambientSource = source;
      this.ambientGain = gain;
    });
  }

  private stopAmbientHum() {
    if (!this.ambientSource || !this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    try {
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setValueAtTime(Math.max(0.0001, this.ambientGain.gain.value), now);
      this.ambientGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      const src = this.ambientSource;
      window.setTimeout(() => {
        try {
          src.stop();
        } catch {
          // already stopped
        }
      }, 380);
    } catch {
      // ignore
    }
    this.ambientSource = null;
    this.ambientGain = null;
  }

  /** Crisp holographic glass UI click */
  public playChirp() {
    this.playSample('ui_click', { volume: 0.28, playbackRate: 1.05 });
  }

  /** Subtle holographic reticle hover tick (throttled) */
  public playHoverTick() {
    const now = performance.now();
    if (now - this.lastHoverAt < 80) return;
    this.lastHoverAt = now;
    this.playSample('ui_hover', { volume: 0.14, playbackRate: 1.15 });
  }

  /** Starfleet tactical sensor lock confirmation */
  public playScanLock() {
    this.playSample('scan_lock', { volume: 0.32, playbackRate: 0.96 });
  }

  /** Deep sci-fi force-field tractor beam pulse */
  public playTractorBeam() {
    this.playSample('tractor_beam', {
      volume: 0.42,
      playbackRate: 0.92,
      maxDuration: 0.95,
      fadeOut: 0.25,
    });
  }

  /** Sci-fi phaser beam + rocky asteroid shatter */
  public playPhaserBurst() {
    this.playSample('phaser_beam', { volume: 0.34, playbackRate: 0.95 });
    this.playSample('asteroid_shatter', {
      volume: 0.38,
      playbackRate: 0.88,
      delay: 0.14,
    });
  }

  /** Deep starship warp engine surge timed with the dive-in animation */
  public playWarpDive() {
    this.playSample('warp_engage', {
      volume: 0.44,
      playbackRate: 1.1,
      maxDuration: 1.4,
      fadeOut: 0.35,
    });
  }
}

export const lcarsAudio = new LcarsAudioEngine();

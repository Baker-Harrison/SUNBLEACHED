// AAA Stylized Procedural Audio Engine:
// DynamicsCompressor + separate SFX/Music buses + spatialized zombie groans + ambient sunset soundscape

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.compressor = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.sfxVolume = 0.8;
    this.musicVolume = 0.5;
    this.noiseBuffer = null;
    this.ambientStarted = false;
    this.windGain = null;
    this.padGain = null;
  }

  _ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.compressor);

      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._ensureAmbient();
    return true;
  }

  _ensureAmbient() {
    if (this.ambientStarted || !this.ctx) return;
    this.ambientStarted = true;

    // Gentle golden-hour suburban wind bed
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.2;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.045;
    windSrc.connect(windFilter).connect(this.windGain).connect(this.musicGain);
    windSrc.start();

    // Warm Firewatch-style golden-hour acoustic/synth drone pad (D major 9th)
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.055;
    this.padGain.connect(this.musicGain);

    [146.83, 220.0, 277.18, 329.63].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      const g = this.ctx.createGain();
      g.gain.value = 0.25;
      osc.connect(lp).connect(g).connect(this.padGain);
      osc.start();
    });
  }

  setVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume;
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume;
  }

  setAmbientIntensity(isMenuOrEnd) {
    if (!this.padGain || !this.ctx) return;
    const target = isMenuOrEnd ? 0.08 : 0.032;
    this.padGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.6);
  }

  playUIClick() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playShot(profile = 'pistol') {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;

    const cfg = {
      pistol:  { f0: 195, f1: 42, dur: 0.13, bp: 1650, vol: 0.65, tail: 0.24 },
      smg:     { f0: 255, f1: 70, dur: 0.08, bp: 2250, vol: 0.48, tail: 0.14 },
      shotgun: { f0: 130, f1: 26, dur: 0.23, bp: 800,  vol: 0.92, tail: 0.38 },
      magnum:  { f0: 158, f1: 30, dur: 0.21, bp: 1180, vol: 0.88, tail: 0.35 },
      rifle:   { f0: 215, f1: 46, dur: 0.15, bp: 1900, vol: 0.72, tail: 0.28 },
    }[profile] || { f0: 195, f1: 42, dur: 0.13, bp: 1650, vol: 0.65, tail: 0.24 };

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(cfg.f0, now);
    osc.frequency.exponentialRampToValueAtTime(cfg.f1, now + cfg.dur);
    og.gain.setValueAtTime(cfg.vol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur + 0.02);
    osc.connect(og).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + cfg.dur + 0.03);

    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(cfg.bp, now);
    bp.Q.value = 0.75;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(cfg.vol * 1.05, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur * 0.85);
    crack.connect(bp).connect(cg).connect(this.sfxGain);
    crack.start(now);
    crack.stop(now + cfg.dur);

    const tail = this.ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(200, now + cfg.tail);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(cfg.vol * 0.30, now + 0.02);
    tg.gain.exponentialRampToValueAtTime(0.001, now + cfg.tail);
    tail.connect(lp).connect(tg).connect(this.sfxGain);
    tail.start(now);
    tail.stop(now + cfg.tail + 0.02);
  }

  playZombieGroan(pan = 0, proximity = 0.5, isHeavy = false) {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = isHeavy ? 68 : 112 + Math.random() * 28;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.76, now + 0.42);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = isHeavy ? 280 : 480;

    const g = this.ctx.createGain();
    const vol = Math.max(0.02, proximity * (isHeavy ? 0.22 : 0.13));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      osc.connect(lp).connect(g).connect(panner).connect(this.sfxGain);
    } else {
      osc.connect(lp).connect(g).connect(this.sfxGain);
    }
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playExplosion() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.42);
    og.gain.setValueAtTime(0.85, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(og).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.5);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(650, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.48);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.68, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    src.connect(lp).connect(ng).connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.55);
  }

  playShove() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(180, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp).connect(g).connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.18);
  }

  playHeal() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.16, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.26);
    });
  }

  playRotorThump() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(lp).connect(g).connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.1);
  }

  playHit(isHead = false) {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isHead ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isHead ? 1580 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(isHead ? 2180 : 280, now + 0.055);
    g.gain.setValueAtTime(isHead ? 0.24 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playHurt() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playChestOpen() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.25);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.28);
    });
  }

  playLevelUp() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.20, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.38);
    });
  }

  playAchievement() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [659.25, 987.77].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.34);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.36);
    });
  }

  playDryFire() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.025);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playMagOut() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(900, now + 0.09);
    bp.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(bp).connect(g).connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  playMagIn() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playSlideRack() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    s.connect(bp).connect(g).connect(this.sfxGain);
    s.start(now);
    s.stop(now + 0.18);
  }

  playFootstep(isSprint = false) {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = isSprint ? 420 : 290;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isSprint ? 0.14 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(lp).connect(g).connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.08);
  }
}

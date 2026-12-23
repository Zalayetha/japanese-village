// Subtle synthesized Japanese diorama sound effects via Web Audio API (zero external assets)

class DioramaSound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  _ensureContext() {
    if (!this.enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled) {
      this.playTone(659.25, 0.14, 'sine', 0.05);
    }
  }

  playTone(freq, duration = 0.25, type = 'sine', volume = 0.07, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Cute soft cat chirp ("nya~")
  playMeow() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.24);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  // Bubbly water drop + tiny splash
  playSplash() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Water plop drop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // Subtle secondary bubble
    this.playTone(620, 0.09, 'sine', 0.04, 0.07);
  }

  // Warm lantern toggle bell
  playLantern(isOn) {
    if (isOn) {
      this.playTone(587.33, 0.32, 'sine', 0.06, 0);     // D5
      this.playTone(880.0,  0.40, 'sine', 0.045, 0.05); // A5
    } else {
      this.playTone(440.0,  0.22, 'sine', 0.05, 0);     // A4
    }
  }

  // Delicate Japanese furin wind-chime for tea-house
  playFurin(isOn) {
    const notes = isOn ? [1046.5, 1318.5, 1567.98] : [783.99, 659.25];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.55, 'sine', 0.04, idx * 0.055);
    });
  }

  // Soft sakura petal breeze twinkle (Japanese pentatonic)
  playSakuraBreeze() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    // Gentle filtered breeze whoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.Q.setValueAtTime(1.2, ctx.currentTime);

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Pentatonic sakura sparkle
    this.playTone(880.0, 0.32, 'sine', 0.035, 0.03);
    this.playTone(987.77, 0.38, 'sine', 0.03, 0.11);
    this.playTone(1318.5, 0.42, 'sine', 0.025, 0.19);
  }

  // Subtle serene pluck on Day <-> Dusk switch
  playThemeSwitch(isDark) {
    if (isDark) {
      this.playTone(659.25, 0.35, 'sine', 0.045, 0);
      this.playTone(493.88, 0.45, 'sine', 0.04, 0.08);
    } else {
      this.playTone(493.88, 0.30, 'sine', 0.04, 0);
      this.playTone(659.25, 0.40, 'sine', 0.045, 0.07);
    }
  }
}

export const sound = new DioramaSound();

// WebAudio synth only: engine, drift noise and item cues. No audio assets.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.driftGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc = [0, 7].map((detune) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 70;
      osc.detune.value = detune;
      osc.connect(this.engineFilter);
      osc.start();
      return osc;
    });

    // Drift: looping filtered noise.
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    band.Q.value = 0.8;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    noise.connect(band).connect(this.driftGain).connect(this.master);
    noise.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  update(speedPct, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 65 + speedPct * 215;
    for (const osc of this.engineOsc) osc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedPct * 1900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedPct * 0.045 : 0, t, 0.1);
    this.driftGain.gain.setTargetAtTime(drifting ? 0.11 : 0, t, 0.05);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  cue(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'beep': this.tone(440, 0.16, 'square', 0.12); break;
      case 'go': this.tone(880, 0.5, 'square', 0.16); break;
      case 'pickup': this.tone(880, 0.12, 'sine', 0.16); this.tone(1318, 0.18, 'sine', 0.16, 0.09); break;
      case 'turbo': case 'boost': this.tone(220, 0.55, 'sawtooth', 0.13, 0, 990); break;
      case 'shield': case 'shieldBlock': this.tone(660, 0.3, 'sine', 0.15, 0, 990); break;
      case 'slick': this.tone(330, 0.28, 'sine', 0.13, 0, 130); break;
      case 'rocket': this.tone(392, 0.6, 'sawtooth', 0.11, 0, 1568); break;
      case 'spin': this.tone(720, 0.6, 'triangle', 0.16, 0, 140); break;
      case 'lap': this.tone(784, 0.14, 'square', 0.11); this.tone(1046, 0.22, 'square', 0.11, 0.12); break;
      case 'finish':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'square', 0.13, i * 0.15));
        break;
      default: break;
    }
  }
}

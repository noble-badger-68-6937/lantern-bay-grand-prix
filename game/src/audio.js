// Synthesized WebAudio: kart engine, drift screech, item chimes, countdown
// beeps, rocket whoosh and a finish fanfare. No audio files, no network.
export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // engine: two detuned saws through a lowpass, pitch follows speed
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  engine(speedPct, racing, drifting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPct * 210;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedPct * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedPct * 0.05 : 0, t, 0.1);
    if (drifting && Math.random() < 0.3) this.noise(0.08, 2400, 0.03);
  }
  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  noise(dur, freq, vol) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, (this.ctx.sampleRate * dur) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12); }
  pickup() { this.tone(880, 0.12, 'sine', 0.16); this.tone(1318, 0.18, 'sine', 0.16, null, 0.07); }
  boost() { this.noise(0.5, 900, 0.14); this.tone(220, 0.45, 'sawtooth', 0.08, 660); }
  shield() { this.tone(660, 0.3, 'sine', 0.14, 990); }
  slick() { this.tone(300, 0.25, 'sine', 0.12, 140); }
  rocket() { this.noise(0.7, 1600, 0.12); this.tone(500, 0.6, 'sawtooth', 0.06, 1500); }
  spin() { this.tone(700, 0.7, 'square', 0.1, 160); this.noise(0.5, 700, 0.1); }
  bump() { this.noise(0.12, 300, 0.14); }
  lap(final) {
    this.tone(784, 0.16, 'triangle', 0.16);
    this.tone(final ? 1175 : 988, 0.28, 'triangle', 0.16, null, 0.14);
  }
  fanfare(won) {
    const notes = won ? [523, 659, 784, 1047, 784, 1047] : [392, 523, 659, 784];
    notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.17, null, i * 0.15));
  }
}

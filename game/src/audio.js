// Fully procedural Web Audio: no files. The engine is two layers — a
// low sawtooth "putter" and a filtered noise "prop wash" — crossfaded
// by speed with an equal-power curve, plus a wind layer, one-shot
// chimes for rings/drops, a touchdown thud, and a crash crunch.
// Directional effects run through StereoPannerNodes. The context is
// created lazily and resumed on the first user gesture; mute persists.
import { clamp } from './util.js';

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('lanternMailMuted') === '1';
    this.started = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);

    // Engine layer A: sawtooth putter through a lowpass.
    this.engOsc = ctx.createOscillator();
    this.engOsc.type = 'sawtooth';
    this.engOsc.frequency.value = 42;
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 320;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engOsc.connect(this.engFilter).connect(this.engGain).connect(this.master);
    this.engOsc.start();

    // Engine layer B + wind: looped noise buffers.
    const noiseBuf = this.makeNoise(2);
    this.propSrc = ctx.createBufferSource();
    this.propSrc.buffer = noiseBuf; this.propSrc.loop = true;
    this.propFilter = ctx.createBiquadFilter();
    this.propFilter.type = 'bandpass';
    this.propFilter.frequency.value = 700;
    this.propFilter.Q.value = 0.8;
    this.propGain = ctx.createGain();
    this.propGain.gain.value = 0;
    this.propSrc.connect(this.propFilter).connect(this.propGain).connect(this.master);
    this.propSrc.start();

    this.windSrc = ctx.createBufferSource();
    this.windSrc.buffer = noiseBuf; this.windSrc.loop = true;
    this.windSrc.playbackRate.value = 0.6;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 500;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.windSrc.start();
    this.started = true;
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('lanternMailMuted', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  // Called every frame with the flight state; gains use equal-power
  // crossfade between the putter (low speed) and prop wash (high speed).
  update(flight) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const spd = clamp(flight.speed / 49, 0, 1);
    const rpm = 0.25 + flight.throttle * 0.75;
    this.engOsc.frequency.setTargetAtTime(38 + rpm * 66 + spd * 22, t, 0.08);
    this.engFilter.frequency.setTargetAtTime(240 + rpm * 500, t, 0.1);
    const x = clamp(spd * 1.15, 0, 1);
    const gA = Math.cos(x * Math.PI / 2) * (0.05 + flight.throttle * 0.16);
    const gB = Math.sin(x * Math.PI / 2) * (0.02 + flight.throttle * 0.13);
    this.engGain.gain.setTargetAtTime(gA, t, 0.09);
    this.propGain.gain.setTargetAtTime(gB, t, 0.09);
    this.propFilter.frequency.setTargetAtTime(500 + spd * 900, t, 0.1);
    const wind = flight.onGround ? spd * 0.02 : 0.015 + spd * spd * 0.11;
    this.windGain.gain.setTargetAtTime(wind, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(380 + spd * 700, t, 0.12);
  }

  blip(freq, dur, gain = 0.12, type = 'sine', pan = 0, when = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = g;
    if (pan !== 0 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      node = p;
    }
    osc.connect(g);
    node.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  ringChime(pan = 0) { this.blip(880, 0.22, 0.1, 'sine', pan); this.blip(1318, 0.3, 0.08, 'sine', pan, 0.07); }
  dropChime(pan = 0) { this.blip(660, 0.18, 0.11, 'triangle', pan); this.blip(520, 0.26, 0.1, 'triangle', pan, 0.09); this.blip(990, 0.3, 0.07, 'sine', pan, 0.16); }
  radioClick() { this.blip(1250, 0.05, 0.05, 'square'); }
  touchdownThud(hard = false) {
    if (!this.ctx || this.muted) return;
    this.blip(72, hard ? 0.4 : 0.22, hard ? 0.4 : 0.22, 'sine');
    this.blip(190, 0.12, 0.1, 'triangle');
  }
  crash() {
    if (!this.ctx || this.muted) return;
    this.blip(55, 0.9, 0.5, 'sawtooth');
    this.blip(120, 0.5, 0.3, 'square');
    this.blip(300, 0.3, 0.15, 'sawtooth');
  }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.blip(f, 0.34, 0.09, 'triangle', 0, i * 0.11));
  }
}

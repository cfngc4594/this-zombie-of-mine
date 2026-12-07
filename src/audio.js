// Procedural Web Audio API Psychological Horror Soundscape
// Zero external asset dependencies; gracefully degrades if AudioContext is unavailable.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.phase = 'pre';
    this.ambientNodes = [];
    this.noiseBuffer = null;
    this.ambientTimer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(2.0);
      this.setPhase(this.phase);
    } catch {
      this.ctx = null;
    }
  }

  _createNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, length, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setPhase(phase) {
    this.phase = phase;
    if (!this.ctx || !this.master) return;
    this._stopAmbient();

    const now = this.ctx.currentTime;
    const ambGain = this.ctx.createGain();
    ambGain.gain.setValueAtTime(0.001, now);
    ambGain.connect(this.master);

    if (phase === 'pre') {
      // Warm sunlit major chord hum
      const freqs = [130.81, 196.0, 246.94];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.value = idx === 0 ? 0.055 : 0.022;
        osc.connect(g);
        g.connect(ambGain);
        osc.start(now);
        this.ambientNodes.push(osc, g);
      });
      ambGain.gain.linearRampToValueAtTime(0.45, now + 1.5);
    } else if (phase === 'mid') {
      // Rain noise + dark restless tension drone
      const rain = this.ctx.createBufferSource();
      rain.buffer = this.noiseBuffer;
      rain.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.7;
      const rainGain = this.ctx.createGain();
      rainGain.gain.value = 0.09;
      rain.connect(filter);
      filter.connect(rainGain);
      rainGain.connect(ambGain);
      rain.start(now);

      const drone = this.ctx.createOscillator();
      drone.type = 'sawtooth';
      drone.frequency.value = 61.74; // B1 dark
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 160;
      const droneGain = this.ctx.createGain();
      droneGain.gain.value = 0.065;
      drone.connect(lp);
      lp.connect(droneGain);
      droneGain.connect(ambGain);
      drone.start(now);

      this.ambientNodes.push(rain, filter, rainGain, drone, lp, droneGain);
      ambGain.gain.linearRampToValueAtTime(0.6, now + 1.2);
    } else {
      // Post-outbreak: suffocating hollow wind + sub-bass dread
      const wind = this.ctx.createBufferSource();
      wind.buffer = this.noiseBuffer;
      wind.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 280;
      bp.Q.value = 3.2;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.085;
      wind.connect(bp);
      bp.connect(windGain);
      windGain.connect(ambGain);
      wind.start(now);

      const sub1 = this.ctx.createOscillator();
      const sub2 = this.ctx.createOscillator();
      sub1.type = 'sine';
      sub2.type = 'triangle';
      sub1.frequency.value = 43.65;
      sub2.frequency.value = 45.1; // eerie beating dissonance
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.07;
      sub1.connect(subGain);
      sub2.connect(subGain);
      subGain.connect(ambGain);
      sub1.start(now);
      sub2.start(now);

      this.ambientNodes.push(wind, bp, windGain, sub1, sub2, subGain);
      ambGain.gain.linearRampToValueAtTime(0.7, now + 1.6);
    }
    this.ambientNodes.push(ambGain);
  }

  _stopAmbient() {
    for (const node of this.ambientNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.ambientNodes = [];
  }

  playHeartbeat(intensity = 0.7) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.65, 0.22 + intensity * 0.42);
    // Lub
    this._thump(now, 66, 36, 0.14, vol);
    // Dub
    this._thump(now + 0.17, 56, 30, 0.18, vol * 0.76);
  }

  _thump(startTime, fStart, fEnd, dur, vol) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(fEnd, startTime + dur);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  playKnock(style = 'urgent') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const patterns = {
      warm: [0, 0.24, 0.48],
      urgent: [0, 0.15, 0.3, 0.56, 0.71],
      eerie: [0, 0.62, 1.38],
      slam: [0, 0.34]
    };
    const times = patterns[style] || patterns.urgent;
    times.forEach((offset) => {
      const t = now + offset;
      const isSlam = style === 'slam';
      const isEerie = style === 'eerie';
      this._thump(t, isSlam ? 110 : isEerie ? 135 : 175, isSlam ? 35 : 68, isSlam ? 0.26 : 0.11, isSlam ? 0.65 : 0.38);
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = isSlam ? 420 : isEerie ? 780 : 1200;
        bp.Q.value = 2.4;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(isSlam ? 0.42 : 0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (isSlam ? 0.18 : 0.07));
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(t);
        src.stop(t + 0.22);
      }
    });
  }

  playGasp() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.linearRampToValueAtTime(1600, now + 0.22);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.4);
  }

  playSFX(kind) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'hammer') {
      [0, 0.26].forEach((off) => {
        this._thump(now + off, 240, 80, 0.09, 0.34);
      });
    } else if (kind === 'creak') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.linearRampToValueAtTime(132, now + 0.28);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 480;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === 'lightSwitch') {
      this._thump(now, 880, 320, 0.03, 0.24);
    } else if (kind === 'radio') {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + 0.48);
    } else if (kind === 'whisper') {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(900, now + 0.9);
      bp.Q.value = 6.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + 1.0);
    } else if (kind === 'phaseShift') {
      // Deep chilling brass/cello swell
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(73.4, now);
      osc.frequency.exponentialRampToValueAtTime(49.0, now + 1.8);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.4);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.0);
    } else if (kind === 'cough') {
      if (!this.noiseBuffer) return;
      [0, 0.22].forEach((off) => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 680;
        bp.Q.value = 2.0;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.26, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.16);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now + off);
        src.stop(now + off + 0.18);
      });
    } else {
      // soft UI click / footstep
      this._thump(now, 300, 120, 0.05, 0.14);
    }
  }
}

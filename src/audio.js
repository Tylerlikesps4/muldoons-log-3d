// Procedural Web Audio Engine for MULDOON'S LOG - Volume One
// Synthesizes tropical rain, thunder, electric fence hum, VHS static,
// SPAS-12 shotgun, footsteps, radio squelch, heartbeat, and Velociraptor calls.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.rainGain = null;
    this.staticGain = null;
    this.fenceGain = null;
    this.breakerOsc = null;
    this.breakerGain = null;
    this.initialized = false;
    this.muted = false;
    this.volume = 0.8;
    this.heartbeatTimer = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);

    // Pre-generate 3-second white noise buffer
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._startAmbientRain();
    this._startVHSStatic();
    this._startFenceHum();
    this.initialized = true;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  _startAmbientRain() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 0.55;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2800;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.14;

    src.connect(bp);
    bp.connect(lp);
    lp.connect(this.rainGain);
    this.rainGain.connect(this.master);
    src.start();

    // Sub wind rumble
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 180;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.18;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.master);
    windSrc.start();
  }

  _startVHSStatic() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;

    this.staticGain = this.ctx.createGain();
    this.staticGain.gain.value = 0.012;

    src.connect(hp);
    hp.connect(this.staticGain);
    this.staticGain.connect(this.master);
    src.start();
  }

  _startFenceHum() {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;

    this.fenceGain = this.ctx.createGain();
    this.fenceGain.gain.value = 0.0;

    osc.connect(lp);
    lp.connect(this.fenceGain);
    this.fenceGain.connect(this.master);
    osc.start();
  }

  updateAmbient(fearLevel, fenceProximity, dt) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    // VHS static intensifies when raptors are near or tape glitches
    const targetStatic = 0.012 + fearLevel * 0.11;
    this.staticGain.gain.setTargetAtTime(targetStatic, t, 0.08);

    // Electric fence hum
    this.fenceGain.gain.setTargetAtTime(fenceProximity * 0.09, t, 0.12);

    // Heartbeat when fear is elevated
    if (fearLevel > 0.28) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.playHeartbeat(0.15 + fearLevel * 0.35);
        this.heartbeatTimer = Math.max(0.36, 0.95 - fearLevel * 0.55);
      }
    }
  }

  playHeartbeat(intensity = 0.3) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const beat = (offset, freq, amp) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(28, t + offset + 0.13);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.15);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.16);
    };
    beat(0, 62, intensity);
    beat(0.16, 52, intensity * 0.72);
  }

  playThunder(distance = 0.4) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420 - distance * 220, t);
    lp.frequency.exponentialRampToValueAtTime(65, t + 2.8);

    const g = this.ctx.createGain();
    const peak = Math.max(0.12, 0.55 * (1 - distance * 0.6));
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.08);
    g.gain.exponentialRampToValueAtTime(peak * 0.45, t + 0.7);
    g.gain.linearRampToValueAtTime(peak * 0.6, t + 1.0);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 3.3);
  }

  playFootstep(sprinting = false, crouching = false) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    // Wet mud squelch + thump
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = sprinting ? 620 + Math.random() * 240 : 420 + Math.random() * 180;
    bp.Q.value = 1.4;

    const g = this.ctx.createGain();
    const amp = crouching ? 0.04 : (sprinting ? 0.19 : 0.1);
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t, Math.random() * 1.5, 0.12);
  }

  playShotgun() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;

    // 1. Sub-bass punch
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.25);
    og.gain.setValueAtTime(0.9, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(og);
    og.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.32);

    // 2. Concussive crack + jungle reverb tail
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4800, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + 0.9);

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.85, t);
    ng.gain.exponentialRampToValueAtTime(0.18, t + 0.14);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.15);

    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.master);
    src.start(t);
    src.stop(t + 1.2);

    // 3. SPAS-12 pump rack after 0.35s
    setTimeout(() => this.playPumpRack(), 340);
  }

  playPumpRack() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const clack = (offset, freq) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = 3.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.065);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(t + offset, Math.random(), 0.07);
    };
    clack(0, 1750);
    clack(0.11, 2350);
  }

  playDryClick() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(350, t + 0.03);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  playReloadShell() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.linearRampToValueAtTime(980, t + 0.05);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playFlashlightClick() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2100, t);
    osc.frequency.exponentialRampToValueAtTime(600, t + 0.025);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  playRadioSquelch() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    // Classic Motorola radio chirp + static pop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.setValueAtTime(1520, t + 0.05);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 1.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    src.start(t, Math.random(), 0.17);
  }

  playVHSGlitch(intensity = 0.5) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900 + Math.random() * 1800;
    bp.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24 * intensity, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t, Math.random(), 0.2);
  }

  playSpark(distance = 5) {
    if (!this.initialized) return;
    const atten = Math.max(0.02, Math.min(1, 1 - distance / 30));
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22 * atten, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(t, Math.random(), 0.1);
  }

  playPowerOnline() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.65);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1200;
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.92);
  }

  playPickup() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.setValueAtTime(780, t + 0.07);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  setBreakerProgress(active, progress = 0) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    if (active) {
      if (!this.breakerOsc) {
        this.breakerOsc = this.ctx.createOscillator();
        this.breakerOsc.type = 'sawtooth';
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 600;
        this.breakerGain = this.ctx.createGain();
        this.breakerGain.gain.value = 0.001;
        this.breakerOsc.connect(lp);
        lp.connect(this.breakerGain);
        this.breakerGain.connect(this.master);
        this.breakerOsc.start();
      }
      this.breakerOsc.frequency.setTargetAtTime(85 + progress * 260, t, 0.05);
      this.breakerGain.gain.setTargetAtTime(0.13 + progress * 0.08, t, 0.05);
    } else if (this.breakerGain) {
      this.breakerGain.gain.setTargetAtTime(0.0001, t, 0.05);
    }
  }

  // Velociraptor vocalizations: 'click', 'bark', 'hiss', 'screech', 'hurt'
  playRaptorCall(type, distance = 12, pan = 0) {
    if (!this.initialized) return;
    const atten = Math.max(0.04, Math.min(1, 1 - distance / 52));
    const t = this.ctx.currentTime;

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const out = this.ctx.createGain();
    out.gain.value = atten;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      out.connect(panner);
      panner.connect(this.master);
    } else {
      out.connect(this.master);
    }

    if (type === 'click') {
      // Eerie Jurassic Park raptor clicking communication
      const clicks = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < clicks; i++) {
        const dt = i * (0.065 + Math.random() * 0.025);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(950 + Math.random() * 400, t + dt);
        osc.frequency.exponentialRampToValueAtTime(240, t + dt + 0.035);
        g.gain.setValueAtTime(0.28, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.045);
        osc.connect(g);
        g.connect(out);
        osc.start(t + dt);
        osc.stop(t + dt + 0.05);
      }
    } else if (type === 'bark') {
      // Sharp resonant calling bark
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(580, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.28);

      mod.frequency.value = 48;
      modGain.gain.value = 75;
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      bp.type = 'bandpass';
      bp.frequency.value = 920;
      bp.Q.value = 2.2;

      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

      osc.connect(bp);
      bp.connect(g);
      g.connect(out);
      osc.start(t);
      mod.start(t);
      osc.stop(t + 0.34);
      mod.stop(t + 0.34);
    } else if (type === 'hiss') {
      // Menacing reptilian hiss when caught in flashlight
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, t);
      bp.frequency.linearRampToValueAtTime(1350, t + 0.55);
      bp.Q.value = 2.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.42, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(t, Math.random(), 0.62);
    } else if (type === 'screech' || type === 'hurt') {
      // Piercing FM predator shriek
      const isHurt = type === 'hurt';
      const dur = isHurt ? 0.55 : 0.72;
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isHurt ? 780 : 520, t);
      osc.frequency.exponentialRampToValueAtTime(isHurt ? 260 : 1280, t + 0.18);
      osc.frequency.exponentialRampToValueAtTime(isHurt ? 180 : 420, t + dur);

      mod.type = 'square';
      mod.frequency.value = isHurt ? 65 : 92;
      modGain.gain.value = 180;
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = isHurt ? 1100 : 1650;
      bp.Q.value = 1.6;

      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.65, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(bp);
      bp.connect(g);
      g.connect(out);
      osc.start(t);
      mod.start(t);
      osc.stop(t + dur + 0.02);
      mod.stop(t + dur + 0.02);

      // Layer noise rasp
      const nsrc = this.ctx.createBufferSource();
      nsrc.buffer = this.noiseBuffer;
      const nbp = this.ctx.createBiquadFilter();
      nbp.type = 'bandpass';
      nbp.frequency.value = 2200;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      nsrc.connect(nbp);
      nbp.connect(ng);
      ng.connect(out);
      nsrc.start(t, Math.random(), dur + 0.02);
    }
  }
}

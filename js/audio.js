export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.droneOsc = null;
    this.droneGain = null;
    this.steamGain = null;
    this.steamFilter = null;
    this.unlocked = false;
    this.nextCreak = 6;
  }

  unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);

      // Subterranean ambient drone
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = "sawtooth";
      this.droneOsc.frequency.value = 46;

      const droneFilter = this.ctx.createBiquadFilter();
      droneFilter.type = "lowpass";
      droneFilter.frequency.value = 110;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.08;

      this.droneOsc.connect(droneFilter);
      droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);
      this.droneOsc.start();

      // Continuous filtered noise for steam venting
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const steamSource = this.ctx.createBufferSource();
      steamSource.buffer = noiseBuffer;
      steamSource.loop = true;

      this.steamFilter = this.ctx.createBiquadFilter();
      this.steamFilter.type = "bandpass";
      this.steamFilter.frequency.value = 1400;
      this.steamFilter.Q.value = 1.2;

      this.steamGain = this.ctx.createGain();
      this.steamGain.gain.value = 0;

      steamSource.connect(this.steamFilter);
      this.steamFilter.connect(this.steamGain);
      this.steamGain.connect(this.masterGain);
      steamSource.start();

      this.unlocked = true;
    } catch {
      // AudioContext unavailable or blocked
    }
  }

  update(dt, tension, steamFlow) {
    if (!this.unlocked || !this.ctx) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    // Drone intensifies subtly with pressure / hazard tension
    const targetDrone = 0.05 + tension * 0.14;
    this.droneGain.gain.setTargetAtTime(targetDrone, now, 0.2);
    this.droneOsc.frequency.setTargetAtTime(42 + tension * 14, now, 0.3);

    // Steam hiss scales with open valves
    const targetSteam = Math.min(0.32, steamFlow * 0.16);
    this.steamGain.gain.setTargetAtTime(targetSteam, now, 0.08);
    this.steamFilter.frequency.setTargetAtTime(1100 + steamFlow * 700, now, 0.12);

    // Occasional eerie metallic / crystal resonance ping
    this.nextCreak -= dt;
    if (this.nextCreak <= 0) {
      this.nextCreak = 7 + Math.random() * 9 - tension * 3;
      this.playResonancePing(0.06 + tension * 0.08);
    }
  }

  playResonancePing(volume = 0.08) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(190 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 1.4);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  playImpact() {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

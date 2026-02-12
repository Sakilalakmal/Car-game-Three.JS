export class AudioManager {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private volume = 0.7;

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.context!.currentTime, 0.02);
    }
  }

  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.context.destination);

      this.engineGain = this.context.createGain();
      this.engineGain.gain.value = 0;
      this.engineGain.connect(this.masterGain);

      this.engineOsc = this.context.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      this.engineOsc.connect(this.engineGain);
      this.engineOsc.start();
    }

    if (this.context.state === 'suspended') {
      void this.context.resume();
    }
  }

  startEngine(): void {
    if (!this.context || !this.engineGain) {
      return;
    }
    this.engineGain.gain.setTargetAtTime(0.08, this.context.currentTime, 0.06);
  }

  stopEngine(): void {
    if (!this.context || !this.engineGain) {
      return;
    }
    this.engineGain.gain.setTargetAtTime(0.0, this.context.currentTime, 0.08);
  }

  updateEngine(speedNorm: number): void {
    if (!this.context || !this.engineOsc || !this.engineGain) {
      return;
    }
    const clamped = Math.min(1, Math.max(0, speedNorm));
    const targetFreq = 55 + clamped * 135;
    const targetGain = 0.04 + clamped * 0.13;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.context.currentTime, 0.03);
    this.engineGain.gain.setTargetAtTime(targetGain, this.context.currentTime, 0.05);
  }

  playUiClick(): void {
    if (!this.context || !this.masterGain) {
      return;
    }

    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 700;
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(this.masterGain);

    const now = this.context.currentTime;
    gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  dispose(): void {
    this.stopEngine();
    if (this.engineOsc) {
      this.engineOsc.stop();
      this.engineOsc.disconnect();
    }
    this.engineGain?.disconnect();
    this.masterGain?.disconnect();
    this.engineOsc = null;
    this.engineGain = null;
    this.masterGain = null;
  }
}

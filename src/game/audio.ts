/**
 * Procedural Web Audio API synthesizer for Petualangan Hijaiyah di Negeri Dino.
 * Zero external MP3 files required — unlocked safely on the first user gesture.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private stepToggle = false;
  private bgTimer: number | null = null;
  private bgStep = 0;
  private chaseMode = false;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setChaseMode(chasing: boolean): void {
    this.chaseMode = chasing;
  }

  public startMusic(): void {
    if (this.bgTimer !== null) return;
    // Gentle cheerful island marimba pulse (lightweight & child-friendly)
    const calmNotes = [261.63, 329.63, 392.0, 329.63, 293.66, 392.0, 440.0, 392.0];
    const chaseNotes = [329.63, 392.0, 440.0, 493.88, 392.0, 440.0, 523.25, 440.0];

    this.bgTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
      const notes = this.chaseMode ? chaseNotes : calmNotes;
      const freq = notes[this.bgStep % notes.length];
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.chaseMode ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = this.chaseMode ? 0.065 : 0.045;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (this.chaseMode ? 0.16 : 0.24));
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.28);
      this.bgStep++;
    }, 340);
  }

  public stopMusic(): void {
    if (this.bgTimer !== null) {
      window.clearInterval(this.bgTimer);
      this.bgTimer = null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public playFootstep(boost: boolean, sneak = false): void {
    this.stepToggle = !this.stepToggle;
    const base = this.stepToggle ? 185 : 225;
    if (sneak) {
      this.tone(base * 0.72, base * 0.52, 0.045, 'sine', 0.032);
      return;
    }
    this.tone(base + (boost ? 35 : 0), base * 0.65, 0.065, 'sine', boost ? 0.11 : 0.075);
  }

  public playBushRustle(): void {
    // Soft leafy whisper shimmer
    this.tone(680, 420, 0.09, 'triangle', 0.055, 0);
    this.tone(920, 580, 0.11, 'sine', 0.045, 0.04);
  }

  public playTwigSnap(): void {
    // Crisp crunchy dry twig crack that draws dino attention!
    this.tone(980, 240, 0.085, 'sawtooth', 0.16, 0);
    this.tone(640, 170, 0.07, 'square', 0.09, 0.035);
    this.tone(420, 140, 0.08, 'triangle', 0.1, 0.06);
  }

  public playGateAppear(): void {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.35, 'triangle', 0.16, i * 0.08);
    });
  }

  public playJump(): void {
    this.tone(290, 560, 0.16, 'triangle', 0.16);
  }

  public playCollectCorrect(): void {
    // Cheerful sparkling glockenspiel chord arpeggio
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.tone(f, f * 1.01, 0.34, 'triangle', 0.22, i * 0.065);
      this.tone(f * 2, f * 2, 0.22, 'sine', 0.08, i * 0.065);
    });
  }

  public playWrongLetter(): void {
    // Gentle comical "boing-boop" (never harsh or discouraging)
    this.tone(360, 210, 0.22, 'sine', 0.22, 0);
    this.tone(260, 175, 0.24, 'triangle', 0.14, 0.1);
  }

  public playDinoSpot(): void {
    // Playful cartoonish baby-dino surprise "WROAR!"
    this.tone(175, 290, 0.14, 'sawtooth', 0.1, 0);
    this.tone(260, 155, 0.32, 'sawtooth', 0.12, 0.08);
    this.tone(540, 720, 0.12, 'triangle', 0.14, 0.0);
  }

  public playDinoCurious(): void {
    // Cute questioning "hmmm?" chirp when dino turns toward a twig snap or decoy
    this.tone(310, 440, 0.18, 'sine', 0.12, 0);
  }

  public playSafeZone(): void {
    // Warm relieving magic chime
    this.tone(440, 440, 0.26, 'sine', 0.14, 0);
    this.tone(554.37, 554.37, 0.28, 'sine', 0.14, 0.07);
    this.tone(659.25, 659.25, 0.36, 'triangle', 0.16, 0.14);
  }

  public playTickleLaugh(): void {
    // Bubbling friendly tickle giggles when caught
    const pitches = [480, 620, 520, 680, 560, 740];
    pitches.forEach((p, i) => {
      this.tone(p, p * 1.18, 0.11, 'sine', 0.16, i * 0.085);
    });
  }

  public playLevelClear(): void {
    const seq: Array<[number, number, number]> = [
      [523.25, 0.18, 0],
      [659.25, 0.18, 0.13],
      [783.99, 0.18, 0.26],
      [1046.5, 0.42, 0.4],
      [783.99, 0.16, 0.68],
      [1046.5, 0.58, 0.84],
    ];
    seq.forEach(([freq, dur, delay]) => {
      this.tone(freq, freq, dur, 'triangle', 0.24, delay);
      this.tone(freq * 0.5, freq * 0.5, dur, 'sine', 0.1, delay);
    });
  }

  /**
   * Speaks Arabic letter/harakat using ar-SA voice if available on the device,
   * otherwise falls back gracefully to clear Indonesian pronunciation.
   */
  public speakLetter(name: string, arabicText?: string): void {
    if (this.muted) return;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const synth = window.speechSynthesis;
        synth.cancel();
        const voices = synth.getVoices();
        const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
        if (arVoice && arabicText) {
          const uAr = new SpeechSynthesisUtterance(arabicText);
          uAr.voice = arVoice;
          uAr.lang = arVoice.lang;
          uAr.rate = 0.82;
          uAr.pitch = 1.05;
          uAr.volume = 0.92;
          synth.speak(uAr);
          return;
        }
        const utter = new SpeechSynthesisUtterance(name.replace('‘', ''));
        utter.lang = 'id-ID';
        utter.rate = 0.92;
        utter.pitch = 1.15;
        utter.volume = 0.88;
        synth.speak(utter);
      }
    } catch {
      // Optional voice feedback — ignore safely
    }
  }

  public dispose(): void {
    this.stopMusic();
    try {
      if (this.ctx) {
        void this.ctx.close();
      }
    } catch {
      // ignore
    }
    this.ctx = null;
    this.masterGain = null;
  }
}

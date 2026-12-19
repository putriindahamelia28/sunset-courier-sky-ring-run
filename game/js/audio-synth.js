// audio-synth.js — all sound is synthesized WebAudio, zero asset files.
// A soft pad loop (Cmaj7-Am7-Fmaj7-G) under the flight, chimes for rings
// and stars, a thud for hazards. Starts on first user gesture; M mutes.
'use strict';
SC.audio = {
  ctx: null, master: null, chordStep: 0, nextChordAt: 0,
  // Mute survives reloads like the best scores do; a pilot who muted
  // the pad once should not have to mute it every visit.
  muted: (() => { try { return localStorage.getItem('sunsetCourierMuted_v1') === '1'; } catch { return false; } })(),
  ensureAudioStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.nextChordAt = this.ctx.currentTime + 0.1;
  },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    try { localStorage.setItem('sunsetCourierMuted_v1', this.muted ? '1' : '0'); } catch { /* private mode */ }
    return this.muted;
  },
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master); osc.start(t); osc.stop(t + dur + 0.02);
  },
  ringChime(combo, perfect) {
    const base = 660 + Math.min(combo, 8) * 55;
    this.tone(base, 0.28, 'sine', 0.2);
    this.tone(base * 1.5, 0.34, 'sine', 0.14);
    if (perfect) this.tone(base * 2, 0.5, 'triangle', 0.18);
  },
  starPing() { this.tone(1318, 0.22, 'triangle', 0.16); this.tone(1760, 0.3, 'sine', 0.1); },
  hazardThud() { this.tone(110, 0.35, 'sawtooth', 0.22, 45); },
  missBuzz() { this.tone(220, 0.3, 'square', 0.07, 160); },
  rollWhoosh() { this.tone(420, 0.4, 'sine', 0.1, 980); },
  fanfare(won) {
    const notes = won ? [523, 659, 784, 1046] : [392, 330, 262];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.55, 'triangle', 0.18), i * 150));
  },
  // Called from the game loop; schedules the next pad chord when due.
  updateMusicLoop() {
    if (!this.ctx || this.muted) return;
    const chords = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392],
                    [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 392]];
    while (this.nextChordAt < this.ctx.currentTime + 0.4) {
      const chord = chords[this.chordStep % chords.length];
      const at = Math.max(this.nextChordAt, this.ctx.currentTime);
      chord.forEach((f) => {
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'triangle'; osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.035, at + 0.8);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 3.9);
        osc.connect(g); g.connect(this.master); osc.start(at); osc.stop(at + 4);
      });
      this.chordStep++; this.nextChordAt = at + 3.6;
    }
  },
};

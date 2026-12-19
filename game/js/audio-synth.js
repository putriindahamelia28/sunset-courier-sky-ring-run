// audio-synth.js — every sound in Sunset Courier is synthesized with
// WebAudio at runtime: a soft four-chord pad loop under the flight,
// chimes that climb with the combo, and short percussive cues for
// stars, hazards, misses and barrel rolls. No audio files, no network.
//
// Browsers refuse to start an AudioContext before a user gesture, so
// ensureAudioStarted() is called from the first key press or click and
// is a cheap no-op afterwards. M toggles mute, and the choice persists
// across visits like the best scores do.
'use strict';

const MUTE_KEY = 'sunsetCourierMuted_v1';

// Pad progression: Cmaj7 – Am7 – Fmaj7 – G, one chord every 3.6 seconds.
const PAD_CHORDS = [
  [261.6, 329.6, 392.0, 493.9],
  [220.0, 261.6, 329.6, 392.0],
  [174.6, 220.0, 261.6, 329.6],
  [196.0, 246.9, 293.7, 392.0],
];

function storedMutePreference() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch (err) {
    return false;
  }
}

SC.audio = {
  ctx: null,
  master: null,
  chordStep: 0,
  nextChordAt: 0,
  muted: storedMutePreference(),

  ensureAudioStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.nextChordAt = this.ctx.currentTime + 0.1;
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch (err) { /* private mode: mute lasts for this visit only */ }
    return this.muted;
  },

  // One enveloped oscillator blip; slideTo bends the pitch for whooshes
  // and thuds. All one-shot cues are built from this single primitive.
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    gain.gain.setValueAtTime(vol || 0.16, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  },

  // Ring chime rises with the combo so a streak is audible; a perfect
  // line adds a bright octave on top.
  ringChime(combo, perfect) {
    const base = 660 + Math.min(combo, 8) * 55;
    this.tone(base, 0.28, 'sine', 0.2);
    this.tone(base * 1.5, 0.34, 'sine', 0.14);
    if (perfect) this.tone(base * 2, 0.5, 'triangle', 0.18);
  },

  starPing() {
    this.tone(1318, 0.22, 'triangle', 0.16);
    this.tone(1760, 0.3, 'sine', 0.1);
  },

  hazardThud() { this.tone(110, 0.35, 'sawtooth', 0.22, 45); },
  missBuzz() { this.tone(220, 0.3, 'square', 0.07, 160); },
  rollWhoosh() { this.tone(420, 0.4, 'sine', 0.1, 980); },

  // End-of-run sting: ascending major arpeggio for a delivery, a short
  // descending figure when the run ends early.
  fanfare(won) {
    const notes = won ? [523, 659, 784, 1046] : [392, 330, 262];
    notes.forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.55, 'triangle', 0.18), i * 150);
    });
  },

  // Called once per rendered frame; schedules pad chords a little ahead
  // of the audio clock so the loop never gaps or doubles.
  updateMusicLoop() {
    if (!this.ctx || this.muted) return;
    while (this.nextChordAt < this.ctx.currentTime + 0.4) {
      const chord = PAD_CHORDS[this.chordStep % PAD_CHORDS.length];
      const at = Math.max(this.nextChordAt, this.ctx.currentTime);
      for (const freq of chord) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.035, at + 0.8);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 3.9);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(at);
        osc.stop(at + 4);
      }
      this.chordStep++;
      this.nextChordAt = at + 3.6;
    }
  },
};

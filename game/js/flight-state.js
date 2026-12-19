// flight-state.js — a single Sunset Courier run as plain data, plus the
// per-route best-score ledger in localStorage.
//
// The same state object drives every mode: the title screen is an
// autopilot demo flying this exact state, a real run swaps in a fresh
// copy with mode 'play', and pause/won/lost are just mode flags the
// renderer and loop branch on. Keeping it data-only means the rules
// module can be stepped headlessly for balance checks.
'use strict';

SC.BEST_KEY = 'sunsetCourierBest_v1';

// Best scores are best-effort persistence: private-mode browsers may
// throw on access, and a missing ledger simply reads as "no best yet".
SC.loadBestScores = function loadBestScores() {
  try {
    return JSON.parse(localStorage.getItem(SC.BEST_KEY) || '{}');
  } catch (err) {
    return {};
  }
};

// Record a finished run if it beats the route's stored score. Returns
// whether this run set a new best (the end screen celebrates it).
SC.saveBestScore = function saveBestScore(courseId, score, rings, won) {
  const ledger = SC.loadBestScores();
  const previous = ledger[courseId];
  const isNewBest = !previous || score > previous.score;
  if (isNewBest) {
    ledger[courseId] = { score, rings, win: !!won };
    try {
      localStorage.setItem(SC.BEST_KEY, JSON.stringify(ledger));
    } catch (err) { /* storage unavailable: the run still counts */ }
  }
  return isNewBest;
};

// Fresh state for a route, parked in title-demo mode at the start line:
// centred, mid-altitude, already at cruise speed so the demo (and the
// first seconds of a real run) never feel like a runway takeoff.
SC.createFlightState = function createFlightState(courseId) {
  const course = SC.COURSES[courseId];
  const layout = SC.generateRingCourse(course);
  return {
    mode: 'title', // title | play | pause | won | lost
    course,
    courseId,
    rings: layout.rings,
    stars: layout.stars,
    hazards: layout.hazards,
    scenery: SC.generateScenery(course.seed),

    ringIndex: 0, // the next hoop to thread
    px: 0, py: 150, pz: 0, // plane position in world units
    vx: 0, vy: 0, speed: 190, bank: 0, pitchVis: 0,
    steerX: 0, steerY: 0, boost: false, brake: false,

    score: 0, combo: 0, bestCombo: 0, perfects: 0,
    starsGot: 0, misses: 0, hull: 3,
    timeLeft: course.time, elapsed: 0,

    windX: 0, windWarned: false, lowTimeWarned: false,
    invulnT: 0, shake: 0, flash: 0, skimT: 0,
    rollT: 0, rollDir: 1, rollCooldown: 0, lastTap: { dir: 0, t: -9 },

    particles: [], popups: [], contrail: [],
    banner: '', bannerT: 0, endReason: '', newBest: false, timeBonus: 0,
    demoT: 0,
  };
};

// Begin a scored run on the currently selected route. A fresh state (not
// the demo's) guarantees the clock, hull and ring chain start clean.
SC.startCourierRun = function startCourierRun(state) {
  const run = SC.createFlightState(state.courseId);
  run.mode = 'play';
  run.banner = 'THREAD RING 1 — FOLLOW THE GOLD!';
  run.bannerT = 2.6;
  return run;
};

// The hoop the pilot is currently chasing, or null once all 12 are done.
SC.activeRing = function activeRing(state) {
  return state.rings[state.ringIndex] || null;
};

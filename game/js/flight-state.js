// flight-state.js — one run of Sunset Courier as plain data.
// The title screen flies itself (autopilot demo behind the panel); a real
// run starts on click/Enter. Best scores persist per course in localStorage.
'use strict';
SC.BEST_KEY = 'sunsetCourierBest_v1';
SC.loadBestScores = function loadBestScores() {
  try { return JSON.parse(localStorage.getItem(SC.BEST_KEY) || '{}'); } catch (e) { return {}; }
};
SC.saveBestScore = function saveBestScore(courseId, score, rings, won) {
  const best = SC.loadBestScores();
  const prev = best[courseId];
  const isNew = !prev || score > prev.score;
  if (isNew) {
    best[courseId] = { score, rings, win: !!won };
    try { localStorage.setItem(SC.BEST_KEY, JSON.stringify(best)); } catch (e) { /* private mode */ }
  }
  return isNew;
};

SC.createFlightState = function createFlightState(courseId) {
  const course = SC.COURSES[courseId];
  const layout = SC.generateRingCourse(course);
  return {
    mode: 'title',            // title | play | pause | won | lost
    course, courseId,
    rings: layout.rings, stars: layout.stars, hazards: layout.hazards,
    scenery: SC.generateScenery(course.seed),
    ringIndex: 0,             // next ring to thread
    px: 0, py: 150, pz: 0,    // plane position (world)
    vx: 0, vy: 0, speed: 190, bank: 0, pitchVis: 0,
    steerX: 0, steerY: 0, boost: false, brake: false,
    score: 0, combo: 0, bestCombo: 0, perfects: 0, starsGot: 0, misses: 0,
    hull: 3, timeLeft: course.time, elapsed: 0,
    windX: 0, windWarned: false, invulnT: 0, shake: 0, flash: 0,
    rollT: 0, rollDir: 1, rollCooldown: 0, lastTap: { dir: 0, t: -9 },
    particles: [], popups: [], contrail: [],
    banner: '', bannerT: 0, endReason: '', newBest: false, timeBonus: 0,
    demoT: 0,
  };
};

SC.startCourierRun = function startCourierRun(state) {
  const fresh = SC.createFlightState(state.courseId);
  fresh.mode = 'play';
  fresh.banner = 'THREAD RING 1 — FOLLOW THE GOLD!';
  fresh.bannerT = 2.6;
  return fresh;
};
SC.activeRing = function activeRing(state) { return state.rings[state.ringIndex] || null; };

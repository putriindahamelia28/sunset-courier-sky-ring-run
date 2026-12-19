// flight-rules.js — the courier flight model and every scoring rule.
//
// Arcade, not simulation: the plane always flies forward, banking turns
// it, W climbs and S dives. The sky itself is forgiving — sea and
// ceiling bounce the plane back — so only hazards and the clock can end
// a run. A missed ring costs 6 seconds and loops ahead instead of
// demanding a U-turn, which keeps every run winnable until the clock
// or the hull says otherwise.
//
// stepFlight advances exactly one fixed timestep. The title demo runs
// the same code with autopilot steering and scoring switched off, so
// what a visitor watches behind the title panel is the real game.
'use strict';

SC.CRUISE_SPEED = 190;
const BOOST_SPEED = 285;
const BRAKE_SPEED = 118;
const MISS_TIME_PENALTY = 6;
const MISS_REQUEUE_SHIFT = 1650;
const STAR_POINTS = 250;
const ROLL_POINTS = 100;

// --- feedback helpers ---------------------------------------------------

// A burst of short-lived sparks at a world position (ring threaded,
// star grabbed, hazard clipped, barrel roll). Purely cosmetic.
SC.spawnBurst = function spawnBurst(state, x, y, z, color, count, spread) {
  const reach = spread || 90;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.3 + Math.random()) * reach;
    state.particles.push({
      x, y, z,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 0.7 + Math.random() * 0.5,
      t: 0,
      color,
      r: 2 + Math.random() * 3.5,
    });
  }
};

// Score popups queue oldest-first; the renderer shows at most two, and
// keeping only the newest three here stops a busy second from burying
// the ring message under star spam.
SC.addPopup = function addPopup(state, text, color, big) {
  state.popups.push({ text, color: color || '#ffe9a8', big: !!big, t: 0 });
  if (state.popups.length > 3) state.popups.shift();
};

SC.setBanner = function setBanner(state, text, seconds) {
  state.banner = text;
  state.bannerT = seconds || 2.4;
};

// --- geometry -----------------------------------------------------------

// Did the segment prev->now pierce the plane z = targetZ, and where?
// Interpolating the crossing point matters at boost speed: a plain
// distance check would tunnel straight through thin targets.
SC.crossingPoint = function crossingPoint(prev, now, targetZ) {
  if (prev.z >= targetZ || now.z < targetZ) return null;
  const fraction = (targetZ - prev.z) / Math.max(1e-6, now.z - prev.z);
  return {
    x: prev.x + (now.x - prev.x) * fraction,
    y: prev.y + (now.y - prev.y) * fraction,
  };
};

function crossedWithin(prev, now, target, radius) {
  const point = SC.crossingPoint(prev, now, target.z);
  if (!point) return null;
  return Math.hypot(point.x - target.x, point.y - target.y) < radius ? point : null;
}

// --- run endings --------------------------------------------------------

SC.finishRun = function finishRun(state, won, reason) {
  state.mode = won ? 'won' : 'lost';
  state.endReason = reason;
  state.popups = [];
  state.bannerT = 0;
  if (won) {
    // Leftover seconds and intact hull both pay out on delivery.
    state.timeBonus = Math.round(state.timeLeft) * 50 + state.hull * 500;
    state.score += state.timeBonus;
  }
  state.newBest = SC.saveBestScore(state.courseId, state.score, state.ringIndex, won);
  SC.audio.fanfare(won);
};

// --- the active ring ----------------------------------------------------

// The demo loops its route forever behind the title; a scored run ends
// in delivery. Both share the threading code above this branch.
function onFinalRingThreaded(state) {
  if (state.mode === 'play') {
    SC.finishRun(state, true, 'All 12 rings threaded — the mail is delivered!');
    return;
  }
  const fresh = SC.createFlightState(state.courseId);
  Object.assign(state, fresh, { mode: 'title', demoT: state.demoT });
}

// Push the whole remaining chain forward so the missed hoop stays next
// in order with its spacing intact — shifting only the missed ring
// would leapfrog it behind the following hoop and soft-lock the order.
function requeueRemainingRings(state) {
  for (let i = state.ringIndex; i < state.rings.length; i++) {
    state.rings[i].z += MISS_REQUEUE_SHIFT;
  }
}

function resolveRingCrossing(state, ring, prev, now) {
  const point = SC.crossingPoint(prev, now, ring.z);
  if (!point) return;
  const offset = Math.hypot(point.x - ring.x, point.y - ring.y);
  const live = state.mode === 'play'; // the title demo scores nothing

  if (offset > ring.r) {
    if (live) {
      state.misses++;
      state.combo = 0;
      state.timeLeft -= MISS_TIME_PENALTY;
      state.flash = 0.35;
      SC.addPopup(state, 'MISSED RING ' + ring.n + '  −6s — IT LOOPS AHEAD', '#ff9a9a', true);
      SC.audio.missBuzz();
    }
    requeueRemainingRings(state);
    return;
  }

  const perfect = offset <= ring.r * 0.34;
  if (live) {
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    if (perfect) state.perfects++;
  }
  const gained = 1000 + (Math.max(1, state.combo) - 1) * 150 + (perfect ? 500 : 0);
  if (live) {
    state.score += gained;
    SC.addPopup(
      state,
      (perfect ? 'PERFECT LINE +' : 'RING ' + ring.n + ' +') + gained +
        (state.combo > 1 ? '  ×' + state.combo + ' COMBO' : ''),
      perfect ? '#ffe066' : '#b8fff1',
      perfect,
    );
  }
  ring.state = perfect ? 'perfect' : 'hit';
  state.ringIndex++;
  SC.spawnBurst(state, ring.x, ring.y, ring.z,
    perfect ? '#ffe066' : '#7bf1d3', perfect ? 42 : 26, 120);
  SC.audio.ringChime(state.combo, perfect);
  if (state.ringIndex >= SC.RING_COUNT) onFinalRingThreaded(state);
}

// --- pickups and hazards ------------------------------------------------

function resolveStars(state, prev, now) {
  for (const star of state.stars) {
    if (star.taken) continue;
    if (!crossedWithin(prev, now, star, 52)) continue;
    star.taken = true;
    if (state.mode === 'play') {
      state.starsGot++;
      state.score += STAR_POINTS;
      SC.addPopup(state, '★ +' + STAR_POINTS, '#ffd93d');
    }
    SC.spawnBurst(state, star.x, star.y, star.z, '#ffd93d', 18, 80);
    SC.audio.starPing();
  }
}

function resolveHazards(state, prev, now) {
  for (const hazard of state.hazards) {
    if (hazard.hit || state.invulnT > 0) continue;
    if (!crossedWithin(prev, now, hazard, 46)) continue;
    hazard.hit = true;
    if (state.mode !== 'play') continue;
    state.hull--;
    state.combo = 0;
    state.invulnT = 1.6; // brief grace so one balloon cannot double-hit
    state.shake = 0.55;
    state.flash = 0.5;
    SC.spawnBurst(state, hazard.x, hazard.y, hazard.z, '#ff7a5c', 34, 130);
    SC.addPopup(state,
      hazard.kind === 'balloon' ? 'STORM BALLOON! −1 HULL' : 'ROCK SPIRE! −1 HULL',
      '#ffb09a', true);
    SC.audio.hazardThud();
    if (state.hull <= 0) {
      SC.finishRun(state, false, 'The little courier plane could not take another hit.');
    }
  }
}

// --- clock and juice ----------------------------------------------------

function advanceClock(state, dt) {
  state.elapsed += dt;
  if (state.mode !== 'play') {
    state.demoT += dt;
    return;
  }
  state.timeLeft -= dt;
  // One clear last-call, so the end never arrives unannounced while the
  // pilot is watching the ring instead of the clock.
  if (state.timeLeft <= 10 && !state.lowTimeWarned) {
    state.lowTimeWarned = true;
    SC.setBanner(state, '⏱ 10 SECONDS — BOOST FOR THE RING!', 2.4);
    SC.audio.missBuzz();
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    SC.finishRun(state, false, 'The sun set on ring ' + (state.ringIndex + 1) + ' of 12.');
  }
}

function ageEffects(state, dt) {
  state.bannerT = Math.max(0, state.bannerT - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.flash = Math.max(0, state.flash - dt);
  state.rollCooldown = Math.max(0, state.rollCooldown - dt);
  if (state.rollT > 0) state.rollT = Math.max(0, state.rollT - dt / 0.65);

  for (const particle of state.particles) {
    particle.t += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy -= 60 * dt; // sparks arc and settle
  }
  state.particles = state.particles.filter((p) => p.t < p.life);

  for (const popup of state.popups) popup.t += dt;
  state.popups = state.popups.filter((p) => p.t < 1.7);

  state.contrail.push({ x: state.px, y: state.py - 4, z: state.pz - 6, t: 0 });
  for (const puff of state.contrail) puff.t += dt;
  state.contrail = state.contrail.filter((c) => c.t < 1.15);
}

// --- one fixed step -----------------------------------------------------

SC.stepFlight = function stepFlight(state, dt, autopilot) {
  const ring = SC.activeRing(state);

  // The crosswind arrives with ring 9: a slow sinus gust, announced in
  // advance and cued on the HUD, so drift reads as weather rather than
  // broken controls. The autopilot crabs into it exactly the way the
  // banner teaches a human to.
  const windy = state.ringIndex >= 8;
  const gust = windy ? Math.sin(state.elapsed * 0.55) * state.course.wind : 0;
  if (autopilot && ring) {
    state.steerX = SC.clamp((ring.x - state.px - gust * 0.85) / 130, -1, 1);
    state.steerY = SC.clamp((ring.y - state.py) / 90, -1, 1);
    state.boost = false;
    state.brake = false;
  }
  state.windX = gust;
  if (windy && !state.windWarned && state.mode === 'play') {
    state.windWarned = true;
    SC.setBanner(state, '⚠ CROSSWIND AHEAD — CRAB INTO IT!', 3);
  }

  // Velocity chases its target with a short time constant, which is
  // what gives banking and throttle changes their weighted feel.
  const targetSpeed = state.boost ? BOOST_SPEED : (state.brake ? BRAKE_SPEED : SC.CRUISE_SPEED);
  state.speed = SC.smoothToward(state.speed, targetSpeed, 0.55, dt);
  state.vx = SC.smoothToward(state.vx, state.steerX * 205 + state.windX, 0.16, dt);
  state.vy = SC.smoothToward(state.vy, state.steerY * 158, 0.16, dt);
  state.bank = SC.smoothToward(state.bank, state.steerX * 0.85, 0.14, dt);
  state.pitchVis = SC.smoothToward(state.pitchVis, state.steerY, 0.18, dt);

  const prev = { x: state.px, y: state.py, z: state.pz };
  state.px += state.vx * dt;
  state.py += state.vy * dt;
  state.pz += state.speed * dt;
  const now = { x: state.px, y: state.py, z: state.pz };

  // Soft world bounds: skim the sea or kiss the ceiling and bounce
  // back, never crash. The skim popup is rate-limited so riding the
  // floor cannot evict the ring popups that matter.
  state.skimT = Math.max(0, (state.skimT || 0) - dt);
  if (state.py < 26) {
    state.py = 26;
    state.vy = Math.abs(state.vy) * 0.5;
    if (state.mode === 'play' && state.skimT <= 0) {
      SC.addPopup(state, 'SKIMMED THE SEA!', '#9fd8e8');
      state.skimT = 2.5;
    }
  }
  if (state.py > 288) {
    state.py = 288;
    state.vy = -Math.abs(state.vy) * 0.5;
  }
  state.px = SC.clamp(state.px, -310, 310);

  if (ring) resolveRingCrossing(state, ring, prev, now);
  resolveStars(state, prev, now);
  state.invulnT = Math.max(0, state.invulnT - dt);
  resolveHazards(state, prev, now);
  advanceClock(state, dt);
  ageEffects(state, dt);
};

// Double-tap A/D (or ←/→) inside a third of a second: a full barrel
// roll for style points, on a short cooldown so it cannot be farmed.
SC.tryBarrelRoll = function tryBarrelRoll(state, dir) {
  const now = state.elapsed;
  const isDoubleTap = state.lastTap.dir === dir && now - state.lastTap.t < 0.32;
  state.lastTap = { dir, t: now };
  const blocked = !isDoubleTap || state.mode !== 'play' ||
    state.rollCooldown > 0 || state.rollT > 0;
  if (blocked) return false;
  state.rollT = 1;
  state.rollDir = dir;
  state.rollCooldown = 1.6;
  state.score += ROLL_POINTS;
  SC.addPopup(state, 'BARREL ROLL +' + ROLL_POINTS + ' STYLE', '#7bf1d3');
  SC.spawnBurst(state, state.px, state.py, state.pz + 30, '#7bf1d3', 22, 95);
  SC.audio.rollWhoosh();
  return true;
};

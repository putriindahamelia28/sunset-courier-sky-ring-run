// flight-rules.js — the courier flight model and scoring rules.
// Arcade, not simulation: the plane always flies forward, banking turns
// it, W climbs / S dives (non-inverted, labelled on the HUD), the sky
// itself is forgiving — sea and ceiling bounce you back, only hazards
// and the clock can end the run. A missed ring costs 6 seconds and is
// re-queued ahead, so a run can always still be won.
'use strict';
SC.CRUISE_SPEED = 190;

SC.spawnBurst = function spawnBurst(state, x, y, z, color, count, spread) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random()) * (spread || 90);
    state.particles.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.5, t: 0, color, r: 2 + Math.random() * 3.5 });
  }
};
SC.addPopup = function addPopup(state, text, color, big) {
  state.popups.push({ text, color: color || '#ffe9a8', big: !!big, t: 0 });
  if (state.popups.length > 3) state.popups.shift();
};
SC.setBanner = function setBanner(state, text, seconds) {
  state.banner = text; state.bannerT = seconds || 2.4;
};

// Crossing test: did the segment prev->now pierce the plane z = targetZ,
// and where (interpolated x,y)? Distance-only checks tunnel at boost speed.
SC.crossingPoint = function crossingPoint(prev, now, targetZ) {
  if (prev.z >= targetZ || now.z < targetZ) return null;
  const t = (targetZ - prev.z) / Math.max(1e-6, now.z - prev.z);
  return { x: prev.x + (now.x - prev.x) * t, y: prev.y + (now.y - prev.y) * t };
};

SC.finishRun = function finishRun(state, won, reason) {
  state.mode = won ? 'won' : 'lost';
  state.endReason = reason;
  state.popups = []; state.bannerT = 0;
  if (won) {
    state.timeBonus = Math.round(state.timeLeft) * 50 + state.hull * 500;
    state.score += state.timeBonus;
  }
  state.newBest = SC.saveBestScore(state.courseId, state.score, state.ringIndex, won);
  SC.audio.fanfare(won);
};

// stepFlight(state, dt, autopilot) — one fixed simulation step.
SC.stepFlight = function stepFlight(state, dt, autopilot) {
  const ring = SC.activeRing(state);
  const windyEarly = state.ringIndex >= 8;
  const windNow = windyEarly ? Math.sin(state.elapsed * 0.55) * state.course.wind : 0;
  if (autopilot && ring) {  // title demo: steer at the gold ring,
    // crabbing into the crosswind the way the HUD teaches a human to.
    state.steerX = SC.clamp((ring.x - state.px - windNow * 0.85) / 130, -1, 1);
    state.steerY = SC.clamp((ring.y - state.py) / 90, -1, 1);
    state.boost = false; state.brake = false;
  }
  // Crosswind arrives with ring 9: a slow sinus gust, announced, with
  // HUD + particle cues so drift reads as weather, not broken controls.
  const windy = state.ringIndex >= 8;
  state.windX = windy ? Math.sin(state.elapsed * 0.55) * state.course.wind : 0;
  if (windy && !state.windWarned && state.mode === 'play') {
    state.windWarned = true;
    SC.setBanner(state, '⚠ CROSSWIND AHEAD — CRAB INTO IT!', 3);
  }

  const targetSpeed = state.boost ? 285 : (state.brake ? 118 : SC.CRUISE_SPEED);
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

  // Soft world bounds: skim the sea / kiss the ceiling, never crash.
  // The skim popup is rate-limited: riding the floor used to queue a
  // fresh copy every step and evict the ring popups that matter.
  state.skimT = Math.max(0, (state.skimT || 0) - dt);
  if (state.py < 26) {
    state.py = 26; state.vy = Math.abs(state.vy) * 0.5;
    if (state.mode === 'play' && state.skimT <= 0) {
      SC.addPopup(state, 'SKIMMED THE SEA!', '#9fd8e8');
      state.skimT = 2.5;
    }
  }
  if (state.py > 288) { state.py = 288; state.vy = -Math.abs(state.vy) * 0.5; }
  state.px = SC.clamp(state.px, -310, 310);

  // --- the active ring ---
  if (ring) {
    const hit = SC.crossingPoint(prev, now, ring.z);
    if (hit) {
      const dist = Math.hypot(hit.x - ring.x, hit.y - ring.y);
      if (dist <= ring.r) {
        const perfect = dist <= ring.r * 0.34;
        const live = state.mode === 'play';   // title demo scores nothing
        if (live) { state.combo++; state.bestCombo = Math.max(state.bestCombo, state.combo); }
        const gained = 1000 + (Math.max(1, state.combo) - 1) * 150 + (perfect ? 500 : 0);
        if (live) state.score += gained;
        if (perfect && live) state.perfects++;
        ring.state = perfect ? 'perfect' : 'hit';
        state.ringIndex++;
        SC.spawnBurst(state, ring.x, ring.y, ring.z, perfect ? '#ffe066' : '#7bf1d3', perfect ? 42 : 26, 120);
        if (live) SC.addPopup(state, (perfect ? 'PERFECT LINE +' : 'RING ' + ring.n + ' +') + gained +
          (state.combo > 1 ? '  ×' + state.combo + ' COMBO' : ''), perfect ? '#ffe066' : '#b8fff1', perfect);
        SC.audio.ringChime(state.combo, perfect);
        if (state.ringIndex >= SC.RING_COUNT && state.mode === 'play') {
          SC.finishRun(state, true, 'All 12 rings threaded — the mail is delivered!');
        } else if (state.ringIndex >= SC.RING_COUNT) { // demo loops forever
          const fresh = SC.createFlightState(state.courseId);
          Object.assign(state, fresh, { mode: 'title', demoT: state.demoT });
        }
      } else if (state.mode === 'play') {
        // Miss: -6s, combo broken, ring re-queued ahead. No U-turns.
        state.misses++; state.combo = 0; state.timeLeft -= 6;
        // Re-queue ahead WITHOUT leapfrogging later rings: shift the
        // whole remaining chain so order and spacing survive the miss.
        for (let i = state.ringIndex; i < state.rings.length; i++) state.rings[i].z += 1650;
        state.flash = 0.35;
        SC.addPopup(state, 'MISSED RING ' + ring.n + '  −6s — IT LOOPS AHEAD', '#ff9a9a', true);
        SC.audio.missBuzz();
      } else { for (let i = state.ringIndex; i < state.rings.length; i++) state.rings[i].z += 1650; }
    }
  }
  // --- stars on the brave line ---
  for (const star of state.stars) {
    if (star.taken) continue;
    const c = SC.crossingPoint(prev, now, star.z);
    if (c && Math.hypot(c.x - star.x, c.y - star.y) < 52) {
      star.taken = true;
      if (state.mode === 'play') { state.starsGot++; state.score += 250; }
      SC.spawnBurst(state, star.x, star.y, star.z, '#ffd93d', 18, 80);
      if (state.mode === 'play') SC.addPopup(state, '★ +250', '#ffd93d');
      SC.audio.starPing();
    }
  }
  // --- hazards: storm balloons and rock spires ---
  state.invulnT = Math.max(0, state.invulnT - dt);
  for (const hz of state.hazards) {
    if (hz.hit) continue;
    const c = SC.crossingPoint(prev, now, hz.z);
    if (c && Math.hypot(c.x - hz.x, c.y - hz.y) < 46 && state.invulnT <= 0) {
      hz.hit = true;
      if (state.mode === 'play') {
        state.hull--; state.combo = 0; state.invulnT = 1.6;
        state.shake = 0.55; state.flash = 0.5;
        SC.spawnBurst(state, hz.x, hz.y, hz.z, '#ff7a5c', 34, 130);
        SC.addPopup(state, hz.kind === 'balloon' ? 'STORM BALLOON! −1 HULL' : 'ROCK SPIRE! −1 HULL', '#ffb09a', true);
        SC.audio.hazardThud();
        if (state.hull <= 0) SC.finishRun(state, false, 'The little courier plane could not take another hit.');
      }
    }
  }
  // --- clock ---
  if (state.mode === 'play') {
    state.elapsed += dt;
    state.timeLeft -= dt;
    // One clear last-call so the end never arrives unannounced while
    // the pilot is watching the ring instead of the clock.
    if (state.timeLeft <= 10 && !state.lowTimeWarned) {
      state.lowTimeWarned = true;
      SC.setBanner(state, '⏱ 10 SECONDS — BOOST FOR THE RING!', 2.4);
      SC.audio.missBuzz();
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      SC.finishRun(state, false, 'The sun set on ring ' + (state.ringIndex + 1) + ' of 12.');
    }
  } else { state.elapsed += dt; state.demoT += dt; }

  // --- juice bookkeeping ---
  state.bannerT = Math.max(0, state.bannerT - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.flash = Math.max(0, state.flash - dt);
  state.rollCooldown = Math.max(0, state.rollCooldown - dt);
  if (state.rollT > 0) state.rollT = Math.max(0, state.rollT - dt / 0.65);
  for (const p of state.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 60 * dt; }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const p of state.popups) p.t += dt;
  state.popups = state.popups.filter((p) => p.t < 1.7);
  state.contrail.push({ x: state.px, y: state.py - 4, z: state.pz - 6, t: 0 });
  for (const c of state.contrail) c.t += dt;
  state.contrail = state.contrail.filter((c) => c.t < 1.15);
};

// tryBarrelRoll(state, dir) — double-tap A/D: style points, teal trail.
SC.tryBarrelRoll = function tryBarrelRoll(state, dir) {
  const now = state.elapsed;
  const isDouble = state.lastTap.dir === dir && now - state.lastTap.t < 0.32;
  state.lastTap = { dir, t: now };
  if (!isDouble || state.mode !== 'play' || state.rollCooldown > 0 || state.rollT > 0) return false;
  state.rollT = 1; state.rollDir = dir; state.rollCooldown = 1.6;
  state.score += 100;
  SC.addPopup(state, 'BARREL ROLL +100 STYLE', '#7bf1d3');
  SC.spawnBurst(state, state.px, state.py, state.pz + 30, '#7bf1d3', 22, 95);
  SC.audio.rollWhoosh();
  return true;
};

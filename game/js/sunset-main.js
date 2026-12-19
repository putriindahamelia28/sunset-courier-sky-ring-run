// sunset-main.js — boot, the fixed-timestep loop and scene composition.
//
// Sunset Courier: thread 12 gold sky rings over a sunset archipelago
// before the clock runs out. The simulation steps at a fixed 60 Hz
// whatever the display refresh rate, courses are seeded, and the whole
// game is dependency-free Canvas 2D — open index.html and fly.
'use strict';

(function bootSunsetCourier() {
  const canvas = document.getElementById('game');
  canvas.width = SC.W;
  canvas.height = SC.H;
  const ctx = canvas.getContext('2d', { alpha: false });

  let state = SC.createFlightState(0); // the title demo flies Sunset
  // Reduced motion: no screen shake or hit flash. Render-only — the
  // simulation, timer and scoring are identical either way.
  const reducedMotion = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let restartArmedAt = -9; // R during play needs a confirming second press

  function selectCourse(id) {
    if (state.mode !== 'title') return;
    state = SC.createFlightState(id);
  }

  function beginRun() {
    SC.audio.ensureAudioStarted();
    input.resetPointer(); // wings level: no bank toward the start click
    state = SC.startCourierRun(state);
  }

  function backToTitle() { // T: change route after any run
    input.resetPointer();
    state = SC.createFlightState(state.courseId);
  }

  function togglePause() {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
  }

  function handleRestartKey() {
    // Instant from pause and the end screens; mid-flight, one stray
    // press must not throw the run away, so the first R only arms the
    // restart (with a banner) and a second within 2.5s confirms it.
    const nowSeconds = performance.now() / 1000;
    if (state.mode === 'play' && nowSeconds - restartArmedAt > 2.5) {
      restartArmedAt = nowSeconds;
      state.banner = 'PRESS R AGAIN TO RESTART';
      state.bannerT = 2.5;
      return;
    }
    restartArmedAt = -9;
    beginRun();
  }

  const input = SC.createInput(canvas, {
    onKeyDown(code) {
      SC.audio.ensureAudioStarted();
      if (code === 'KeyM') { SC.audio.toggleMute(); return; }

      if (state.mode === 'title') {
        if (code === 'Digit1') selectCourse(0);
        else if (code === 'Digit2') selectCourse(1);
        else if (code === 'Digit3') selectCourse(2);
        else if (code === 'Enter') beginRun(); // Space is brake, never start
        return;
      }

      if (code === 'KeyP' || code === 'Escape') { togglePause(); return; }
      if (code === 'KeyT') { backToTitle(); return; }
      if (code === 'KeyR') { handleRestartKey(); return; }
      if (code === 'Enter' && (state.mode === 'won' || state.mode === 'lost')) {
        beginRun();
        return;
      }
      if (code === 'KeyA' || code === 'ArrowLeft') SC.tryBarrelRoll(state, -1);
      if (code === 'KeyD' || code === 'ArrowRight') SC.tryBarrelRoll(state, 1);
    },

    onPointerDown(x, y) {
      SC.audio.ensureAudioStarted();
      if (state.mode === 'title') {
        // Route pills occupy y 342..398 at x 132/320/508 (see render-hud);
        // a click anywhere else on the title takes off.
        if (y >= 342 && y <= 398) {
          for (let i = 0; i < 3; i++) {
            const pillX = 132 + i * 188;
            if (x >= pillX && x <= pillX + 172) { selectCourse(i); return; }
          }
        }
        beginRun();
      } else if (state.mode === 'won' || state.mode === 'lost') {
        beginRun();
      } else if (state.mode === 'pause') {
        state.mode = 'play';
      }
    },
  });

  // Alt-tabbing away must not leave the clock running (or a steering
  // key latched) while nobody is flying.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'play') state.mode = 'pause';
  });
  window.addEventListener('blur', () => {
    if (state.mode === 'play') state.mode = 'pause';
  });

  // --- rendering ---------------------------------------------------------

  function renderWorld(t) {
    ctx.save();
    if (state.shake > 0 && !reducedMotion) {
      const magnitude = state.shake * 16;
      ctx.translate((Math.random() - 0.5) * magnitude,
        (Math.random() - 0.5) * magnitude);
    }
    SC.drawSkyAndSea(ctx, state, t);
    SC.drawIslands(ctx, state);

    // Rings, stars and hazards paint far-to-near so nearer objects
    // overlap farther ones correctly.
    const drawables = [];
    state.rings.forEach((ring, i) => {
      if (ring.z <= state.pz - 40) return;
      drawables.push({
        z: ring.z,
        draw: () => SC.drawRingHoop(ctx, state, ring,
          i === state.ringIndex, t, i === state.ringIndex + 1),
      });
    });
    for (const star of state.stars) {
      drawables.push({ z: star.z, draw: () => SC.drawStarPickup(ctx, state, star, t) });
    }
    for (const hazard of state.hazards) {
      if (hazard.hit) continue;
      drawables.push({ z: hazard.z, draw: () => SC.drawHazard(ctx, state, hazard, t) });
    }
    drawables.sort((a, b) => b.z - a.z).forEach((entry) => entry.draw());

    SC.drawClouds(ctx, state);
    SC.drawGuideDots(ctx, state, t);
    SC.drawCourierPlane(ctx, state, t);
    SC.drawParticlesAndPopups(ctx, state);
    SC.drawMotionStreaks(ctx, state, t);
    ctx.restore();

    if (state.flash > 0 && !reducedMotion) {
      ctx.fillStyle = 'rgba(255,70,60,' + (state.flash * 0.35) + ')';
      ctx.fillRect(0, 0, SC.W, SC.H);
    }
    SC.drawHud(ctx, state);
    if (state.mode === 'title') SC.drawTitleScreen(ctx, state, t);
    else if (state.mode === 'pause') SC.drawPauseScreen(ctx, state);
    else if (state.mode === 'won' || state.mode === 'lost') {
      SC.drawEndScreen(ctx, state, t);
    }
  }

  // --- fixed-step loop ----------------------------------------------------

  const FIXED_DT = 1 / 60;
  let accumulator = 0;
  let lastTimestamp = performance.now();
  let frameCount = 0;

  function stepSimulation() {
    if (state.mode === 'play') {
      SC.applyInputToSteering(state, input);
      SC.stepFlight(state, FIXED_DT, false);
    } else if (state.mode === 'title') {
      SC.stepFlight(state, FIXED_DT, true); // autopilot demo
    } else if (state.mode === 'won' || state.mode === 'lost') {
      // A gentle victory glide continues behind the end panel.
      state.pz += 60 * FIXED_DT;
      state.elapsed += FIXED_DT;
      for (const popup of state.popups) popup.t += FIXED_DT;
      state.popups = state.popups.filter((p) => p.t < 1.7);
    }
  }

  // A small read-only snapshot of the run, refreshed every frame. It
  // costs nothing in play and makes the game's state inspectable from
  // the browser console while developing or verifying a build.
  function publishSnapshot() {
    const active = SC.activeRing(state);
    const bestEntry = SC.loadBestScores()[state.courseId];
    window.__SC__ = {
      ready: true,
      frame: frameCount,
      state: state.mode,
      score: state.score,
      combo: state.combo,
      rings: state.ringIndex,
      hull: state.hull,
      timeLeft: state.timeLeft,
      course: state.courseId,
      speed: state.speed,
      heading: SC.headingDegrees(state),
      boost: state.boost,
      bank: state.bank,
      px: state.px,
      py: state.py,
      pz: state.pz,
      rollT: state.rollT,
      ringDz: active ? Math.round(active.z - state.pz) : null,
      ringD: active
        ? Math.round(active.r * 560 / Math.max(1, active.z - state.pz) * 2)
        : null,
      best: bestEntry ? bestEntry.score : null,
      popups: state.popups.map((p) => p.text),
      muted: SC.audio.muted,
    };
  }

  function frame(now) {
    const elapsed = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    accumulator += elapsed;

    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 5 && !state.hold) {
      stepSimulation();
      accumulator -= FIXED_DT;
      steps++;
    }
    // After a long stall (or a held frame), drop the backlog instead
    // of fast-forwarding the plane through the next ring.
    if (steps >= 5 || state.hold) accumulator = 0;

    SC.audio.updateMusicLoop();
    renderWorld(now / 1000);
    frameCount++;
    publishSnapshot();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

// sunset-main.js — boot, fixed-timestep loop and scene composition.
// Sunset Courier: thread 12 gold sky rings over a sunset archipelago
// before the clock runs out. Fixed 60Hz simulation, seeded courses,
// Canvas 2D only, no network, no assets — open index.html and fly.
'use strict';
(function bootSunsetCourier() {
  const canvas = document.getElementById('game');
  canvas.width = SC.W; canvas.height = SC.H;
  const ctx = canvas.getContext('2d', { alpha: false });
  let state = SC.createFlightState(0);   // title demo flies Sunset
  // Reduced motion: no screen shake or hit flash (render-only; the
  // simulation, timer and scoring are identical either way).
  const reducedMotion = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let restartArmT = -9;   // R during play needs a confirming second press

  function selectCourse(id) {
    if (state.mode !== 'title') return;
    state = SC.createFlightState(id);
  }
  function beginRun() {
    SC.audio.ensureAudioStarted();
    input.resetPointer();          // no bank toward the start click
    state = SC.startCourierRun(state);
  }
  function backToTitle() {          // change route after any run (T)
    input.resetPointer();
    state = SC.createFlightState(state.courseId);
  }
  const input = SC.createInput(canvas, {
    onKeyDown(code) {
      SC.audio.ensureAudioStarted();
      if (code === 'KeyM') { SC.audio.toggleMute(); return; }
      if (state.mode === 'title') {
        if (code === 'Digit1') selectCourse(0);
        else if (code === 'Digit2') selectCourse(1);
        else if (code === 'Digit3') selectCourse(2);
        else if (code === 'Enter') beginRun();   // Space is brake, never start
        return;
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (state.mode === 'play') state.mode = 'pause';
        else if (state.mode === 'pause') state.mode = 'play';
        return;
      }
      if (code === 'KeyT') { backToTitle(); return; }
      if (code === 'KeyR' && state.mode !== 'title') {
        // Instant from pause/end screens; during play one stray press
        // must not throw the run away, so arm + banner, confirm <2.5s.
        const nowS = performance.now() / 1000;
        if (state.mode === 'play' && nowS - restartArmT > 2.5) {
          restartArmT = nowS;
          state.banner = 'PRESS R AGAIN TO RESTART';
          state.bannerT = 2.5;
          return;
        }
        restartArmT = -9; beginRun(); return;
      }
      if (code === 'Enter' && (state.mode === 'won' || state.mode === 'lost')) { beginRun(); return; }
      if (code === 'KeyA' || code === 'ArrowLeft') SC.tryBarrelRoll(state, -1);
      if (code === 'KeyD' || code === 'ArrowRight') SC.tryBarrelRoll(state, 1);
    },
    onPointerDown(x, y) {
      SC.audio.ensureAudioStarted();
      if (state.mode === 'title') {
        // Course pills live at y 342..398, x 132/320/508 (see render-hud).
        if (y >= 342 && y <= 398) {
          for (let i = 0; i < 3; i++) {
            const px = 132 + i * 188;
            if (x >= px && x <= px + 172) { selectCourse(i); return; }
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'play') state.mode = 'pause';
  });
  // Alt-tabbing to another window must not leave the clock running
  // (or a steering key latched) while nobody is flying.
  window.addEventListener('blur', () => {
    if (state.mode === 'play') state.mode = 'pause';
  });

  function render(t) {
    ctx.save();
    if (state.shake > 0 && !reducedMotion) {
      const m = state.shake * 16;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    SC.drawSkyAndSea(ctx, state, t);
    SC.drawIslands(ctx, state);
    // World objects far-to-near so nearer hoops overlap correctly.
    const drawables = [];
    state.rings.forEach((ring, i) => {
      if (ring.z > state.pz - 40) drawables.push({ z: ring.z, draw: () => SC.drawRingHoop(ctx, state, ring, i === state.ringIndex, t, i === state.ringIndex + 1) });
    });
    state.stars.forEach((star) => drawables.push({ z: star.z, draw: () => SC.drawStarPickup(ctx, state, star, t) }));
    state.hazards.forEach((hz) => { if (!hz.hit) drawables.push({ z: hz.z, draw: () => SC.drawHazard(ctx, state, hz, t) }); });
    drawables.sort((a, b) => b.z - a.z).forEach((d) => d.draw());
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
    else if (state.mode === 'won' || state.mode === 'lost') SC.drawEndScreen(ctx, state, t);
  }

  const FIXED_DT = 1 / 60;
  let acc = 0, last = performance.now(), frameCount = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= FIXED_DT && steps < 5 && !state.hold) {
      if (state.mode === 'play') {
        SC.applyInputToSteering(state, input);
        SC.stepFlight(state, FIXED_DT, false);
      } else if (state.mode === 'title') {
        SC.stepFlight(state, FIXED_DT, true);
      } else if (state.mode === 'won' || state.mode === 'lost') {
        // Gentle victory glide behind the end panel.
        state.pz += 60 * FIXED_DT; state.elapsed += FIXED_DT;
        for (const p of state.popups) p.t += FIXED_DT;
        state.popups = state.popups.filter((p) => p.t < 1.7);
      }
      acc -= FIXED_DT; steps++;
    }
    if (steps >= 5 || state.hold) acc = 0;
    SC.audio.updateMusicLoop();
    render(now / 1000);
    frameCount++;
    const active = SC.activeRing(state);
    const bestEntry = SC.loadBestScores()[state.courseId];
    window.__SC__ = { ready: true, frame: frameCount, state: state.mode,
      score: state.score, combo: state.combo, rings: state.ringIndex, hull: state.hull,
      timeLeft: state.timeLeft, course: state.courseId, speed: state.speed,
      boost: state.boost, bank: state.bank,
      px: state.px, py: state.py, pz: state.pz, rollT: state.rollT,
      ringDz: active ? Math.round(active.z - state.pz) : null,
      ringD: active ? Math.round(active.r * 560 / Math.max(1, active.z - state.pz) * 2) : null,
      best: bestEntry ? bestEntry.score : null,
      popups: state.popups.map((p) => p.text),
      muted: SC.audio.muted };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// render-sky.js — the archipelago backdrop and the fake-3D camera.
//
// Everything in Sunset Courier is Canvas 2D. Depth comes from one
// projection: a world point's screen position and scale shrink with
// its distance ahead of the plane, and the camera trails the plane at
// 62% of its lateral/vertical offset so steering visibly swings the
// world. Sky, sea, mountains, islands and clouds are all painted
// through that same projection, which is what makes speed and
// altitude readable at a glance.
'use strict';

SC.W = 1280;
SC.H = 720;
SC.HORIZON = 408;
const TAU = Math.PI * 2;
const FOCAL = 560; // projection scale: screen size = world size * FOCAL / dz

// project(state, x, y, z) -> {x, y, s, dz} screen point plus scale, or
// null when the point is at/behind the camera plane.
SC.project = function project(state, x, y, z) {
  const dz = z - state.pz;
  if (dz < 10) return null;
  const s = FOCAL / dz;
  return {
    x: 640 + (x - state.px * 0.62) * s,
    y: 398 - (y - state.py * 0.62 - 57) * s,
    s,
    dz,
  };
};

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

// --- sky, sun/moon, sea -------------------------------------------------

function paintSkyGradient(ctx, course) {
  const gradient = ctx.createLinearGradient(0, 0, 0, SC.HORIZON + 60);
  course.sky.forEach((colour, i) => {
    gradient.addColorStop(i / (course.sky.length - 1), colour);
  });
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SC.W, SC.H);
}

function paintSkyStars(ctx, state, t) {
  const darkness = state.course.night;
  if (darkness <= 0) return;
  ctx.fillStyle = '#ffffff';
  for (const star of state.scenery.skyStars) {
    const twinkle = 0.55 + 0.45 * Math.sin(t * 2 + star.tw);
    ctx.globalAlpha = darkness * twinkle;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The sun (or, on Night, the moon) sits low and off to the right so the
// gold ring stays the hero of the frame; its glow tints the sea below.
function paintSunOrMoon(ctx, course) {
  const sunX = 1108;
  const sunY = course.sunY;
  const isMoon = course.night > 0.8;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 230);
  glow.addColorStop(0, isMoon ? 'rgba(220,235,255,0.55)' : 'rgba(255,190,110,0.75)');
  glow.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);

  ctx.fillStyle = course.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, isMoon ? 42 : 58, 0, TAU);
  ctx.fill();
  if (isMoon) {
    ctx.fillStyle = 'rgba(180,200,225,0.5)';
    for (const [dx, dy, r] of [[-14, -8, 9], [12, 10, 7], [4, -20, 5]]) {
      ctx.beginPath();
      ctx.arc(sunX + dx, sunY + dy, r, 0, TAU);
      ctx.fill();
    }
  }
}

// Sea base gradient, then two scrolling detail layers: a glitter path
// under the sun and foam wave crests across the whole foreground, so
// the lower frame reads as fast-moving water, never a flat dark slab.
// Both layers wrap on a fixed z period keyed to the plane's progress.
function paintSea(ctx, state) {
  const course = state.course;
  const sea = ctx.createLinearGradient(0, SC.HORIZON, 0, SC.H);
  sea.addColorStop(0, course.seaHi);
  sea.addColorStop(0.18, course.sea);
  sea.addColorStop(1, '#081426');
  ctx.fillStyle = sea;
  ctx.fillRect(0, SC.HORIZON, SC.W, SC.H - SC.HORIZON);
  ctx.lineCap = 'round';

  ctx.strokeStyle = course.night > 0.8
    ? 'rgba(200,230,255,0.9)' : 'rgba(255,214,150,0.9)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 34; i++) {
    const zz = ((i * 173 - state.pz) % 2600 + 2600) % 2600;
    const p = SC.project(state, 1108 - 640, 0, state.pz + 120 + zz);
    if (!p) continue;
    const width = 30 + p.s * 150 * (0.5 + 0.5 * Math.sin(i * 7.3));
    const y = Math.max(SC.HORIZON + 4, p.y);
    ctx.globalAlpha = 0.12 + 0.30 * (1 - zz / 2600);
    ctx.beginPath();
    ctx.moveTo(p.x - width / 2, y);
    ctx.lineTo(p.x + width / 2, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(210,245,255,0.9)';
  for (let i = 0; i < 46; i++) {
    const zz = ((i * 211 - state.pz) % 2400 + 2400) % 2400;
    const p = SC.project(state, ((i * 397) % 1200) - 600, 0, state.pz + 130 + zz);
    if (!p || p.y < SC.HORIZON + 8) continue;
    const width = Math.min(190, 18 + p.s * 58);
    // Denser, brighter crests in the lower third keep the foreground
    // corners alive as near-ground motion.
    ctx.globalAlpha = 0.08 + 0.30 * (1 - zz / 2400) + (p.y > 555 ? 0.14 : 0);
    ctx.lineWidth = Math.max(1, Math.min(3, p.s * 1.7));
    ctx.beginPath();
    ctx.moveTo(p.x - width / 2, p.y);
    ctx.quadraticCurveTo(p.x, p.y - width * 0.09, p.x + width / 2, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// One parallax mountain silhouette on the horizon; two layers at
// different scroll rates give the distance its depth.
SC.drawMountainRidge = function drawMountainRidge(ctx, state, parallax, amp, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, SC.HORIZON);
  for (let x = 0; x <= SC.W; x += 32) {
    const swell = Math.sin(x * 0.011 + state.pz * parallax) * 0.6 +
      Math.sin(x * 0.0043 - state.pz * parallax * 0.6) * 0.4;
    ctx.lineTo(x, SC.HORIZON - 12 - Math.abs(swell) * amp);
  }
  ctx.lineTo(SC.W, SC.HORIZON);
  ctx.closePath();
  ctx.fill();
};

SC.drawSkyAndSea = function drawSkyAndSea(ctx, state, t) {
  paintSkyGradient(ctx, state.course);
  paintSkyStars(ctx, state, t);
  paintSunOrMoon(ctx, state.course);
  paintSea(ctx, state);
  SC.drawMountainRidge(ctx, state, 0.012, 64, 'rgba(43,16,85,0.55)');
  SC.drawMountainRidge(ctx, state, 0.03, 42, 'rgba(24,8,52,0.8)');
};

// --- islands, reefs, foreground islets ----------------------------------

// Recycle a scenery anchor along z: wherever the plane has flown to,
// the anchor's next copy sits one span ahead of its last pass.
function recycledZ(anchorZ, planeZ, span) {
  return anchorZ + Math.floor((planeZ - anchorZ) / span + 1) * span;
}

function paintReefShallows(ctx, state) {
  const span = 14880;
  for (let i = 0; i < 16; i++) {
    const zBase = i * 930 + ((i * 373) % 500);
    const z = recycledZ(zBase, state.pz, span);
    const dz = z - state.pz;
    if (dz < 160 || dz > 4200) continue;
    const p = SC.project(state, ((i * 521) % 1100) - 550, 0, z);
    if (!p || p.x < -360 || p.x > 1640 || p.y < SC.HORIZON + 6) continue;
    const w = Math.min(320, 95 * p.s);
    const h = Math.max(4, w * 0.13);
    ctx.fillStyle = 'rgba(10,70,80,0.55)';
    ellipse(ctx, p.x, p.y, w / 2, h);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,245,255,0.5)';
    ctx.lineWidth = Math.max(1.2, Math.min(3.5, 2.2 * p.s));
    ellipse(ctx, p.x, p.y, w * 0.56, h * 1.35);
    ctx.stroke();
  }
}

function paintPalm(ctx, baseX, baseY, lean, height, s) {
  ctx.strokeStyle = '#4a2f18';
  ctx.lineWidth = Math.max(1.6, 3.4 * s);
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo(baseX + lean * 0.4, baseY - height * 0.6, baseX + lean, baseY - height);
  ctx.stroke();
  // A canopy blob behind the fronds keeps palms readable at distance.
  ctx.fillStyle = 'rgba(10,60,44,0.9)';
  ellipse(ctx, baseX + lean, baseY - height, 17 * s, 9 * s);
  ctx.fill();
  ctx.strokeStyle = '#0a2e28';
  ctx.lineWidth = Math.max(1.4, 3 * s);
  for (let f = 0; f < 5; f++) {
    const angle = -0.4 - f * 0.55;
    ctx.beginPath();
    ctx.moveTo(baseX + lean, baseY - height);
    ctx.quadraticCurveTo(
      baseX + lean + Math.cos(angle) * 24 * s,
      baseY - height + Math.sin(angle) * 13 * s - 7 * s,
      baseX + lean + Math.cos(angle) * 38 * s,
      baseY - height + Math.sin(angle) * 17 * s + 9 * s);
    ctx.stroke();
  }
}

function paintIsland(ctx, state, island, z) {
  const p = SC.project(state, island.x, 0, z);
  if (!p || p.x < -520 || p.x > 1800) return;
  const s = Math.min(p.s, 1.55); // cap foreground size: never swallow the ring
  const w = Math.min(660, island.w * s);
  const h = 30 * s + 4;

  ctx.strokeStyle = 'rgba(230,250,255,0.55)'; // foam collar
  ctx.lineWidth = Math.max(1.5, 2.6 * s);
  ellipse(ctx, p.x, p.y + 2, w * 0.57, h * 0.55);
  ctx.stroke();
  ctx.fillStyle = '#e8c98a'; // sand crescent
  ellipse(ctx, p.x, p.y + 1, w / 2, h * 0.42);
  ctx.fill();
  const dome = ctx.createLinearGradient(0, p.y - h, 0, p.y);
  dome.addColorStop(0, '#14604c');
  dome.addColorStop(1, '#0a332c');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 0.44, h, 0, Math.PI, 0);
  ctx.fill();

  const rng = SC.mulberry32(island.seed | 0);
  for (let i = 0; i < island.palms; i++) {
    const baseX = p.x + (rng() - 0.5) * w * 0.6;
    const baseY = p.y - h * 0.6;
    const lean = (rng() - 0.5) * 26 * s;
    const height = (36 + rng() * 24) * s;
    paintPalm(ctx, baseX, baseY, lean, height, s);
  }
}

// Foreground reef islets sweep past the bottom corners: they grow,
// slide outward and drop off-frame as the plane advances, so the lower
// sea always has near-ground motion. They stay in the corners, under
// the plane and HUD, and never cover the ring or the gauge readouts.
function paintForegroundIslets(ctx, state) {
  for (let i = 0; i < 8; i++) {
    const phase = (((state.pz * 0.55 + i * 389) % 1100) + 1100) % 1100 / 1100;
    const side = i % 2 ? 1 : -1;
    const x = 640 + side * (425 + phase * 340 + ((i * 67) % 70));
    const y = 592 + phase * 158;
    const w = 150 + phase * 340;
    const h = w * 0.15;

    ctx.globalAlpha = 0.30 + 0.70 * phase;
    ctx.fillStyle = 'rgba(8,64,74,0.85)'; // reef shallows
    ellipse(ctx, x, y, w * 0.58, h);
    ctx.fill();
    ctx.strokeStyle = 'rgba(225,250,255,0.75)'; // foam rim
    ctx.lineWidth = 2 + phase * 3;
    ellipse(ctx, x, y, w * 0.62, h * 1.18);
    ctx.stroke();
    ctx.fillStyle = '#e8c98a'; // sand crescent
    ellipse(ctx, x, y - h * 0.18, w * 0.40, h * 0.62);
    ctx.fill();
    const dome = ctx.createLinearGradient(0, y - h * 1.5, 0, y);
    dome.addColorStop(0, '#17684f');
    dome.addColorStop(1, '#0a332c');
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.22, w * 0.33, h * 1.05, 0, Math.PI, 0);
    ctx.fill();

    if (phase > 0.45) { // palm silhouette once the islet is close
      const baseX = x - side * w * 0.16;
      const baseY = y - h * 0.85;
      const lean = side * (14 + phase * 26);
      const height = 44 + phase * 62;
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = 3 + phase * 3.5;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(baseX + lean * 0.4, baseY - height * 0.6, baseX + lean, baseY - height);
      ctx.stroke();
      ctx.fillStyle = 'rgba(8,52,38,0.95)';
      ellipse(ctx, baseX + lean, baseY - height, 20 + phase * 22, 9 + phase * 9);
      ctx.fill();
      ctx.strokeStyle = '#082e26';
      ctx.lineWidth = 2.5 + phase * 2;
      for (let f = 0; f < 5; f++) {
        const angle = -0.35 - f * 0.55;
        ctx.beginPath();
        ctx.moveTo(baseX + lean, baseY - height);
        ctx.quadraticCurveTo(
          baseX + lean + Math.cos(angle) * (26 + phase * 30),
          baseY - height + Math.sin(angle) * 14 - 8,
          baseX + lean + Math.cos(angle) * (42 + phase * 44),
          baseY - height + Math.sin(angle) * 18 + 10);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

SC.drawIslands = function drawIslands(ctx, state) {
  paintReefShallows(ctx, state);
  const span = 16120;
  const visible = state.scenery.islands
    .map((island) => ({ island, z: recycledZ(island.z, state.pz, span) }))
    .filter((entry) => entry.z - state.pz > 200 && entry.z - state.pz < 5200)
    .sort((a, b) => b.z - a.z); // far to near
  for (const entry of visible) paintIsland(ctx, state, entry.island, entry.z);
  paintForegroundIslets(ctx, state);
};

// --- clouds -------------------------------------------------------------

// Soft layered puffs, size- and alpha-capped so a near cloud drifts
// past as atmosphere instead of blanketing the HUD or the ring.
SC.drawClouds = function drawClouds(ctx, state) {
  const span = 16320;
  const visible = state.scenery.clouds
    .map((cloud) => ({ cloud, z: recycledZ(cloud.z, state.pz, span) }))
    .filter((entry) => entry.z - state.pz > 420 && entry.z - state.pz < 4600)
    .sort((a, b) => b.z - a.z);
  const puffColour = state.course.night > 0.8
    ? 'rgba(160,190,230,0.16)' : 'rgba(255,205,190,0.18)';

  for (const { cloud, z } of visible) {
    const p = SC.project(state, cloud.x, cloud.y, z);
    if (!p || p.x < -360 || p.x > 1640) continue;
    const w = Math.min(300, cloud.w * p.s);
    ctx.fillStyle = 'rgba(60,25,80,0.16)'; // shaded underside
    ellipse(ctx, p.x, p.y + w * 0.10, w * 0.5, w * 0.15);
    ctx.fill();
    ctx.fillStyle = puffColour;
    const puffs = [[0, 0, 0.52], [-0.34, 0.10, 0.36], [0.34, 0.08, 0.40], [0.05, -0.16, 0.38]];
    for (const [dx, dy, r] of puffs) {
      ellipse(ctx, p.x + dx * w, p.y + dy * w * 0.4, w * r, w * r * 0.34);
      ctx.fill();
    }
  }
};

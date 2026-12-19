// render-sky.js — the sunset archipelago backdrop: gradient sky, sun or
// moon with a glitter path on the sea, two mountain silhouettes, palm
// islands and drifting clouds. Everything is projected from the same
// fake-3D camera as the rings, so speed and altitude read at a glance.
'use strict';
SC.W = 1280; SC.H = 720; SC.HORIZON = 408;

// project(state, x, y, z) -> {x, y, s} screen point + scale, or null behind.
SC.project = function project(state, x, y, z) {
  const dz = z - state.pz;
  if (dz < 10) return null;
  const s = 560 / dz;
  return { x: 640 + (x - state.px * 0.62) * s,
           y: 398 - (y - state.py * 0.62 - 57) * s, s, dz };
};

SC.drawSkyAndSea = function drawSkyAndSea(ctx, state, t) {
  const course = state.course;
  const grad = ctx.createLinearGradient(0, 0, 0, SC.HORIZON + 60);
  course.sky.forEach((c, i) => grad.addColorStop(i / (course.sky.length - 1), c));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, SC.W, SC.H);

  // Stars fade in as the route darkens (Dusk, then Night).
  if (course.night > 0) {
    for (const st of state.scenery.skyStars) {
      const tw = 0.55 + 0.45 * Math.sin(t * 2 + st.tw);
      ctx.globalAlpha = course.night * tw;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Sun (or moon) low over the sea, offset so the ring stays the hero.
  const sunX = 1108, sunY = course.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 230);
  glow.addColorStop(0, course.night > 0.8 ? 'rgba(220,235,255,0.55)' : 'rgba(255,190,110,0.75)');
  glow.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.fillStyle = course.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, course.night > 0.8 ? 42 : 58, 0, 6.29); ctx.fill();
  if (course.night > 0.8) { // moon craters
    ctx.fillStyle = 'rgba(180,200,225,0.5)';
    [[-14, -8, 9], [12, 10, 7], [4, -20, 5]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.arc(sunX + dx, sunY + dy, r, 0, 6.29); ctx.fill();
    });
  }

  // Sea with a moving glitter path under the sun, plus foam wave crests
  // scrolling across the whole foreground so the lower frame reads as
  // fast-moving water, never a flat dark slab.
  const sea = ctx.createLinearGradient(0, SC.HORIZON, 0, SC.H);
  sea.addColorStop(0, course.seaHi); sea.addColorStop(0.18, course.sea); sea.addColorStop(1, '#081426');
  ctx.fillStyle = sea; ctx.fillRect(0, SC.HORIZON, SC.W, SC.H - SC.HORIZON);
  ctx.strokeStyle = course.night > 0.8 ? 'rgba(200,230,255,0.9)' : 'rgba(255,214,150,0.9)';
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const zz = ((i * 173 - state.pz * 1.0) % 2600 + 2600) % 2600;
    const p = SC.project(state, 1108 - 640, 0, state.pz + 120 + zz);
    if (!p) continue;
    const wdt = 30 + p.s * 150 * (0.5 + 0.5 * Math.sin(i * 7.3));
    ctx.globalAlpha = 0.12 + 0.30 * (1 - zz / 2600);
    ctx.beginPath(); ctx.moveTo(p.x - wdt / 2, Math.max(SC.HORIZON + 4, p.y));
    ctx.lineTo(p.x + wdt / 2, Math.max(SC.HORIZON + 4, p.y)); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(210,245,255,0.9)';
  for (let i = 0; i < 46; i++) {
    const zz = ((i * 211 - state.pz) % 2400 + 2400) % 2400;
    const p = SC.project(state, ((i * 397) % 1200) - 600, 0, state.pz + 130 + zz);
    if (!p || p.y < SC.HORIZON + 8) continue;
    const w = Math.min(190, 18 + p.s * 58);
    // Denser, brighter crests in the lower third so the foreground
    // corners read as fast water, not an empty dark slab.
    ctx.globalAlpha = 0.08 + 0.30 * (1 - zz / 2400) + (p.y > 555 ? 0.14 : 0);
    ctx.lineWidth = Math.max(1, Math.min(3, p.s * 1.7));
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y);
    ctx.quadraticCurveTo(p.x, p.y - w * 0.09, p.x + w / 2, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Two parallax mountain ridges on the horizon.
  SC.drawMountainRidge(ctx, state, 0.012, 64, 'rgba(43,16,85,0.55)');
  SC.drawMountainRidge(ctx, state, 0.03, 42, 'rgba(24,8,52,0.8)');
};

SC.drawMountainRidge = function drawMountainRidge(ctx, state, parallax, amp, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, SC.HORIZON);
  for (let x = 0; x <= SC.W; x += 32) {
    const n = Math.sin(x * 0.011 + state.pz * parallax) * 0.6 +
              Math.sin(x * 0.0043 - state.pz * parallax * 0.6) * 0.4;
    ctx.lineTo(x, SC.HORIZON - 12 - Math.abs(n) * amp);
  }
  ctx.lineTo(SC.W, SC.HORIZON); ctx.closePath(); ctx.fill();
};

// Palm islands and reef patches sliding past below, recycled along z.
// Near islands pass big in the foreground (screen size capped so they
// never swallow the ring), each with a foam collar, sand crescent and
// palm canopies; reefs add dark shallows with foam rims between them.
SC.drawIslands = function drawIslands(ctx, state) {
  // Reef shallows first (under the islands).
  const reefSpan = 14880;
  for (let i = 0; i < 16; i++) {
    const zBase = i * 930 + ((i * 373) % 500);
    const z = zBase + Math.floor((state.pz - zBase) / reefSpan + 1) * reefSpan;
    const dz = z - state.pz;
    if (dz < 160 || dz > 4200) continue;
    const p = SC.project(state, ((i * 521) % 1100) - 550, 0, z);
    if (!p || p.x < -360 || p.x > 1640 || p.y < SC.HORIZON + 6) continue;
    const w = Math.min(320, 95 * p.s), h = Math.max(4, w * 0.13);
    ctx.fillStyle = 'rgba(10,70,80,0.55)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w / 2, h, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(220,245,255,0.5)';
    ctx.lineWidth = Math.max(1.2, Math.min(3.5, 2.2 * p.s));
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.56, h * 1.35, 0, 0, 6.29); ctx.stroke();
  }
  const span = 16120;
  const sorted = state.scenery.islands
    .map((isl) => ({ isl, z: isl.z + Math.floor((state.pz - isl.z) / span + 1) * span }))
    .filter((e) => e.z - state.pz > 200 && e.z - state.pz < 5200)
    .sort((a, b) => b.z - a.z);
  for (const { isl, z } of sorted) {
    const p = SC.project(state, isl.x, 0, z);
    if (!p || p.x < -520 || p.x > 1800) continue;
    const s = Math.min(p.s, 1.55);              // cap foreground size
    const w = Math.min(660, isl.w * s), h = 30 * s + 4;
    // Foam collar + sand crescent, then the green dome.
    ctx.strokeStyle = 'rgba(230,250,255,0.55)';
    ctx.lineWidth = Math.max(1.5, 2.6 * s);
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, w * 0.57, h * 0.55, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#e8c98a';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, w / 2, h * 0.42, 0, 0, 6.29); ctx.fill();
    const dome = ctx.createLinearGradient(0, p.y - h, 0, p.y);
    dome.addColorStop(0, '#14604c'); dome.addColorStop(1, '#0a332c');
    ctx.fillStyle = dome;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.44, h, 0, Math.PI, 0); ctx.fill();
    const rng = SC.mulberry32(isl.seed | 0);
    for (let i = 0; i < isl.palms; i++) {
      const bx = p.x + (rng() - 0.5) * w * 0.6, by = p.y - h * 0.6;
      const lean = (rng() - 0.5) * 26 * s, ph = (36 + rng() * 24) * s;
      ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = Math.max(1.6, 3.4 * s);
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + lean * 0.4, by - ph * 0.6, bx + lean, by - ph); ctx.stroke();
      // Canopy blob behind the fronds so palms read at a distance.
      ctx.fillStyle = 'rgba(10,60,44,0.9)';
      ctx.beginPath();
      ctx.ellipse(bx + lean, by - ph, 17 * s, 9 * s, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#0a2e28'; ctx.lineWidth = Math.max(1.4, 3 * s);
      for (let f = 0; f < 5; f++) {
        const a = -0.4 - f * 0.55;
        ctx.beginPath(); ctx.moveTo(bx + lean, by - ph);
        ctx.quadraticCurveTo(bx + lean + Math.cos(a) * 24 * s, by - ph + Math.sin(a) * 13 * s - 7 * s,
                             bx + lean + Math.cos(a) * 38 * s, by - ph + Math.sin(a) * 17 * s + 9 * s);
        ctx.stroke();
      }
    }
  }
  // Foreground reef islets sweeping past the bottom corners: they grow,
  // slide outward and drop off-frame as pz advances, so the lower sea
  // always has near-ground motion. Drawn under the plane and HUD, and
  // kept to the corners so they never cover the ring or the gauges'
  // readouts (the gauges paint over them).
  for (let i = 0; i < 8; i++) {
    const phase = ((state.pz * 0.55 + i * 389) % 1100 + 1100) % 1100 / 1100;
    const side = i % 2 ? 1 : -1;
    const x = 640 + side * (425 + phase * 340 + ((i * 67) % 70));
    const y = 592 + phase * 158;
    const w = 150 + phase * 340, h = w * 0.15;
    ctx.globalAlpha = 0.30 + 0.70 * phase;
    ctx.fillStyle = 'rgba(8,64,74,0.85)';       // reef shallows
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.58, h, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(225,250,255,0.75)'; // foam rim
    ctx.lineWidth = 2 + phase * 3;
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.62, h * 1.18, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#e8c98a';                  // sand crescent
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.18, w * 0.40, h * 0.62, 0, 0, 6.29); ctx.fill();
    const dome = ctx.createLinearGradient(0, y - h * 1.5, 0, y);
    dome.addColorStop(0, '#17684f'); dome.addColorStop(1, '#0a332c');
    ctx.fillStyle = dome;                       // green dome
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.22, w * 0.33, h * 1.05, 0, Math.PI, 0); ctx.fill();
    if (phase > 0.45) {                         // palm silhouette, edge only
      const px2 = x - side * w * 0.16, py2 = y - h * 0.85;
      const lean = side * (14 + phase * 26), ph = 44 + phase * 62;
      ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 3 + phase * 3.5;
      ctx.beginPath(); ctx.moveTo(px2, py2);
      ctx.quadraticCurveTo(px2 + lean * 0.4, py2 - ph * 0.6, px2 + lean, py2 - ph); ctx.stroke();
      ctx.fillStyle = 'rgba(8,52,38,0.95)';
      ctx.beginPath();
      ctx.ellipse(px2 + lean, py2 - ph, 20 + phase * 22, 9 + phase * 9, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#082e26'; ctx.lineWidth = 2.5 + phase * 2;
      for (let f = 0; f < 5; f++) {
        const a = -0.35 - f * 0.55;
        ctx.beginPath(); ctx.moveTo(px2 + lean, py2 - ph);
        ctx.quadraticCurveTo(
          px2 + lean + Math.cos(a) * (26 + phase * 30), py2 - ph + Math.sin(a) * 14 - 8,
          px2 + lean + Math.cos(a) * (42 + phase * 44), py2 - ph + Math.sin(a) * 18 + 10);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
};

SC.drawClouds = function drawClouds(ctx, state) {
  const span = 16320;
  const sorted = state.scenery.clouds
    .map((c) => ({ c, z: c.z + Math.floor((state.pz - c.z) / span + 1) * span }))
    .filter((e) => e.z - state.pz > 420 && e.z - state.pz < 4600)
    .sort((a, b) => b.z - a.z);
  for (const { c, z } of sorted) {
    const p = SC.project(state, c.x, c.y, z);
    if (!p || p.x < -360 || p.x > 1640) continue;
    const w = Math.min(300, c.w * p.s);
    ctx.fillStyle = 'rgba(60,25,80,0.16)';   // shaded underside
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.10, w * 0.5, w * 0.15, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = state.course.night > 0.8 ? 'rgba(160,190,230,0.16)' : 'rgba(255,205,190,0.18)';
    [[0, 0, 0.52], [-0.34, 0.10, 0.36], [0.34, 0.08, 0.40], [0.05, -0.16, 0.38]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.ellipse(p.x + dx * w, p.y + dy * w * 0.4, w * r, w * r * 0.34, 0, 0, 6.29); ctx.fill();
    });
  }
};

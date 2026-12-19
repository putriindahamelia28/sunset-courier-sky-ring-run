// render-world.js — the things the pilot interacts with: the gold ring
// chain, bonus stars, hazards, particles, score popups, motion streaks
// and the courier biplane itself.
//
// Readability rules drive every choice here. The active ring is a huge
// numbered gold hoop with a light pillar and a dotted guide path, so
// the next objective is unmissable in a single still frame; only one
// faint preview hoop behind it is drawn, because a stack of far hoops
// inside the active one reads as a blob. The plane is a swept,
// dihedral biplane seen from behind-above, so banking and barrel rolls
// register instantly and it never looks like a flat top-down icon.
'use strict';

const TAU_WORLD = Math.PI * 2;
const INK = 'rgba(40,16,60,0.85)'; // dark outline that separates art from sky and sea

function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU_WORLD);
  ctx.fill();
}

function ringStroke(ctx, x, y, r, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU_WORLD);
  ctx.stroke();
}

// --- guide path and off-frame chevron -----------------------------------

// A dotted gold path from the plane to the active hoop, plus — when a
// hard bank pushes the hoop's centre off-frame — a pulsing double
// chevron clamped to the edge pointing back at it, so a lost pilot
// recovers in one glance instead of hunting. On-frame hoops (the
// normal case) draw nothing extra.
SC.drawGuideDots = function drawGuideDots(ctx, state, t) {
  const ring = SC.activeRing(state);
  if (!ring || state.mode === 'won' || state.mode === 'lost') return;

  for (let i = 1; i <= 7; i++) {
    const fraction = i / 8;
    const point = SC.project(
      state,
      SC.lerp(state.px, ring.x, fraction),
      SC.lerp(state.py, ring.y, fraction),
      SC.lerp(state.pz + 60, ring.z, fraction));
    if (!point) continue;
    ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 5 - i);
    ctx.fillStyle = '#ffe066';
    disc(ctx, point.x, point.y, 4.5 + fraction * 5);
  }
  ctx.globalAlpha = 1;

  if (state.mode !== 'play') return;
  const hoop = SC.project(state, ring.x, ring.y, ring.z);
  const onFrame = hoop && hoop.x >= 64 && hoop.x <= 1216 &&
    hoop.y >= 150 && hoop.y <= 656;
  if (!hoop || onFrame) return;

  const cx = SC.clamp(hoop.x, 64, 1216);
  const cy = SC.clamp(hoop.y, 196, 600);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(hoop.y - 360, hoop.x - 640));
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 6);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const offset of [-14, 6]) {
    ctx.beginPath();
    ctx.moveTo(offset - 10, -20);
    ctx.lineTo(offset + 12, 0);
    ctx.lineTo(offset - 10, 20);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = '#ffd93d';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
};

// --- rings ---------------------------------------------------------------

SC.drawRingHoop = function drawRingHoop(ctx, state, ring, isActive, t, isNext) {
  const p = SC.project(state, ring.x, ring.y, ring.z);
  if (!p || p.dz > 5200) return;
  // Only the active hoop and one faint preview are painted; threaded
  // hoops keep their earned colour as they fall behind.
  if (!isActive && !isNext && ring.state === 'pending') return;
  const radius = ring.r * p.s;
  if (radius < 4) return;

  if (isActive) {
    // Vertical light pillar: the objective stays findable from anywhere.
    const pillar = ctx.createLinearGradient(0, p.y - radius * 2.6, 0, p.y + radius * 2.6);
    pillar.addColorStop(0, 'rgba(255,224,102,0)');
    pillar.addColorStop(0.5, 'rgba(255,224,102,0.20)');
    pillar.addColorStop(1, 'rgba(255,224,102,0)');
    ctx.fillStyle = pillar;
    ctx.fillRect(p.x - radius * 0.16, p.y - radius * 2.6, radius * 0.32, radius * 5.2);
  }

  const pulse = isActive ? 1 + 0.035 * Math.sin(t * 4.5) : 1;
  const hoopRadius = radius * pulse;
  ringStroke(ctx, p.x, p.y, hoopRadius,
    isActive ? INK : 'rgba(40,16,60,0.30)',
    isActive ? Math.max(3, radius * 0.13) : Math.max(1.5, radius * 0.07));
  const hoopColour = ring.state === 'perfect' ? '#fff3b0'
    : ring.state === 'hit' ? '#7bf1d3'
    : isActive ? '#ffd93d' : 'rgba(123,241,211,0.32)';
  ringStroke(ctx, p.x, p.y, hoopRadius, hoopColour, Math.max(2, radius * 0.085));

  // Rivet lights chase around the active hoop; the preview's stay dim.
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * TAU_WORLD + (isActive ? t * 0.7 : 0);
    ctx.fillStyle = isActive ? '#fff7d6' : 'rgba(190,255,240,0.36)';
    disc(ctx,
      p.x + Math.cos(angle) * hoopRadius,
      p.y + Math.sin(angle) * hoopRadius,
      Math.max(1.6, radius * 0.045));
  }

  // Only the active hoop carries its number, tucked inside the top of
  // the hoop where it never collides with the plane or the popups.
  if (isActive && radius > 26) {
    const size = Math.min(52, radius * 0.42);
    const numberY = p.y - hoopRadius + size * 0.72;
    ctx.font = '900 ' + size + 'px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeStyle = INK;
    ctx.strokeText(String(ring.n), p.x, numberY);
    ctx.fillStyle = '#ffe066';
    ctx.fillText(String(ring.n), p.x, numberY);
  }
};

// --- stars and hazards ---------------------------------------------------

SC.drawStarPickup = function drawStarPickup(ctx, state, star, t) {
  if (star.taken) return;
  const bobY = star.y + Math.sin(t * 3 + star.z) * 5;
  const p = SC.project(state, star.x, bobY, star.z);
  if (!p || p.dz > 4200) return;
  const radius = Math.min(28, Math.max(5, 22 * p.s));

  ctx.save();
  // Far pickups fade into the haze instead of speckling the ring interior.
  ctx.globalAlpha = p.dz > 1100 ? Math.max(0.30, 1 - (p.dz - 1100) / 1600) : 1;
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(t * 2.4) * 0.35);
  ctx.fillStyle = '#ffd93d';
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const spoke = i % 2 ? radius * 0.45 : radius;
    const angle = (i / 10) * TAU_WORLD - Math.PI / 2;
    const vx = Math.cos(angle) * spoke;
    const vy = Math.sin(angle) * spoke;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
};

function paintStormBalloon(ctx, p, s, t, hazard) {
  const radius = Math.min(44, Math.max(8, 36 * s));
  const bob = Math.sin(t * 1.6 + hazard.z) * 4 * s;
  // Striped envelope: alternating purple and pink gores.
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 ? '#5b2a86' : '#e75480';
    ctx.beginPath();
    ctx.ellipse(p.x + i * radius * 0.36, p.y + bob, radius * 0.30, radius, 0, 0, TAU_WORLD);
    ctx.fill();
  }
  // Rigging lines down to the gondola basket.
  ctx.strokeStyle = 'rgba(20,10,40,0.8)';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - radius * 0.4, p.y + bob + radius * 0.85);
  ctx.lineTo(p.x - radius * 0.22, p.y + bob + radius * 1.45);
  ctx.moveTo(p.x + radius * 0.4, p.y + bob + radius * 0.85);
  ctx.lineTo(p.x + radius * 0.22, p.y + bob + radius * 1.45);
  ctx.stroke();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(p.x - radius * 0.26, p.y + bob + radius * 1.45, radius * 0.52, radius * 0.4);
  if (radius > 18) {
    ctx.fillStyle = '#ffe066';
    ctx.font = '900 ' + Math.max(10, radius * 0.5) + 'px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡', p.x, p.y + bob + radius * 0.18);
  }
}

function paintRockSpire(ctx, state, p, s, hazard) {
  const width = Math.min(240, Math.max(10, 58 * s)); // visual size capped up close
  const top = p.y - Math.min(190, 60 * s);
  const seaPoint = SC.project(state, hazard.x, 0, hazard.z);
  const base = seaPoint ? seaPoint.y : p.y + 200 * s;

  ctx.fillStyle = '#3a2b4f';
  ctx.beginPath();
  ctx.moveTo(p.x - width / 2, base);
  ctx.lineTo(p.x - width * 0.16, top + Math.min(90, 30 * s));
  ctx.lineTo(p.x, top);
  ctx.lineTo(p.x + width * 0.2, top + Math.min(120, 42 * s));
  ctx.lineTo(p.x + width / 2, base);
  ctx.closePath();
  ctx.fill();
  // Sunlit facet on the right face.
  ctx.fillStyle = 'rgba(255,180,140,0.5)';
  ctx.beginPath();
  ctx.moveTo(p.x, top);
  ctx.lineTo(p.x + width * 0.2, top + Math.min(120, 42 * s));
  ctx.lineTo(p.x + width * 0.08, top + Math.min(160, 60 * s));
  ctx.closePath();
  ctx.fill();
  // Foam collar where rock meets water.
  ctx.strokeStyle = 'rgba(220,245,255,0.55)';
  ctx.lineWidth = Math.max(1.5, Math.min(4, 2.4 * s));
  ctx.beginPath();
  ctx.ellipse(p.x, base, width * 0.58, Math.max(3, width * 0.07), 0, 0, TAU_WORLD);
  ctx.stroke();
}

SC.drawHazard = function drawHazard(ctx, state, hazard, t) {
  const p = SC.project(state, hazard.x, hazard.y, hazard.z);
  if (!p || p.dz > 4200) return;
  ctx.save();
  ctx.globalAlpha = p.dz > 1100 ? Math.max(0.32, 1 - (p.dz - 1100) / 1500) : 1;
  if (hazard.kind === 'balloon') paintStormBalloon(ctx, p, p.s, t, hazard);
  else paintRockSpire(ctx, state, p, p.s, hazard);
  ctx.restore();
};

// --- the courier plane ---------------------------------------------------

// Wing-shaped shadow on the sea: it shrinks and fades as altitude
// grows, which sells height and speed better than any gauge.
function paintPlaneShadow(ctx, state) {
  const scale = SC.clamp(1.45 - state.py / 240, 0.5, 1.25);
  ctx.save();
  ctx.translate(640 + state.px * 0.45, 674);
  ctx.rotate(state.bank * 0.25);
  ctx.scale(scale, scale * 0.32);
  ctx.fillStyle = 'rgba(2,10,24,0.32)';
  ctx.beginPath();
  ctx.moveTo(-172, -14);
  ctx.lineTo(0, 6);
  ctx.lineTo(172, -14);
  ctx.lineTo(172, 8);
  ctx.lineTo(0, 26);
  ctx.lineTo(-172, 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 16, 30, 46, 0, 0, TAU_WORLD);
  ctx.fill();
  ctx.restore();
}

function paintContrail(ctx, state) {
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineCap = 'round';
  for (let i = 1; i < state.contrail.length; i += 2) {
    const from = state.contrail[i - 1];
    const to = state.contrail[i];
    const a = SC.project(state, from.x, from.y, from.z);
    const b = SC.project(state, to.x, to.y, to.z);
    if (!a || !b) continue;
    ctx.globalAlpha = 0.35 * (1 - to.t / 1.15);
    ctx.lineWidth = 3 + to.t * 9;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// One swept, dihedral wing: tips rise (dihedral) and trail back (sweep)
// while the chord tapers from root to tip. Cream upper surface with a
// shaded trailing band, bright leading edge, teal tips with a gold
// pinstripe, rib lines and an aileron hinge — an airfoil catching the
// sunset, not a flat board.
function paintWing(ctx, rootY, halfSpan, rootChord, tipChord, sweep, dihedral) {
  const tipLeadY = rootY - dihedral + sweep;
  const tipTrailY = tipLeadY + tipChord;
  const rootTrailY = rootY + rootChord;
  const leadYAt = (x) => rootY + (tipLeadY - rootY) * (Math.abs(x) / halfSpan);
  const trailYAt = (x) => rootTrailY + (tipTrailY - rootTrailY) * (Math.abs(x) / halfSpan);

  const skin = ctx.createLinearGradient(0, tipLeadY, 0, rootTrailY);
  skin.addColorStop(0, '#fff8e0');
  skin.addColorStop(0.5, '#f0d29a');
  skin.addColorStop(1, '#c98f52');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-halfSpan, tipLeadY + tipChord * 0.4);
  ctx.quadraticCurveTo(-halfSpan, tipLeadY, -halfSpan + 14, leadYAt(-halfSpan + 14));
  ctx.lineTo(0, rootY);
  ctx.lineTo(halfSpan - 14, leadYAt(halfSpan - 14));
  ctx.quadraticCurveTo(halfSpan, tipLeadY, halfSpan, tipLeadY + tipChord * 0.4);
  ctx.quadraticCurveTo(halfSpan, tipTrailY, halfSpan - 14, trailYAt(halfSpan - 14));
  ctx.lineTo(0, rootTrailY);
  ctx.lineTo(-halfSpan + 14, trailYAt(-halfSpan + 14));
  ctx.quadraticCurveTo(-halfSpan, tipTrailY, -halfSpan, tipLeadY + tipChord * 0.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(122,66,28,0.30)'; // shaded trailing band
  ctx.beginPath();
  ctx.moveTo(-halfSpan + 8, trailYAt(-halfSpan + 8) - tipChord * 0.42);
  ctx.lineTo(0, rootTrailY - rootChord * 0.42);
  ctx.lineTo(halfSpan - 8, trailYAt(halfSpan - 8) - tipChord * 0.42);
  ctx.lineTo(halfSpan - 8, trailYAt(halfSpan - 8));
  ctx.lineTo(0, rootTrailY);
  ctx.lineTo(-halfSpan + 8, trailYAt(-halfSpan + 8));
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; // sunlit leading edge
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-halfSpan + 12, leadYAt(-halfSpan + 12) + 1);
  ctx.lineTo(0, rootY + 1);
  ctx.lineTo(halfSpan - 12, leadYAt(halfSpan - 12) + 1);
  ctx.stroke();

  for (const dir of [-1, 1]) { // teal outer fifth of each half-wing
    const innerX = dir * halfSpan * 0.8;
    const tipX = dir * halfSpan;
    ctx.fillStyle = '#0e7c86';
    ctx.beginPath();
    ctx.moveTo(innerX, leadYAt(innerX));
    ctx.lineTo(tipX - dir * 6, leadYAt(tipX - dir * 6));
    ctx.quadraticCurveTo(tipX, tipLeadY + tipChord * 0.4, tipX - dir * 6, trailYAt(tipX - dir * 6));
    ctx.lineTo(innerX, trailYAt(innerX));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd93d'; // gold pinstripe at the colour break
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(innerX, leadYAt(innerX));
    ctx.lineTo(innerX, trailYAt(innerX));
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(110,64,28,0.38)'; // ribs
  ctx.lineWidth = 1.6;
  for (let f = 0.18; f < 0.8; f += 0.155) {
    for (const dir of [-1, 1]) {
      const x = dir * halfSpan * f;
      ctx.beginPath();
      ctx.moveTo(x, leadYAt(x) + 2);
      ctx.lineTo(x, trailYAt(x) - 2);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(90,50,20,0.6)'; // aileron hinge
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-halfSpan + 16, trailYAt(-halfSpan + 16) - 3);
  ctx.lineTo(0, rootTrailY - 3);
  ctx.lineTo(halfSpan - 16, trailYAt(halfSpan - 16) - 3);
  ctx.stroke();
}

// Swept tailplane and fin, teal with a gold flash — big enough to read
// as a tail even mid barrel-roll, when the wings are edge-on.
function paintTail(ctx) {
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(-86, 48);
  ctx.lineTo(0, 58);
  ctx.lineTo(86, 48);
  ctx.lineTo(80, 66);
  ctx.lineTo(0, 76);
  ctx.lineTo(-80, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(4,40,48,0.35)';
  ctx.beginPath();
  ctx.moveTo(-80, 60);
  ctx.lineTo(0, 70);
  ctx.lineTo(80, 60);
  ctx.lineTo(80, 66);
  ctx.lineTo(0, 76);
  ctx.lineTo(-80, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0a5a63';
  ctx.beginPath();
  ctx.moveTo(-9, 76);
  ctx.quadraticCurveTo(-12, 38, 0, 26);
  ctx.quadraticCurveTo(12, 38, 9, 76);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd93d';
  disc(ctx, 0, 54, 5.5);
}

// Teardrop fuselage, wide at the cockpit and narrowing to the tail,
// with shaded flanks, a cream spine stripe and a sunlit shoulder; the
// engine cowl and its gold ring cap the nose.
function paintFuselage(ctx) {
  const body = ctx.createLinearGradient(-44, 0, 44, 0);
  body.addColorStop(0, '#a82c52');
  body.addColorStop(0.38, '#f06a92');
  body.addColorStop(0.62, '#f78dab');
  body.addColorStop(1, '#c23a64');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(40, -56, 45, -18, 36, 14);
  ctx.bezierCurveTo(28, 44, 14, 64, 0, 78);
  ctx.bezierCurveTo(-14, 64, -28, 44, -36, 14);
  ctx.bezierCurveTo(-45, -18, -40, -56, 0, -64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,18,44,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,243,214,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 13, 44, 0, 0, TAU_WORLD);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-20, -24, 9, 26, 0.25, 0, TAU_WORLD);
  ctx.fill();

  ctx.fillStyle = '#0b5560';
  ctx.beginPath();
  ctx.ellipse(0, -54, 35, 18, 0, 0, TAU_WORLD);
  ctx.fill();
  ctx.strokeStyle = '#ffd93d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -54, 35, 18, 0, 0, TAU_WORLD);
  ctx.stroke();
}

// Glossy canopy aft of the upper wing, the pilot's face and goggles,
// and a gold scarf streaming in the slipstream.
function paintCockpit(ctx, t) {
  const glass = ctx.createLinearGradient(-24, -27, 24, 27);
  glass.addColorStop(0, '#3d6e9e');
  glass.addColorStop(1, '#1c2f5e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 27, 0, 0, TAU_WORLD);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,61,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#f2c49b'; // pilot face
  disc(ctx, 0, -2, 14);
  ctx.fillStyle = '#6b4423'; // leather helmet cap
  ctx.beginPath();
  ctx.arc(0, -6, 14.5, Math.PI * 1.08, Math.PI * 1.92);
  ctx.fill();
  ctx.fillStyle = '#2b1055'; // goggles
  disc(ctx, -6, -4, 4.2);
  disc(ctx, 6, -4, 4.2);
  ctx.fillStyle = 'rgba(190,230,255,0.75)'; // goggle glints
  disc(ctx, -7, -5.5, 1.6);
  disc(ctx, 5, -5.5, 1.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; // glass shine
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 23, 0, Math.PI * 1.15, Math.PI * 1.55);
  ctx.stroke();

  ctx.strokeStyle = '#ffd93d'; // scarf, two fluttering tails
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(12, 8);
  ctx.quadraticCurveTo(40 + Math.sin(t * 9) * 7, 8, 64 + Math.sin(t * 9 + 1) * 9, 20);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(11, 12);
  ctx.quadraticCurveTo(36 + Math.sin(t * 9 + 2) * 6, 14, 56 + Math.sin(t * 9 + 3) * 8, 28);
  ctx.stroke();
}

// The mail parcel strapped on the spine behind the cockpit: cream
// airmail wrapper, red/blue border stripes, tape cross, address label
// and stamp — the detail that makes the plane read as a courier at
// thumbnail size and mid-roll.
function paintMailParcel(ctx) {
  ctx.fillStyle = 'rgba(40,16,40,0.35)'; // drop shadow
  ctx.beginPath();
  ctx.roundRect(-25, 30, 56, 42, 7);
  ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.roundRect(-28, 26, 56, 42, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(107,68,35,0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  for (let i = 0; i < 7; i++) { // airmail border stripes
    ctx.fillStyle = i % 2 ? '#2b5ea8' : '#d64560';
    ctx.fillRect(-26 + i * 8, 28, 5, 5);
    ctx.fillRect(-26 + i * 8, 61, 5, 5);
  }
  ctx.strokeStyle = 'rgba(160,110,60,0.75)'; // tape cross
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-28, 47);
  ctx.lineTo(28, 47);
  ctx.moveTo(0, 26);
  ctx.lineTo(0, 68);
  ctx.stroke();

  ctx.fillStyle = '#fffdf4'; // address label
  ctx.fillRect(-17, 38, 34, 18);
  ctx.strokeStyle = 'rgba(107,68,35,0.6)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-17, 38, 34, 18);
  ctx.fillStyle = '#8a3b12';
  ctx.font = '900 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAIL', 0, 48);
  ctx.fillStyle = '#ffd93d'; // stamp
  ctx.fillRect(18, 35, 8, 8);
}

// Propeller blur disc ahead of the nose, plus wingtip navigation
// lights that brighten as the route darkens.
function paintPropellerAndLights(ctx, state, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, -64, 54, 14, 0, 0, TAU_WORLD);
  ctx.fill();
  const bladeAngle = t * 40;
  ctx.strokeStyle = 'rgba(60,30,10,0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * 52, -64 + Math.sin(bladeAngle) * 12);
  ctx.lineTo(-Math.cos(bladeAngle) * 52, -64 - Math.sin(bladeAngle) * 12);
  ctx.stroke();

  ctx.globalAlpha *= 0.35 + state.course.night * 0.65;
  ctx.fillStyle = '#ff4d4d'; // port
  disc(ctx, -170, -52, 6);
  ctx.fillStyle = '#4dff88'; // starboard
  disc(ctx, 170, -52, 6);
}

// The plane drifts within the frame as it steers (clamped), so a hard
// bank low over the water composes differently from a centred cruise.
// Bank and barrel roll rotate the whole airframe; brief invulnerability
// after a hazard hit blinks it.
SC.drawCourierPlane = function drawCourierPlane(ctx, state, t) {
  paintPlaneShadow(ctx, state);
  paintContrail(ctx, state);

  const centreX = SC.clamp(640 + state.px * 0.62, 470, 810);
  const centreY = SC.clamp(512 - (state.py - 150) * 0.5 - state.pitchVis * 22, 438, 568) +
    Math.sin(t * 2.2) * 3;
  const rollAngle = state.rollT > 0
    ? (1 - state.rollT) * TAU_WORLD * state.rollDir : 0;

  ctx.save();
  ctx.translate(centreX, centreY);
  ctx.rotate(state.bank * 0.62 + rollAngle);
  if (state.invulnT > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;

  paintWing(ctx, 24, 138, 28, 16, 12, 22); // lower wing
  paintTail(ctx);
  paintFuselage(ctx);
  paintWing(ctx, -46, 172, 34, 20, 16, 30); // upper wing, over the cockpit
  ctx.strokeStyle = '#5a3a1a'; // interplane struts
  ctx.lineWidth = 4;
  for (const x of [-112, -54, 54, 112]) {
    ctx.beginPath();
    ctx.moveTo(x, -22 + Math.abs(x) * 0.06);
    ctx.lineTo(x * 0.82, 30 - Math.abs(x) * 0.04);
    ctx.stroke();
  }
  paintCockpit(ctx, t);
  paintMailParcel(ctx);
  paintPropellerAndLights(ctx, state, t);
  ctx.restore();
};

// --- particles, popups, streaks -----------------------------------------

SC.drawParticlesAndPopups = function drawParticlesAndPopups(ctx, state) {
  for (const particle of state.particles) {
    const point = SC.project(state, particle.x, particle.y, particle.z);
    if (!point) continue;
    ctx.globalAlpha = 1 - particle.t / particle.life;
    ctx.fillStyle = particle.color;
    disc(ctx, point.x, point.y, particle.r * Math.min(2.2, point.s + 0.6));
  }
  ctx.globalAlpha = 1;

  // Score popups dodge the hoop: they anchor on the side opposite the
  // active ring and stack upward in fixed slots, so a popup never
  // covers the ring or its number and two popups never overprint.
  const ring = SC.activeRing(state);
  let anchorX = 640;
  if (ring) {
    const hoop = SC.project(state, ring.x, ring.y, ring.z);
    if (hoop) anchorX = hoop.x >= 640 ? 408 : 872;
  }
  const visible = [...state.popups].sort((a, b) => a.t - b.t).slice(0, 2);
  visible.forEach((popup, slot) => {
    const rise = Math.min(popup.t, 0.5) * 12;
    const fade = popup.t < 1.45 ? 1 : 1 - (popup.t - 1.45) / 0.35;
    ctx.globalAlpha = Math.max(0, fade);
    ctx.font = '900 ' + (popup.big ? 34 : 27) + 'px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(30,8,50,0.85)';
    const y = 244 - rise - slot * 40;
    ctx.strokeText(popup.text, anchorX, y);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, anchorX, y);
  });
  ctx.globalAlpha = 1;
};

// Boost speed-lines stay at the frame edges so they read as peripheral
// velocity, never as scratches across the sky or the ring; crosswind
// streaks stream sideways at the gust's own speed and direction.
SC.drawMotionStreaks = function drawMotionStreaks(ctx, state, t) {
  if (state.boost && state.mode === 'play') {
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * TAU_WORLD + Math.sin(i * 13.7) * 0.16;
      const radius = 500 + ((t * 760 + i * 131) % 210);
      const x = 640 + Math.cos(angle) * radius * 1.18;
      const y = 392 + Math.sin(angle) * radius * 0.60;
      if (x > 175 && x < 1105 && y > 155 && y < 605) continue; // edges only
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * 58, y + Math.sin(angle) * 34);
      ctx.stroke();
    }
  }

  if (Math.abs(state.windX) > 14) {
    const dir = Math.sign(state.windX);
    ctx.strokeStyle = 'rgba(190,240,255,0.30)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const y = 120 + ((i * 61) % 420);
      const drift = t * (260 + Math.abs(state.windX) * 3) * dir + i * 173;
      const x = ((drift % 1500) + 1500) % 1500 - 110;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * 40, y);
      ctx.stroke();
    }
  }
};

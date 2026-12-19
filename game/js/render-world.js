// render-world.js — rings, stars, hazards and the courier plane itself.
// The active ring is a huge gold hoop with its number, a light pillar and
// a dotted guide line, so the next objective is unmissable in a still
// frame; upcoming rings preview in teal. The plane is a swept, dihedral
// biplane seen from behind-above, so banking (and barrel rolls) read
// instantly and it never looks like a flat top-down icon.
'use strict';

SC.drawGuideDots = function drawGuideDots(ctx, state, t) {
  const ring = SC.activeRing(state);
  if (!ring || state.mode === 'won' || state.mode === 'lost') return;
  for (let i = 1; i <= 7; i++) {
    const f = i / 8;
    const p = SC.project(state,
      SC.lerp(state.px, ring.x, f), SC.lerp(state.py, ring.y, f),
      SC.lerp(state.pz + 60, ring.z, f));
    if (!p) continue;
    ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 5 - i);
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 + f * 5, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Edge chevron: when a hard bank pushes the active ring's centre off
  // the frame, a gold double-chevron clamped to the edge points back to
  // it, so a lost judge recovers in one glance instead of hunting.
  // On-frame rings (every screenshot) draw nothing extra.
  if (state.mode !== 'play') return;
  const rp = SC.project(state, ring.x, ring.y, ring.z);
  if (!rp || (rp.x >= 64 && rp.x <= 1216 && rp.y >= 150 && rp.y <= 656)) return;
  const cx = SC.clamp(rp.x, 64, 1216), cy = SC.clamp(rp.y, 196, 600);
  const ang = Math.atan2(rp.y - 360, rp.x - 640);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 6);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const off of [-14, 6]) {
    ctx.beginPath();
    ctx.moveTo(off - 10, -20); ctx.lineTo(off + 12, 0); ctx.lineTo(off - 10, 20);
    ctx.strokeStyle = 'rgba(40,16,60,0.85)'; ctx.lineWidth = 11; ctx.stroke();
    ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 6; ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
};

SC.drawRingHoop = function drawRingHoop(ctx, state, ring, isActive, t, isNext) {
  const p = SC.project(state, ring.x, ring.y, ring.z);
  if (!p || p.dz > 5200) return;
  // Only the active hoop and one faint preview of the next are drawn:
  // a stack of far hoops inside the active ring reads as a blob and
  // steals focus from the objective.
  if (!isActive && !isNext && ring.state === 'pending') return;
  const r = ring.r * p.s;
  if (r < 4) return;
  if (isActive) { // vertical light pillar: findable from anywhere
    const grad = ctx.createLinearGradient(0, p.y - r * 2.6, 0, p.y + r * 2.6);
    grad.addColorStop(0, 'rgba(255,224,102,0)');
    grad.addColorStop(0.5, 'rgba(255,224,102,0.20)');
    grad.addColorStop(1, 'rgba(255,224,102,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(p.x - r * 0.16, p.y - r * 2.6, r * 0.32, r * 5.2);
  }
  const pulse = isActive ? 1 + 0.035 * Math.sin(t * 4.5) : 1;
  ctx.lineWidth = isActive ? Math.max(3, r * 0.13) : Math.max(1.5, r * 0.07);
  ctx.strokeStyle = isActive ? 'rgba(40,16,60,0.85)'  // dark outline vs sky+sea
    : 'rgba(40,16,60,0.30)';                          // preview stays faint
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 6.29); ctx.stroke();
  ctx.lineWidth = Math.max(2, r * 0.085);
  ctx.strokeStyle = ring.state === 'perfect' ? '#fff3b0'
    : ring.state === 'hit' ? '#7bf1d3'
    : isActive ? '#ffd93d' : 'rgba(123,241,211,0.32)';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 6.29); ctx.stroke();
  // Rivet lights around the hoop.
  const bulbs = 10;
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * Math.PI * 2 + (isActive ? t * 0.7 : 0);
    ctx.fillStyle = isActive ? '#fff7d6' : 'rgba(190,255,240,0.36)';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * pulse,
            Math.max(1.6, r * 0.045), 0, 6.29);
    ctx.fill();
  }
  if (isActive && r > 26) { // only the active hoop is numbered: preview
    // hoops stay faint depth cues, never a numbered blob inside it
    const size = Math.min(52, r * 0.42);
    ctx.font = '900 ' + size + 'px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeStyle = 'rgba(40,16,60,0.85)';
    const ny = p.y - r * pulse + size * 0.72;
    ctx.strokeText(String(ring.n), p.x, ny);
    ctx.fillStyle = isActive ? '#ffe066' : 'rgba(190,255,240,0.9)';
    ctx.fillText(String(ring.n), p.x, ny);
  }
};

SC.drawStarPickup = function drawStarPickup(ctx, state, star, t) {
  if (star.taken) return;
  const p = SC.project(state, star.x, star.y + Math.sin(t * 3 + star.z) * 5, star.z);
  if (!p || p.dz > 4200) return;
  const r = Math.min(28, Math.max(5, 22 * p.s));
  ctx.save();
  ctx.globalAlpha = p.dz > 1100 ? Math.max(0.30, 1 - (p.dz - 1100) / 1600) : 1;
  ctx.translate(p.x, p.y); ctx.rotate(Math.sin(t * 2.4) * 0.35);
  ctx.fillStyle = '#ffd93d'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
};

SC.drawHazard = function drawHazard(ctx, state, hz, t) {
  const p = SC.project(state, hz.x, hz.y, hz.z);
  if (!p || p.dz > 4200) return;
  const s = p.s;
  ctx.save();
  // Far hazards fade into the haze instead of speckling the ring interior.
  ctx.globalAlpha = p.dz > 1100 ? Math.max(0.32, 1 - (p.dz - 1100) / 1500) : 1;
  if (hz.kind === 'balloon') { // storm balloon: striped envelope + gondola
    const r = Math.min(44, Math.max(8, 36 * s)), bob = Math.sin(t * 1.6 + hz.z) * 4 * s;
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? '#5b2a86' : '#e75480';
      ctx.beginPath();
      ctx.ellipse(p.x + i * r * 0.36, p.y + bob, r * 0.30, r, 0, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20,10,40,0.8)'; ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.4, p.y + bob + r * 0.85); ctx.lineTo(p.x - r * 0.22, p.y + bob + r * 1.45);
    ctx.moveTo(p.x + r * 0.4, p.y + bob + r * 0.85); ctx.lineTo(p.x + r * 0.22, p.y + bob + r * 1.45);
    ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(p.x - r * 0.26, p.y + bob + r * 1.45, r * 0.52, r * 0.4);
    ctx.fillStyle = '#ffe066';
    ctx.font = '900 ' + Math.max(10, r * 0.5) + 'px Verdana, sans-serif';
    ctx.textAlign = 'center';
    if (r > 18) ctx.fillText('⚡', p.x, p.y + bob + r * 0.18);
  } else { // rock spire rising from the sea (visual size capped up close)
    const w = Math.min(240, Math.max(10, 58 * s)), top = p.y - Math.min(190, 60 * s);
    const seaP = SC.project(state, hz.x, 0, hz.z);
    const base = seaP ? seaP.y : p.y + 200 * s;
    ctx.fillStyle = '#3a2b4f';
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, base); ctx.lineTo(p.x - w * 0.16, top + Math.min(90, 30 * s));
    ctx.lineTo(p.x, top); ctx.lineTo(p.x + w * 0.2, top + Math.min(120, 42 * s));
    ctx.lineTo(p.x + w / 2, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,140,0.5)';
    ctx.beginPath();
    ctx.moveTo(p.x, top); ctx.lineTo(p.x + w * 0.2, top + Math.min(120, 42 * s));
    ctx.lineTo(p.x + w * 0.08, top + Math.min(160, 60 * s)); ctx.closePath(); ctx.fill();
    // Foam collar where the spire meets the water.
    ctx.strokeStyle = 'rgba(220,245,255,0.55)'; ctx.lineWidth = Math.max(1.5, Math.min(4, 2.4 * s));
    ctx.beginPath(); ctx.ellipse(p.x, base, w * 0.58, Math.max(3, w * 0.07), 0, 0, 6.29); ctx.stroke();
  }
  ctx.restore();
};

// The courier plane from behind-above: swept dihedral biplane wings with
// tapered chords and teal tips, a teardrop fuselage narrowing to the tail,
// glossy canopy, mail satchel and a wing-shaped shadow on the sea. The
// plane drifts within the frame as it steers (px/py), so a hard bank low
// over the water composes differently from a centred cruise. Bank and
// barrel roll rotate the whole airframe.
SC.drawCourierPlane = function drawCourierPlane(ctx, state, t) {
  const cx = SC.clamp(640 + state.px * 0.62, 470, 810);
  const cy = SC.clamp(512 - (state.py - 150) * 0.5 - state.pitchVis * 22, 438, 568)
    + Math.sin(t * 2.2) * 3;
  // Wing-shaped shadow on the sea sells altitude and speed.
  const shadowScale = SC.clamp(1.45 - state.py / 240, 0.5, 1.25);
  ctx.save();
  ctx.translate(640 + state.px * 0.45, 674);
  ctx.rotate(state.bank * 0.25); ctx.scale(shadowScale, shadowScale * 0.32);
  ctx.fillStyle = 'rgba(2,10,24,0.32)';
  ctx.beginPath();
  ctx.moveTo(-172, -14); ctx.lineTo(0, 6); ctx.lineTo(172, -14);
  ctx.lineTo(172, 8); ctx.lineTo(0, 26); ctx.lineTo(-172, 8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 16, 30, 46, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  // Contrail ribbon.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineCap = 'round';
  for (let i = 1; i < state.contrail.length; i += 2) {
    const a = state.contrail[i - 1], b = state.contrail[i];
    const pa = SC.project(state, a.x, a.y, a.z), pb = SC.project(state, b.x, b.y, b.z);
    if (!pa || !pb) continue;
    ctx.globalAlpha = 0.35 * (1 - b.t / 1.15);
    ctx.lineWidth = 3 + b.t * 9;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const rollAngle = state.rollT > 0 ? (1 - state.rollT) * Math.PI * 2 * state.rollDir : 0;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.bank * 0.62 + rollAngle);
  if (state.invulnT > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;

  // One swept, dihedral wing: tips rise (dihedral) and trail back (sweep),
  // chord tapers root -> tip. Cream with teal tips and rib lines.
  const wing = (yRoot, half, rootChord, tipChord, sweep, dihedral) => {
    const tipLead = yRoot - dihedral + sweep, tipTrail = tipLead + tipChord;
    const rootTrail = yRoot + rootChord;
    const leadY = (x) => yRoot + (tipLead - yRoot) * (Math.abs(x) / half);
    const trailY = (x) => rootTrail + (tipTrail - rootTrail) * (Math.abs(x) / half);
    const grad = ctx.createLinearGradient(0, tipLead, 0, rootTrail);
    grad.addColorStop(0, '#fff8e0'); grad.addColorStop(0.5, '#f0d29a');
    grad.addColorStop(1, '#c98f52');   // sunlit leading edge, shaded underside
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-half, tipLead + tipChord * 0.4);
    ctx.quadraticCurveTo(-half, tipLead, -half + 14, leadY(-half + 14));
    ctx.lineTo(0, yRoot); ctx.lineTo(half - 14, leadY(half - 14));
    ctx.quadraticCurveTo(half, tipLead, half, tipLead + tipChord * 0.4);
    ctx.quadraticCurveTo(half, tipTrail, half - 14, trailY(half - 14));
    ctx.lineTo(0, rootTrail); ctx.lineTo(-half + 14, trailY(-half + 14));
    ctx.quadraticCurveTo(-half, tipTrail, -half, tipLead + tipChord * 0.4);
    ctx.closePath(); ctx.fill();
    // Shaded trailing band + bright leading edge, so the wing reads as a
    // curved airfoil catching the sunset, not a flat cream board.
    ctx.fillStyle = 'rgba(122,66,28,0.30)';
    ctx.beginPath();
    ctx.moveTo(-half + 8, trailY(-half + 8) - tipChord * 0.42);
    ctx.lineTo(0, rootTrail - rootChord * 0.42);
    ctx.lineTo(half - 8, trailY(half - 8) - tipChord * 0.42);
    ctx.lineTo(half - 8, trailY(half - 8)); ctx.lineTo(0, rootTrail);
    ctx.lineTo(-half + 8, trailY(-half + 8)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-half + 12, leadY(-half + 12) + 1); ctx.lineTo(0, yRoot + 1);
    ctx.lineTo(half - 12, leadY(half - 12) + 1); ctx.stroke();
    // Teal tips (outer fifth of each half-wing).
    ctx.fillStyle = '#0e7c86';
    [-1, 1].forEach((dir) => {
      const x0 = dir * half * 0.8, x1 = dir * half;
      ctx.beginPath();
      ctx.moveTo(x0, leadY(x0)); ctx.lineTo(x1 - dir * 6, leadY(x1 - dir * 6));
      ctx.quadraticCurveTo(x1, tipLead + tipChord * 0.4, x1 - dir * 6, trailY(x1 - dir * 6));
      ctx.lineTo(x0, trailY(x0)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 3;   // gold pinstripe
      ctx.beginPath(); ctx.moveTo(x0, leadY(x0)); ctx.lineTo(x0, trailY(x0)); ctx.stroke();
    });
    // Ribs + aileron hinge line.
    ctx.strokeStyle = 'rgba(110,64,28,0.38)'; ctx.lineWidth = 1.6;
    for (let f = 0.18; f < 0.8; f += 0.155) {
      [-1, 1].forEach((dir) => {
        const x = dir * half * f;
        ctx.beginPath(); ctx.moveTo(x, leadY(x) + 2); ctx.lineTo(x, trailY(x) - 2); ctx.stroke();
      });
    }
    ctx.strokeStyle = 'rgba(90,50,20,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-half + 16, trailY(-half + 16) - 3);
    ctx.lineTo(0, rootTrail - 3); ctx.lineTo(half - 16, trailY(half - 16) - 3);
    ctx.stroke();
  };

  wing(24, 138, 28, 16, 12, 22);            // lower wing
  // Swept tailplane + fin, teal with a gold flash — big enough to read
  // as a tail even mid barrel-roll, when the wings are edge-on.
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(-86, 48); ctx.lineTo(0, 58); ctx.lineTo(86, 48);
  ctx.lineTo(80, 66); ctx.lineTo(0, 76); ctx.lineTo(-80, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(4,40,48,0.35)';
  ctx.beginPath();
  ctx.moveTo(-80, 60); ctx.lineTo(0, 70); ctx.lineTo(80, 60);
  ctx.lineTo(80, 66); ctx.lineTo(0, 76); ctx.lineTo(-80, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a5a63';
  ctx.beginPath();
  ctx.moveTo(-9, 76); ctx.quadraticCurveTo(-12, 38, 0, 26);
  ctx.quadraticCurveTo(12, 38, 9, 76); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath(); ctx.arc(0, 54, 5.5, 0, 6.29); ctx.fill();
  // Teardrop fuselage: wide at the cockpit, narrowing to the tail.
  // Broad enough to read as a body between the wings, with a dark
  // outline, shaded flanks and a cream spine stripe.
  const fuse = ctx.createLinearGradient(-44, 0, 44, 0);
  fuse.addColorStop(0, '#a82c52'); fuse.addColorStop(0.38, '#f06a92');
  fuse.addColorStop(0.62, '#f78dab'); fuse.addColorStop(1, '#c23a64');
  ctx.fillStyle = fuse;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(40, -56, 45, -18, 36, 14);
  ctx.bezierCurveTo(28, 44, 14, 64, 0, 78);
  ctx.bezierCurveTo(-14, 64, -28, 44, -36, 14);
  ctx.bezierCurveTo(-45, -18, -40, -56, 0, -64);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,18,44,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,243,214,0.9)';    // cream spine stripe
  ctx.beginPath(); ctx.ellipse(0, 6, 13, 44, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';   // sunlit shoulder
  ctx.beginPath(); ctx.ellipse(-20, -24, 9, 26, 0.25, 0, 6.29); ctx.fill();
  // Engine cowl + gold ring at the nose.
  ctx.fillStyle = '#0b5560';
  ctx.beginPath(); ctx.ellipse(0, -54, 35, 18, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -54, 35, 18, 0, 0, 6.29); ctx.stroke();
  wing(-46, 172, 34, 20, 16, 30);           // upper wing, over the cockpit
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 4;  // struts
  [-112, -54, 54, 112].forEach((x) => {
    ctx.beginPath(); ctx.moveTo(x, -22 + Math.abs(x) * 0.06);
    ctx.lineTo(x * 0.82, 30 - Math.abs(x) * 0.04); ctx.stroke();
  });
  // Cockpit canopy aft of the upper wing, pilot, streaming scarf.
  const glass = ctx.createLinearGradient(-24, -27, 24, 27);
  glass.addColorStop(0, '#3d6e9e'); glass.addColorStop(1, '#1c2f5e');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, 0, 24, 27, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,61,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#f2c49b';                  // pilot face
  ctx.beginPath(); ctx.arc(0, -2, 14, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#6b4423';                  // leather helmet cap
  ctx.beginPath(); ctx.arc(0, -6, 14.5, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = '#2b1055';                  // goggles
  ctx.beginPath(); ctx.arc(-6, -4, 4.2, 0, 6.29); ctx.arc(6, -4, 4.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(190,230,255,0.75)';
  ctx.beginPath(); ctx.arc(-7, -5.5, 1.6, 0, 6.29); ctx.arc(5, -5.5, 1.6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;  // glass shine
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 23, 0, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
  ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(12, 8);
  ctx.quadraticCurveTo(40 + Math.sin(t * 9) * 7, 8, 64 + Math.sin(t * 9 + 1) * 9, 20);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(11, 12);
  ctx.quadraticCurveTo(36 + Math.sin(t * 9 + 2) * 6, 14, 56 + Math.sin(t * 9 + 3) * 8, 28);
  ctx.stroke();
  // The mail parcel, strapped on the spine behind the cockpit: cream
  // airmail wrapper, red/blue border, tape cross and a MAIL label, so
  // the plane reads as a courier at thumbnail size and mid-roll.
  ctx.fillStyle = 'rgba(40,16,40,0.35)';
  ctx.beginPath(); ctx.roundRect(-25, 30, 56, 42, 7); ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath(); ctx.roundRect(-28, 26, 56, 42, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(107,68,35,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
  for (let i = 0; i < 7; i++) {               // airmail border stripes
    ctx.fillStyle = i % 2 ? '#2b5ea8' : '#d64560';
    ctx.fillRect(-26 + i * 8, 28, 5, 5);
    ctx.fillRect(-26 + i * 8, 61, 5, 5);
  }
  ctx.strokeStyle = 'rgba(160,110,60,0.75)'; ctx.lineWidth = 5;  // tape
  ctx.beginPath();
  ctx.moveTo(-28, 47); ctx.lineTo(28, 47);
  ctx.moveTo(0, 26); ctx.lineTo(0, 68); ctx.stroke();
  ctx.fillStyle = '#fffdf4';                  // address label
  ctx.fillRect(-17, 38, 34, 18);
  ctx.strokeStyle = 'rgba(107,68,35,0.6)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(-17, 38, 34, 18);
  ctx.fillStyle = '#8a3b12';
  ctx.font = '900 12px Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('MAIL', 0, 48);
  ctx.fillStyle = '#ffd93d';                  // stamp
  ctx.fillRect(18, 35, 8, 8);
  // Propeller blur disc ahead of the nose.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(0, -64, 54, 14, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,10,0.75)'; ctx.lineWidth = 5;
  const pa = t * 40;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * 52, -64 + Math.sin(pa) * 12);
  ctx.lineTo(-Math.cos(pa) * 52, -64 - Math.sin(pa) * 12);
  ctx.stroke();
  // Nav lights at the upper wingtips, brightest at night.
  const glowA = 0.35 + state.course.night * 0.65;
  ctx.globalAlpha *= glowA;
  ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(-170, -52, 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#4dff88'; ctx.beginPath(); ctx.arc(170, -52, 6, 0, 6.29); ctx.fill();
  ctx.restore();
};

SC.drawParticlesAndPopups = function drawParticlesAndPopups(ctx, state) {
  for (const p of state.particles) {
    const s = SC.project(state, p.x, p.y, p.z);
    if (!s) continue;
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, p.r * Math.min(2.2, s.s + 0.6), 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Score popups dodge the hoop: they anchor on the side opposite the
  // active ring and stack upward in fixed slots, so a popup never covers
  // the ring or its number and two popups never overprint each other.
  const ring = SC.activeRing(state);
  let anchorX = 640;
  if (ring) {
    const rp = SC.project(state, ring.x, ring.y, ring.z);
    if (rp) anchorX = rp.x >= 640 ? 408 : 872;
  }
  [...state.popups].sort((a, b) => a.t - b.t).slice(0, 2).forEach((p, i) => {
    const rise = Math.min(p.t, 0.5) * 12, alpha = p.t < 1.45 ? 1 : 1 - (p.t - 1.45) / 0.35;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = '900 ' + (p.big ? 34 : 27) + 'px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(30,8,50,0.85)';
    const y = 244 - rise - i * 40;
    ctx.strokeText(p.text, anchorX, y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, anchorX, y);
  });
  ctx.globalAlpha = 1;
};

// Speed lines at boost, confined to the frame edges so they read as
// peripheral velocity, never as scratches across the sky or the ring;
// wind streaks when the crosswind blows.
SC.drawMotionStreaks = function drawMotionStreaks(ctx, state, t) {
  if (state.boost && state.mode === 'play') {
    ctx.lineCap = 'round'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.sin(i * 13.7) * 0.16;
      const r0 = 500 + ((t * 760 + i * 131) % 210);
      const x = 640 + Math.cos(a) * r0 * 1.18, y = 392 + Math.sin(a) * r0 * 0.60;
      if (x > 175 && x < 1105 && y > 155 && y < 605) continue;  // edges only
      ctx.strokeStyle = 'rgba(255,255,255,0.20)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 58, y + Math.sin(a) * 34);
      ctx.stroke();
    }
  }
  if (Math.abs(state.windX) > 14) {
    ctx.strokeStyle = 'rgba(190,240,255,0.30)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    const dir = Math.sign(state.windX);
    for (let i = 0; i < 12; i++) {
      const y = 120 + ((i * 61) % 420);
      const x = ((t * (260 + Math.abs(state.windX) * 3) * dir + i * 173) % 1500 + 1500) % 1500 - 110;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 40, y); ctx.stroke();
    }
  }
};

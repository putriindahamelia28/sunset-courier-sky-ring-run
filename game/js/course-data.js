// course-data.js — the three courier routes: Sunset, Dusk and Night.
// Each route is a seeded chain of 12 sky rings over a sunset archipelago;
// later rings sit farther off-line, shrink, and (from ring 9) ride a
// crosswind. Stars reward the brave line, storm balloons and rock spires
// punish the careless one.
'use strict';
SC.COURSES = [
  { id: 0, name: 'SUNSET', sub: 'learn the rings', seed: 7,   time: 65, ringR: 86, wind: 52,  obstacleRate: 0.5,
    sky: ['#2b1055', '#7b2d8b', '#e75480', '#ff9a5a', '#ffd29d'], sun: '#fff3b0', sunY: 318, sea: '#173a5e', seaHi: '#ffb37a', night: 0 },
  { id: 1, name: 'DUSK', sub: 'the true run', seed: 138, time: 61, ringR: 78, wind: 84,  obstacleRate: 0.75,
    sky: ['#160a33', '#4a1e6e', '#93306e', '#e05a6b', '#ffb37a'], sun: '#ffd9a0', sunY: 344, sea: '#10294a', seaHi: '#ff9a8a', night: 0.45 },
  { id: 2, name: 'NIGHT', sub: 'mail must fly', seed: 269, time: 57, ringR: 72, wind: 112, obstacleRate: 1.0,
    sky: ['#020617', '#0b1e3f', '#123a5e', '#1b5e6b', '#3d8b8b'], sun: '#f4f7ff', sunY: 150, sea: '#07182e', seaHi: '#9fd8e8', night: 1 },
];
SC.RING_COUNT = 12;

// generateRingCourse(course) -> { rings, stars, hazards } in world units.
// World: x lateral (-300..300), y altitude (0 sea .. 300), z forward.
SC.generateRingCourse = function generateRingCourse(course) {
  const rng = SC.mulberry32(course.seed * 7919 + 13);
  const rings = [], stars = [], hazards = [];
  let z = 520, x = 0, y = 150;   // first ring ~2.7s in: action at once
  for (let i = 0; i < SC.RING_COUNT; i++) {
    const ramp = i / (SC.RING_COUNT - 1);               // difficulty ramp
    const maxOff = 40 + ramp * 165;                     // rings wander wider
    if (i > 0) {
      x = SC.clamp(x + (rng() * 2 - 1) * maxOff, -215, 215);
      y = SC.clamp(y + (rng() * 2 - 1) * (34 + ramp * 62), 72, 238);
      z += 620 + rng() * 120;                           // ~3.6s apart at cruise
    }
    rings.push({ n: i + 1, x, y, z, r: course.ringR - ramp * 16, state: 'pending' });
    if (i > 0 && i < SC.RING_COUNT - 1) {
      // A gold star on the brave line between this ring and the next.
      stars.push({ x: SC.clamp(x + (rng() * 2 - 1) * 120, -250, 250),
                   y: SC.clamp(y + (rng() * 2 - 1) * 70, 55, 255),
                   z: z + 310, taken: false });
    }
    if (i >= 2 && rng() < course.obstacleRate) {
      // Hazard parked off the ring centre: visible, avoidable, costly.
      const side = rng() < 0.5 ? -1 : 1;
      hazards.push({ kind: rng() < 0.55 ? 'balloon' : 'spire',
                     x: SC.clamp(x + side * (120 + rng() * 70), -280, 280),
                     y: SC.clamp(y + (rng() * 2 - 1) * 55, 45, 260),
                     z: z - 200 - rng() * 130, hit: false });
    }
  }
  return { rings, stars, hazards, finishZ: z + 550 };
};

// Deterministic scenery anchors (islands, clouds) recycled along z.
SC.generateScenery = function generateScenery(seed) {
  const rng = SC.mulberry32(seed * 104729 + 5);
  const islands = [], clouds = [], skyStars = [];
  for (let i = 0; i < 26; i++) islands.push({ x: (rng() * 2 - 1) * 620, z: i * 620 + rng() * 300, w: 130 + rng() * 260, palms: 2 + (rng() * 4 | 0), seed: rng() * 1000 });
  for (let i = 0; i < 34; i++) clouds.push({ x: (rng() * 2 - 1) * 700, y: 235 + rng() * 130, z: i * 480 + rng() * 260, w: 90 + rng() * 190 });
  for (let i = 0; i < 130; i++) skyStars.push({ x: rng() * 1280, y: rng() * 330, r: 0.7 + rng() * 1.6, tw: rng() * 6.28 });
  return { islands, clouds, skyStars };
};

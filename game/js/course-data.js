// course-data.js — route definitions and seeded layout generation.
//
// Three routes share one skeleton (12 gold rings over an archipelago)
// and differ in clock, hoop size, crosswind strength, hazard density and
// palette: Sunset teaches, Dusk is the honest run, Night is the expert
// mail run under a moon. Layouts are pure functions of the route seed,
// so every pilot flies the identical course and best scores compare
// fairly across visits.
//
// World axes used everywhere: x is lateral (-300..300), y is altitude
// above the sea (0..300), z runs forward along the route.
'use strict';

SC.RING_COUNT = 12;

SC.COURSES = [
  {
    id: 0, name: 'SUNSET', sub: 'learn the rings', seed: 7,
    time: 65, ringR: 86, wind: 52, obstacleRate: 0.5,
    sky: ['#2b1055', '#7b2d8b', '#e75480', '#ff9a5a', '#ffd29d'],
    sun: '#fff3b0', sunY: 318, sea: '#173a5e', seaHi: '#ffb37a', night: 0,
  },
  {
    id: 1, name: 'DUSK', sub: 'the true run', seed: 138,
    time: 61, ringR: 78, wind: 84, obstacleRate: 0.75,
    sky: ['#160a33', '#4a1e6e', '#93306e', '#e05a6b', '#ffb37a'],
    sun: '#ffd9a0', sunY: 344, sea: '#10294a', seaHi: '#ff9a8a', night: 0.45,
  },
  {
    id: 2, name: 'NIGHT', sub: 'mail must fly', seed: 269,
    time: 57, ringR: 72, wind: 112, obstacleRate: 1.0,
    sky: ['#020617', '#0b1e3f', '#123a5e', '#1b5e6b', '#3d8b8b'],
    sun: '#f4f7ff', sunY: 150, sea: '#07182e', seaHi: '#9fd8e8', night: 1,
  },
];

// Lay out one route: the ring chain first, then the temptation (a gold
// star on the brave line between hoops) and the punishment (a storm
// balloon or rock spire parked off-centre before some hoops).
//
// Pacing is deliberate: ring 1 sits about 2.7 seconds out so the action
// starts immediately, later hoops are roughly 3.6 seconds apart at
// cruise, wander farther off the centre line as the chain progresses,
// and shrink a little. Hazards never guard the first two rings.
SC.generateRingCourse = function generateRingCourse(course) {
  const rng = SC.mulberry32(course.seed * 7919 + 13);
  const rings = [];
  const stars = [];
  const hazards = [];

  let cursorX = 0;
  let cursorY = 150;
  let cursorZ = 520;

  for (let index = 0; index < SC.RING_COUNT; index++) {
    const ramp = index / (SC.RING_COUNT - 1); // 0 at ring 1, 1 at ring 12
    if (index > 0) {
      const wanderX = 40 + ramp * 165;
      cursorX = SC.clamp(cursorX + (rng() * 2 - 1) * wanderX, -215, 215);
      cursorY = SC.clamp(cursorY + (rng() * 2 - 1) * (34 + ramp * 62), 72, 238);
      cursorZ += 620 + rng() * 120;
    }
    rings.push({
      n: index + 1,
      x: cursorX,
      y: cursorY,
      z: cursorZ,
      r: course.ringR - ramp * 16,
      state: 'pending',
    });

    const betweenHoops = index > 0 && index < SC.RING_COUNT - 1;
    if (betweenHoops) {
      stars.push({
        x: SC.clamp(cursorX + (rng() * 2 - 1) * 120, -250, 250),
        y: SC.clamp(cursorY + (rng() * 2 - 1) * 70, 55, 255),
        z: cursorZ + 310,
        taken: false,
      });
    }

    const hazardAllowed = index >= 2 && rng() < course.obstacleRate;
    if (hazardAllowed) {
      const side = rng() < 0.5 ? -1 : 1;
      hazards.push({
        kind: rng() < 0.55 ? 'balloon' : 'spire',
        x: SC.clamp(cursorX + side * (120 + rng() * 70), -280, 280),
        y: SC.clamp(cursorY + (rng() * 2 - 1) * 55, 45, 260),
        z: cursorZ - 200 - rng() * 130,
        hit: false,
      });
    }
  }

  return { rings, stars, hazards, finishZ: cursorZ + 550 };
};

// Scenery anchors are generated once and recycled along z by the sky
// renderer: palm islands below, clouds at altitude, and a fixed star
// field whose brightness follows the route's darkness.
SC.generateScenery = function generateScenery(seed) {
  const rng = SC.mulberry32(seed * 104729 + 5);
  const islands = [];
  const clouds = [];
  const skyStars = [];

  for (let i = 0; i < 26; i++) {
    islands.push({
      x: (rng() * 2 - 1) * 620,
      z: i * 620 + rng() * 300,
      w: 130 + rng() * 260,
      palms: 2 + ((rng() * 4) | 0),
      seed: rng() * 1000,
    });
  }
  for (let i = 0; i < 34; i++) {
    clouds.push({
      x: (rng() * 2 - 1) * 700,
      y: 235 + rng() * 130,
      z: i * 480 + rng() * 260,
      w: 90 + rng() * 190,
    });
  }
  for (let i = 0; i < 130; i++) {
    skyStars.push({
      x: rng() * 1280,
      y: rng() * 330,
      r: 0.7 + rng() * 1.6,
      tw: rng() * 6.28,
    });
  }

  return { islands, clouds, skyStars };
};

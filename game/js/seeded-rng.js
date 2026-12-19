// seeded-rng.js — shared namespace plus the tiny numeric toolkit every
// other Sunset Courier module builds on. Determinism matters here: a
// route seed must always lay out the same rings, islands and clouds, so
// all layout randomness flows through mulberry32 streams created from
// explicit seeds instead of Math.random.
'use strict';

window.SC = window.SC || {};

// mulberry32: a compact 32-bit PRNG with good enough avalanche for
// layout work. Each call site owns its stream, so consuming numbers for
// scenery can never shift the ring chain (and vice versa).
SC.mulberry32 = function mulberry32(seed) {
  let state = seed >>> 0;
  return function draw() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

// clamp(v, lo, hi): the workhorse for steering, altitude and gauge fills.
SC.clamp = function clamp(value, low, high) {
  if (value < low) return low;
  if (value > high) return high;
  return value;
};

// lerp(a, b, t): straight-line interpolation, used for the dotted guide
// path from the plane toward the active ring.
SC.lerp = function lerp(from, to, fraction) {
  return from + (to - from) * fraction;
};

// smoothToward(current, target, tau, dt): frame-rate independent
// exponential approach. tau is the time constant in seconds; small tau
// snaps, large tau glides. Speed, bank and pitch all ride on this so the
// plane feels weighted rather than teleported between headings.
SC.smoothToward = function smoothToward(current, target, tau, dt) {
  const blend = 1 - Math.exp(-dt / tau);
  return current + (target - current) * blend;
};

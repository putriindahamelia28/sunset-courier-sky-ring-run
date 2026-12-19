// seeded-rng.js — deterministic mulberry32 streams for Sunset Courier.
// Course layout, scenery and cosmetic particles use separate streams so a
// a fixed seed always reproduces the same sky ring course.
'use strict';
window.SC = window.SC || {};
SC.mulberry32 = function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
SC.clamp = function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
SC.lerp = function lerp(a, b, t) { return a + (b - a) * t; };
SC.smoothToward = function smoothToward(cur, target, tau, dt) {
  return cur + (target - cur) * (1 - Math.exp(-dt / tau));
};

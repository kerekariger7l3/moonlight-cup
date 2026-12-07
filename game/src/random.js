// Moonlight Cup — small seeded random number generator.
// Used for crowd dots, star paths and screenshot poses so a given seed
// always draws the same scene.
(function () {
  'use strict';

  var MC = window.MoonlightCup;

  // mulberry32: a tiny, fast seeded generator with a good spread.
  function makeRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  MC.makeRng = makeRng;

  MC.randRange = function (rng, lo, hi) {
    return lo + rng() * (hi - lo);
  };

  MC.randInt = function (rng, lo, hi) {
    return Math.floor(MC.randRange(rng, lo, hi + 1));
  };

  MC.pick = function (rng, list) {
    return list[Math.floor(rng() * list.length)];
  };

  MC.clamp = function (v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  };

  MC.dist = function (ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  };
})();

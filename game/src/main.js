// Moonlight Cup — game loop and screen flow.
// Wires the canvas, the input and the world together: title -> playing ->
// paused / goal -> full time -> title again. In ?shot= mode it renders one
// frozen pose and raises window.__shotReady for the screenshot tool.
(function () {
  'use strict';

  var MC = window.MoonlightCup;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var params = new URLSearchParams(window.location.search);
  var seedParam = parseInt(params.get('seed') || '20261207', 10);
  var seed = isNaN(seedParam) ? 20261207 : seedParam;

  var world = MC.createWorld(seed);
  var input = MC.createInput(canvas);
  var shotMode = MC.applyShot(world);

  var lastTime = performance.now();
  var frame = 0;
  var shotReadySent = false;

  // Tiny crowd/whistle sounds, synthesized at run time — no audio files.
  var audioCtx = null;
  function beep(freq, ms, type, gain) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.value = gain || 0.06;
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + ms / 1000);
    } catch (e) { /* sound is decoration; a silent browser still plays */ }
  }
  var lastBannerText = null;

  function onKey(ev) {
    if (ev.code === 'Enter') {
      if (world.screen === 'title' || world.screen === 'fulltime') {
        world = MC.createWorld(seed);
        MC.startMatch(world);
        lastBannerText = null;
      }
    }
    if (ev.code === 'KeyP') {
      if (world.screen === 'playing') world.screen = 'paused';
      else if (world.screen === 'paused') world.screen = 'playing';
    }
  }
  window.addEventListener('keydown', onKey);

  canvas.addEventListener('mousedown', function () {
    if (world.screen === 'title' || world.screen === 'fulltime') {
      world = MC.createWorld(seed);
      MC.startMatch(world);
      lastBannerText = null;
    }
  });

  // The title screen shows the teams in kickoff formation behind the panel.
  // In ?shot= mode the pose already placed everyone; do not wipe it.
  if (!shotMode) MC.resetPositions(world, 'foxes');

  // Debug handle for play-testing (read-only view of the live world).
  Object.defineProperty(window, '__moonlightCup', {
    get: function () { return { world: world, input: input }; }
  });

  function step(nowMs) {
    var dt = Math.min(0.05, (nowMs - lastTime) / 1000);
    lastTime = nowMs;
    frame++;

    if (!shotMode) {
      MC.updateWorld(world, input, dt, nowMs, frame);
    }

    // Sound cues on the big moments.
    if (world.banner && world.banner.text !== lastBannerText) {
      lastBannerText = world.banner.text;
      if (world.banner.text === 'GOAL!') { beep(660, 180, 'square', 0.08); setTimeout(function () { beep(880, 260, 'square', 0.08); }, 160); }
      if (world.banner.text === 'SHOOTING STAR!') beep(1180, 140, 'sine', 0.07);
      if (world.banner.text === 'KICK OFF!') beep(520, 120, 'square', 0.06);
    }
    if (!world.banner) lastBannerText = null;

    MC.render(ctx, world, input, nowMs);

    if (shotMode && !shotReadySent) {
      shotReadySent = true;
      window.__shotReady = true;
    }
    requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
})();

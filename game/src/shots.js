// Moonlight Cup — screenshot poses for the entry's three renders.
// A pose is chosen with ?shot=start|play|end (and ?seed=N). Each pose sets
// the world to one exact, readable moment, then freezes it so the browser
// screenshots a still frame: the title, a live attack, and full time.
// Nothing here runs during normal play.
(function () {
  'use strict';

  var MC = window.MoonlightCup;
  var P = MC.PITCH;

  function place(world, teamKey, num, x, y) {
    var p = world.players.filter(function (pl) { return pl.team === teamKey && pl.num === num; })[0];
    if (!p) return;
    p.x = x;
    p.y = y;
    p.targetX = x;
    p.targetY = y;
    p.faceX = MC.teamOf(world, teamKey).attackDir;
    p.faceY = 0;
  }

  function seedTrail(world, fromX, fromY, toX, toY) {
    world.ball.trail = [];
    for (var i = 0; i <= 12; i++) {
      var t = i / 12;
      world.ball.trail.push({ x: fromX + (toX - fromX) * t, y: fromY + (toY - fromY) * t });
    }
  }

  function poseStart(world) {
    world.screen = 'title';
    world.clock = MC.MATCH_SECONDS;
    world.elapsed = 0;
    world.scores = { foxes: 0, sharks: 0 };
    world.scorers = [];
    world.banner = null;
    MC.resetPositions(world, 'foxes');
  }

  function posePlay(world) {
    world.screen = 'playing';
    world.clock = 72;
    world.elapsed = MC.MATCH_SECONDS - 72;
    world.scores = { foxes: 1, sharks: 0 };
    world.scorers = [{ team: 'foxes', name: 'Ash', minute: "0'38" }];
    world.banner = null;
    world.crowd = 0.55;
    MC.resetPositions(world, 'foxes');
    // A live attack: the captain has just shot, the ball is flying at the
    // Sharks' goal, the keeper is diving across and both teams are chasing.
    place(world, 'foxes', 9, 830, 250);   // Ash, the shooter
    place(world, 'foxes', 7, 700, 300);   // Blaze following in
    place(world, 'foxes', 10, 640, 150);  // Cinder wide
    place(world, 'foxes', 4, 420, 320);   // Ember holding
    place(world, 'foxes', 1, 120, 240);   // Flint in goal
    place(world, 'sharks', 10, 1010, 190); // Finn chasing back
    place(world, 'sharks', 9, 940, 320);   // Surge chasing back
    place(world, 'sharks', 8, 1080, 280);  // Reef closing in
    place(world, 'sharks', 5, 1120, 180);  // Coral at the back
    place(world, 'sharks', 1, 1178, 265);  // Tide, the keeper, diving
    var ball = world.ball;
    ball.owner = null;
    ball.x = 1000;
    ball.y = 225;
    ball.vx = 12;
    ball.vy = -1.5;
    seedTrail(world, 830, 250, 1000, 225);
    // The shooting star crosses the pitch behind the play.
    world.star.active = true;
    world.star.x = 620;
    world.star.y = 140;
    world.star.vx = 6;
    world.star.vy = 0.8;
    world.star.until = world.nowMs + 6000;
  }

  function poseEnd(world) {
    world.screen = 'fulltime';
    world.clock = 0;
    world.elapsed = MC.MATCH_SECONDS;
    world.scores = { foxes: 3, sharks: 2 };
    world.winner = 'foxes';
    world.scorers = [
      { team: 'foxes', name: 'Ash', minute: "0'38" },
      { team: 'sharks', name: 'Finn', minute: "1'05" },
      { team: 'foxes', name: 'Blaze', minute: "1'21" },
      { team: 'sharks', name: 'Surge', minute: "1'47" },
      { team: 'foxes', name: 'Ash', minute: "1'56" }
    ];
    world.banner = null;
    world.crowd = 0.8;
    MC.resetPositions(world, 'foxes');
  }

  // Reads the page URL, applies the matching pose, and reports whether the
  // game should run frozen (a screenshot) or live (normal play).
  function applyShot(world) {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (!shot) return false;
    world.shotMode = true;
    if (shot === 'start') poseStart(world);
    else if (shot === 'play') posePlay(world);
    else if (shot === 'end') poseEnd(world);
    else return false;
    return true;
  }

  MC.applyShot = applyShot;
})();

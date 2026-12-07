// Moonlight Cup — the match itself: players, ball, AI, scoring and the clock.
// No drawing here (see render.js) and no input wiring (see input.js):
// this file only moves the world one step at a time and answers questions
// about it (who has the ball, who won, how long is left).
(function () {
  'use strict';

  var MC = window.MoonlightCup;
  var P = MC.PITCH;

  function goalCenterY() { return P.y + P.h / 2; }

  function mouthTop() { return goalCenterY() - MC.GOAL_MOUTH / 2; }
  function mouthBottom() { return goalCenterY() + MC.GOAL_MOUTH / 2; }

  // Formation spot for a player, in pitch coordinates. The team attacking
  // left mirrors the spot horizontally.
  function formationSpot(team, role, captain) {
    var f = (captain && MC.FORMATION.captain) || MC.FORMATION[role] || MC.FORMATION.MF;
    var fx = f[0];
    var fy = f[1];
    if (team.attackDir < 0) fx = 1 - fx;
    return { x: P.x + fx * P.w, y: P.y + fy * P.h };
  }

  function makePlayer(team, spec, rng) {
    var spot = formationSpot(team, spec.role, !!spec.captain);
    return {
      team: team.key,
      name: spec.name,
      num: spec.num,
      role: spec.role,
      captain: !!spec.captain,
      x: spot.x,
      y: spot.y,
      homeX: spot.x,
      homeY: spot.y,
      vx: 0,
      vy: 0,
      faceX: team.attackDir,
      faceY: 0,
      stamina: MC.STAMINA_MAX,
      boostUntil: 0,
      thinkAt: Math.floor(rng() * 6),
      targetX: spot.x,
      targetY: spot.y,
      sprinting: false
    };
  }

  function createWorld(seed) {
    var rng = MC.makeRng(seed || 20261207);
    var world = {
      seed: seed || 20261207,
      rng: rng,
      screen: 'title',        // title | playing | paused | goal | fulltime
      clock: MC.MATCH_SECONDS, // seconds left in regulation
      elapsed: 0,              // seconds played
      extraTime: false,
      etElapsed: 0,
      scores: { foxes: 0, sharks: 0 },
      scorers: [],             // {team, name, minute}
      players: [],
      ball: { x: P.x + P.w / 2, y: goalCenterY(), vx: 0, vy: 0, owner: null, trail: [] },
      star: { active: false, x: 0, y: 0, vx: 0, vy: 0, until: 0 },
      starSpawned: [false, false],
      banner: null,            // {text, sub, until} big centre message
      crowd: 0,                // 0..1 crowd excitement, decays
      charge: 0,               // 0..1 shot charge while Space is held
      charging: false,
      kickoffTeam: 'foxes',
      freezeUntil: 0,          // ms timestamp: play is frozen until then
      winner: null,
      nowMs: 0
    };

    Object.keys(MC.TEAMS).forEach(function (key) {
      MC.TEAMS[key].players.forEach(function (spec) {
        world.players.push(makePlayer(MC.TEAMS[key], spec, rng));
      });
    });

    world.captain = world.players.filter(function (p) { return p.captain && p.team === 'foxes'; })[0];
    return world;
  }

  function teamOf(world, key) { return MC.TEAMS[key]; }

  function opponentKey(key) { return key === 'foxes' ? 'sharks' : 'foxes'; }

  function playersOf(world, key) {
    return world.players.filter(function (p) { return p.team === key; });
  }

  function goalieOf(world, key) {
    return playersOf(world, key).filter(function (p) { return p.role === 'GK'; })[0];
  }

  // ---- kickoff / reset -------------------------------------------------

  function resetPositions(world, kickoffTeam) {
    world.players.forEach(function (p) {
      var spot = formationSpot(teamOf(world, p.team), p.role, p.captain);
      p.x = spot.x; p.y = spot.y;
      p.homeX = spot.x; p.homeY = spot.y;
      p.vx = 0; p.vy = 0;
      p.faceX = teamOf(world, p.team).attackDir; p.faceY = 0;
      p.targetX = spot.x; p.targetY = spot.y;
      p.boostUntil = 0;
    });
    world.ball.x = P.x + P.w / 2;
    world.ball.y = goalCenterY();
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.trail = [];
    var kickers = playersOf(world, kickoffTeam);
    // The kickoff taker: the captain, else the most advanced forward.
    var kicker = kickers.filter(function (p) { return p.captain; })[0]
      || kickers.filter(function (p) { return p.role === 'FW'; })[0]
      || kickers[0];
    world.ball.owner = kicker;
    kicker.x = P.x + P.w / 2 - teamOf(world, kickoffTeam).attackDir * 24;
    kicker.y = goalCenterY();
    kicker.faceX = teamOf(world, kickoffTeam).attackDir;
    world.kickoffTeam = kickoffTeam;
  }

  function showBanner(world, text, sub, ms) {
    world.banner = { text: text, sub: sub || '', until: world.nowMs + ms };
  }

  function startMatch(world) {
    world.screen = 'playing';
    world.clock = MC.MATCH_SECONDS;
    world.elapsed = 0;
    world.extraTime = false;
    world.etElapsed = 0;
    world.scores = { foxes: 0, sharks: 0 };
    world.scorers = [];
    world.winner = null;
    world.star.active = false;
    world.starSpawned = [false, false];
    world.crowd = 0;
    world.charge = 0;
    resetPositions(world, 'foxes');
    showBanner(world, 'KICK OFF!', 'Ember Foxes vs Tide Sharks', MC.KICKOFF_FREEZE_MS);
    world.freezeUntil = world.nowMs + MC.KICKOFF_FREEZE_MS;
  }

  // ---- shooting / passing ----------------------------------------------

  function ballSpeedOf(world, player) {
    var boosted = world.nowMs < player.boostUntil;
    return boosted ? 1.25 : 1;
  }

  function shootBall(world, player, tx, ty, power) {
    var speed = (MC.SHOT_MIN_SPEED + power * (MC.SHOT_MAX_SPEED - MC.SHOT_MIN_SPEED)) * ballSpeedOf(world, player);
    var dx = tx - world.ball.x;
    var dy = ty - world.ball.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    world.ball.vx = (dx / len) * speed;
    world.ball.vy = (dy / len) * speed;
    world.ball.owner = null;
    world.charge = 0;
    world.charging = false;
  }

  function passBall(world, player, tx, ty) {
    var mates = playersOf(world, player.team).filter(function (m) { return m !== player; });
    var best = null;
    var bestScore = -1;
    mates.forEach(function (m) {
      var d = MC.dist(tx, ty, m.x, m.y);
      var forward = (m.x - player.x) * teamOf(world, player.team).attackDir;
      var score = forward * 0.5 - d;
      if (score > bestScore) { bestScore = score; best = m; }
    });
    var target = best || { x: tx, y: ty };
    var dx = target.x - world.ball.x;
    var dy = target.y - world.ball.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    world.ball.vx = (dx / len) * MC.PASS_SPEED;
    world.ball.vy = (dy / len) * MC.PASS_SPEED;
    world.ball.owner = null;
  }

  // ---- goals ------------------------------------------------------------

  function minuteLabel(world) {
    var played = Math.floor(world.elapsed);
    return Math.floor(played / 60) + "'" + ('0' + (played % 60)).slice(-2);
  }

  function goalScored(world, scoringTeam, scorer) {
    world.scores[scoringTeam]++;
    world.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : 'Own goal', minute: minuteLabel(world) });
    world.crowd = 1;
    var team = teamOf(world, scoringTeam);
    showBanner(world, 'GOAL!', team.name + ' — ' + (scorer ? scorer.name : 'own goal') + ' scores!', MC.GOAL_FREEZE_MS);
    world.screen = 'goal';
    world.freezeUntil = world.nowMs + MC.GOAL_FREEZE_MS;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.owner = null;
    world.charge = 0;
    world.charging = false;
    world.pendingKickoff = opponentKey(scoringTeam);
    var lead = world.scores[scoringTeam];
    if (lead >= MC.WIN_GOALS || (world.extraTime)) {
      world.pendingWinner = scoringTeam;
    }
  }

  function finishMatch(world, winnerKey) {
    world.winner = winnerKey;
    world.screen = 'fulltime';
    world.banner = null;
  }

  // ---- the shooting star -------------------------------------------------

  function spawnStar(world, index) {
    var rng = world.rng;
    var fromLeft = rng() < 0.5;
    world.star.active = true;
    world.star.x = fromLeft ? P.x + 40 : P.x + P.w - 40;
    world.star.y = MC.randRange(rng, P.y + 60, P.y + P.h - 60);
    world.star.vx = (fromLeft ? 1 : -1) * MC.randRange(rng, 5.2, 6.4);
    world.star.vy = MC.randRange(rng, -1.2, 1.2);
    world.star.until = world.nowMs + MC.STAR_DURATION * 1000;
    world.starSpawned[index] = true;
    showBanner(world, 'A SHOOTING STAR!', 'First to touch it gets a 10-second boost', 1600);
  }

  // ---- per-frame update ---------------------------------------------------

  function nearestTo(world, x, y, list) {
    var best = null;
    var bestD = Infinity;
    list.forEach(function (p) {
      var d = MC.dist(x, y, p.x, p.y);
      if (d < bestD) { bestD = d; best = p; }
    });
    return best;
  }

  function moveToward(p, tx, ty, speed, dt60) {
    var dx = tx - p.x;
    var dy = ty - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 2) { p.vx = 0; p.vy = 0; return; }
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.x += p.vx * dt60;
    p.y += p.vy * dt60;
    p.faceX = dx / d;
    p.faceY = dy / d;
  }

  function clampToPitch(p) {
    p.x = MC.clamp(p.x, P.x + MC.PLAYER_RADIUS, P.x + P.w - MC.PLAYER_RADIUS);
    p.y = MC.clamp(p.y, P.y + MC.PLAYER_RADIUS, P.y + P.h - MC.PLAYER_RADIUS);
  }

  function aiThink(world, p, frame) {
    var ball = world.ball;
    var myTeam = teamOf(world, p.team);
    var myGoalX = myTeam.attackDir > 0 ? P.x : P.x + P.w;
    var oppGoalX = myTeam.attackDir > 0 ? P.x + P.w : P.x;
    var oppGoalY = goalCenterY();
    var mates = playersOf(world, p.team);
    var foes = playersOf(world, opponentKey(p.team));

    if (p.role === 'GK') {
      // Goalie: patrol the mouth, track the ball, rush a close loose ball.
      var gy = MC.clamp(ball.y, mouthTop() + 8, mouthBottom() - 8);
      var gx = myGoalX + (myTeam.attackDir > 0 ? 26 : -26);
      if (!ball.owner && MC.dist(ball.x, ball.y, p.x, p.y) < 90) {
        p.targetX = ball.x; p.targetY = ball.y; p.sprinting = true;
      } else {
        p.targetX = gx; p.targetY = gy; p.sprinting = false;
      }
      return;
    }

    if (ball.owner === p) {
      // I have the ball: dribble at goal, shoot when close, pass when pressed.
      var distGoal = MC.dist(p.x, p.y, oppGoalX, oppGoalY);
      var nearestFoe = nearestTo(world, p.x, p.y, foes);
      var foeDist = nearestFoe ? MC.dist(p.x, p.y, nearestFoe.x, nearestFoe.y) : 999;
      var rng = world.rng;
      if (distGoal < 260 && rng() < 0.16) {
        shootBall(world, p, oppGoalX, oppGoalY + MC.randRange(rng, -34, 34), 0.55 + rng() * 0.45);
        return;
      }
      if (foeDist < 42 && rng() < 0.3) {
        // Pass upfield to the most advanced mate.
        var best = null;
        var bestX = -Infinity;
        mates.forEach(function (m) {
          if (m === p) return;
          var adv = (m.x - p.x) * myTeam.attackDir;
          if (adv > bestX) { bestX = adv; best = m; }
        });
        if (best) { passBall(world, p, best.x, best.y); return; }
      }
      p.targetX = oppGoalX;
      p.targetY = oppGoalY + Math.sin((frame + p.num * 40) / 55) * 60;
      p.sprinting = foeDist < 60;
      return;
    }

    if (ball.owner && ball.owner.team === p.team) {
      // A mate has it: spread out to a support spot ahead of the ball.
      var bias = (ball.x - P.x - P.w / 2) * 0.35;
      p.targetX = MC.clamp(p.homeX + bias * myTeam.attackDir * 0.4 + myTeam.attackDir * 60, P.x + 20, P.x + P.w - 20);
      p.targetY = MC.clamp(p.homeY + (ball.y - goalCenterY()) * 0.25, P.y + 20, P.y + P.h - 20);
      p.sprinting = false;
      return;
    }

    if (!ball.owner) {
      // Loose ball: the nearest outfield player of each team chases it.
      var chaser = nearestTo(world, ball.x, ball.y, mates.filter(function (m) { return m.role !== 'GK'; }));
      if (chaser === p) {
        p.targetX = ball.x; p.targetY = ball.y; p.sprinting = true;
      } else {
        p.targetX = MC.clamp(p.homeX + (ball.x - P.x - P.w / 2) * 0.2, P.x + 20, P.x + P.w - 20);
        p.targetY = p.homeY;
        p.sprinting = false;
      }
      return;
    }

    // Opponent has it: nearest presses the carrier, the rest get goal-side.
    var carrier = ball.owner;
    var presser = nearestTo(world, carrier.x, carrier.y, mates.filter(function (m) { return m.role !== 'GK'; }));
    if (presser === p) {
      p.targetX = carrier.x; p.targetY = carrier.y; p.sprinting = true;
    } else {
      p.targetX = MC.clamp((p.homeX + carrier.x) / 2, P.x + 20, P.x + P.w - 20);
      p.targetY = MC.clamp((p.homeY + carrier.y) / 2, P.y + 20, P.y + P.h - 20);
      p.sprinting = false;
    }
  }

  function stepPlayer(world, p, dt60, frame) {
    if ((frame + p.thinkAt) % 6 === 0) aiThink(world, p, frame);
    var boosted = world.nowMs < p.boostUntil;
    var speed = p.sprinting ? MC.SPRINT_SPEED : MC.WALK_SPEED;
    if (boosted) speed = MC.BOOST_SPEED;
    if (world.ball.owner === p) speed *= MC.CARRY_SPEED;
    if (p.sprinting && p.stamina > 0) {
      p.stamina = Math.max(0, p.stamina - MC.STAMINA_DRAIN * dt60);
      if (p.stamina === 0) p.sprinting = false;
    } else {
      p.stamina = Math.min(MC.STAMINA_MAX, p.stamina + MC.STAMINA_REGEN * dt60);
    }
    moveToward(p, p.targetX, p.targetY, speed, dt60);
    clampToPitch(p);
  }

  function updateBall(world, dt60) {
    var ball = world.ball;
    if (ball.owner) {
      // Dribble: the ball rides just ahead of its carrier.
      ball.x = ball.owner.x + ball.owner.faceX * 18;
      ball.y = ball.owner.y + ball.owner.faceY * 18;
      ball.vx = 0;
      ball.vy = 0;
      ball.trail.push({ x: ball.x, y: ball.y });
    } else {
      ball.x += ball.vx * dt60;
      ball.y += ball.vy * dt60;
      ball.vx *= Math.pow(MC.BALL_FRICTION, dt60);
      ball.vy *= Math.pow(MC.BALL_FRICTION, dt60);
      if (Math.abs(ball.vx) < MC.BALL_STOP) ball.vx = 0;
      if (Math.abs(ball.vy) < MC.BALL_STOP) ball.vy = 0;
      ball.trail.push({ x: ball.x, y: ball.y });
    }
    if (ball.trail.length > 14) ball.trail.shift();

    // Top and bottom walls bounce; the end lines bounce except in the mouth.
    if (ball.y < P.y + MC.BALL_RADIUS) { ball.y = P.y + MC.BALL_RADIUS; ball.vy = Math.abs(ball.vy) * 0.7; }
    if (ball.y > P.y + P.h - MC.BALL_RADIUS) { ball.y = P.y + P.h - MC.BALL_RADIUS; ball.vy = -Math.abs(ball.vy) * 0.7; }
    if (ball.x < P.x + MC.BALL_RADIUS) {
      if (ball.y > mouthTop() && ball.y < mouthBottom()) {
        goalScored(world, 'sharks', lastTouch(world));
      } else {
        ball.x = P.x + MC.BALL_RADIUS; ball.vx = Math.abs(ball.vx) * 0.7;
      }
    }
    if (ball.x > P.x + P.w - MC.BALL_RADIUS) {
      if (ball.y > mouthTop() && ball.y < mouthBottom()) {
        goalScored(world, 'foxes', lastTouch(world));
      } else {
        ball.x = P.x + P.w - MC.BALL_RADIUS; ball.vx = -Math.abs(ball.vx) * 0.7;
      }
    }
  }

  // Who last kicked the ball (for the scorers list). The shooter is tracked
  // on the ball whenever a shot or pass leaves a foot.
  function lastTouch(world) {
    return world.ball.lastKicker || null;
  }

  function updateContacts(world) {
    var ball = world.ball;
    if (ball.owner) {
      // Tackles: an opponent close to the carrier can knock the ball loose.
      var carrier = ball.owner;
      var foes = playersOf(world, opponentKey(carrier.team));
      foes.forEach(function (f) {
        if (MC.dist(f.x, f.y, carrier.x, carrier.y) < MC.TACKLE_RADIUS && world.rng() < 0.05) {
          var a = world.rng() * Math.PI * 2;
          ball.owner = null;
          ball.vx = Math.cos(a) * 5;
          ball.vy = Math.sin(a) * 5;
          ball.lastKicker = f;
        }
      });
      return;
    }
    // Free ball: a slow ball is trapped by the nearest player; a fast ball
    // is blocked (and slowed) by whoever it hits, goalies included.
    var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    world.players.forEach(function (p) {
      var d = MC.dist(p.x, p.y, ball.x, ball.y);
      if (d < MC.PLAYER_RADIUS + MC.BALL_RADIUS) {
        if (speed < 5.5 || d < MC.TRAP_RADIUS * 0.7) {
          ball.owner = p;
          ball.vx = 0; ball.vy = 0;
        } else {
          // Block / save: deflect the ball away and kill most of its pace.
          var dx = ball.x - p.x;
          var dy = ball.y - p.y;
          var len = Math.sqrt(dx * dx + dy * dy) || 1;
          ball.vx = (dx / len) * speed * 0.35 + (world.rng() - 0.5) * 3;
          ball.vy = (dy / len) * speed * 0.35 + (world.rng() - 0.5) * 3;
          ball.lastKicker = p;
          if (p.role === 'GK') {
            showBanner(world, 'SAVED!', p.name + ' keeps it out!', 1100);
            world.crowd = Math.max(world.crowd, 0.6);
          }
        }
      }
    });
  }

  function updateStar(world, dt60) {
    var star = world.star;
    if (!star.active) return;
    star.x += star.vx * dt60;
    star.y += star.vy * dt60;
    if (world.nowMs > star.until || star.x < P.x - 30 || star.x > P.x + P.w + 30) {
      star.active = false;
      return;
    }
    world.players.forEach(function (p) {
      if (MC.dist(p.x, p.y, star.x, star.y) < 22) {
        p.boostUntil = world.nowMs + MC.BOOST_SECONDS * 1000;
        star.active = false;
        showBanner(world, 'SHOOTING STAR!', p.name + ' of the ' + teamOf(world, p.team).name + ' is boosted!', 1600);
        world.crowd = Math.max(world.crowd, 0.7);
      }
    });
  }

  function update(world, input, dt, nowMs, frame) {
    world.nowMs = nowMs;
    var dt60 = dt * 60;
    if (world.banner && nowMs > world.banner.until) world.banner = null;
    world.crowd = Math.max(0, world.crowd - dt * 0.25);

    if (world.screen === 'goal' || world.screen === 'title' || world.screen === 'fulltime') {
      if (world.screen === 'goal' && nowMs >= world.freezeUntil) {
        if (world.pendingWinner) {
          var w = world.pendingWinner;
          world.pendingWinner = null;
          finishMatch(world, w);
        } else {
          resetPositions(world, world.pendingKickoff || 'foxes');
          world.screen = 'playing';
          showBanner(world, 'KICK OFF!', '', MC.KICKOFF_FREEZE_MS);
          world.freezeUntil = nowMs + MC.KICKOFF_FREEZE_MS;
        }
      }
      if (world.screen !== 'playing') { input.endFrame(); return; }
    }
    if (world.screen === 'paused') { input.endFrame(); return; }
    if (world.screen !== 'playing') { input.endFrame(); return; }
    if (nowMs < world.freezeUntil) { input.endFrame(); return; }

    // Clock.
    world.elapsed += dt;
    if (!world.extraTime) {
      world.clock = Math.max(0, MC.MATCH_SECONDS - world.elapsed);
      if (world.clock <= 0) {
        if (world.scores.foxes === world.scores.sharks && MC.GOLDEN_GOAL) {
          world.extraTime = true;
          world.etElapsed = 0;
          showBanner(world, 'GOLDEN GOAL!', 'Next goal wins the Moonlight Cup', 2000);
        } else {
          finishMatch(world, world.scores.foxes > world.scores.sharks ? 'foxes' : 'sharks');
          input.endFrame();
          return;
        }
      }
    } else {
      world.etElapsed += dt;
    }

    // Shooting star appearances.
    MC.STAR_TIMES.forEach(function (t, i) {
      if (!world.starSpawned[i] && world.elapsed >= t) spawnStar(world, i);
    });
    updateStar(world, dt60);

    // The captain: human control.
    var cap = world.captain;
    var mv = input.moveVector();
    var boosted = nowMs < cap.boostUntil;
    var speed = input.sprinting() && cap.stamina > 0 ? MC.SPRINT_SPEED : MC.WALK_SPEED;
    if (boosted) speed = MC.BOOST_SPEED;
    if (world.ball.owner === cap) speed *= MC.CARRY_SPEED;
    cap.sprinting = input.sprinting() && cap.stamina > 0;
    if (cap.sprinting) cap.stamina = Math.max(0, cap.stamina - MC.STAMINA_DRAIN * dt60);
    else cap.stamina = Math.min(MC.STAMINA_MAX, cap.stamina + MC.STAMINA_REGEN * dt60);
    if (mv.x !== 0 || mv.y !== 0) {
      cap.x += mv.x * speed * dt60;
      cap.y += mv.y * speed * dt60;
      cap.faceX = mv.x;
      cap.faceY = mv.y;
      cap.targetX = cap.x;
      cap.targetY = cap.y;
    }
    clampToPitch(cap);

    // Charging a shot, releasing it, or passing.
    if (world.ball.owner === cap) {
      if (input.shootHeld) {
        world.charging = true;
        world.charge = Math.min(1, world.charge + dt / 0.9);
      }
      if (input.shootReleased && world.charging) {
        var tx = input.mouseAiming(nowMs) ? input.mouseX : (P.x + P.w);
        var ty = input.mouseAiming(nowMs) ? input.mouseY : goalCenterY() + (world.rng() - 0.5) * 30;
        world.ball.lastKicker = cap;
        shootBall(world, cap, tx, ty, world.charge);
      }
      if (input.pressed.KeyX) {
        world.ball.lastKicker = cap;
        passBall(world, cap, input.mouseX, input.mouseY);
      }
      if (input.clicked) {
        world.ball.lastKicker = cap;
        passBall(world, cap, input.clicked.x, input.clicked.y);
      }
    } else {
      world.charging = false;
      world.charge = 0;
    }

    // Everyone else: AI.
    world.players.forEach(function (p) {
      if (p !== cap) stepPlayer(world, p, dt60, frame);
    });

    updateBall(world, dt60);
    updateContacts(world);
    input.endFrame();
  }

  // ---- queries the renderer and screens use ------------------------------

  function clockText(world) {
    if (world.extraTime) {
      var e = Math.floor(world.etElapsed);
      return 'ET ' + ('0' + Math.floor(e / 60)).slice(-2) + ':' + ('0' + (e % 60)).slice(-2);
    }
    var c = Math.max(0, Math.ceil(world.clock));
    return ('0' + Math.floor(c / 60)).slice(-2) + ':' + ('0' + (c % 60)).slice(-2);
  }

  function scoreText(world) {
    return world.scores.foxes + ' - ' + world.scores.sharks;
  }

  MC.createWorld = createWorld;
  MC.startMatch = startMatch;
  MC.updateWorld = update;
  MC.resetPositions = resetPositions;
  MC.clockText = clockText;
  MC.scoreText = scoreText;
  MC.goalCenterY = goalCenterY;
  MC.mouthTop = mouthTop;
  MC.mouthBottom = mouthBottom;
  MC.teamOf = teamOf;
  MC.opponentKey = opponentKey;
  MC.playersOf = playersOf;
  MC.goalieOf = goalieOf;
})();

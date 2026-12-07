// Moonlight Cup — everything the player sees: the night pitch, the teams,
// the ball's moonlight trail, the scoreboard, and the title / pause /
// full-time screens. Pure drawing: reads the world, never changes it.
(function () {
  'use strict';

  var MC = window.MoonlightCup;
  var P = MC.PITCH;
  var C = MC.COLORS;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(ctx, world, nowMs) {
    var grad = ctx.createLinearGradient(0, 0, 0, MC.CANVAS_H);
    grad.addColorStop(0, C.skyTop);
    grad.addColorStop(1, C.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, MC.CANVAS_W, MC.CANVAS_H);

    // Crowd dots in the two stands, seeded so the same match draws the same crowd.
    var rng = MC.makeRng(world.seed + 77);
    var crowdColors = ['#ff5a5a', '#ffd23e', '#7ec8ff', '#ffffff', '#ff9de2', '#9dff6e'];
    var bounce = world.crowd;
    var t = nowMs / 1000;
    [[0, P.y], [P.y + P.h, MC.CANVAS_H]].forEach(function (band) {
      var y0 = band[0];
      var y1 = band[1];
      ctx.fillStyle = C.stand;
      ctx.fillRect(0, y0, MC.CANVAS_W, y1 - y0);
      for (var i = 0; i < 260; i++) {
        var x = rng() * MC.CANVAS_W;
        var y = y0 + 4 + rng() * (y1 - y0 - 8);
        var jump = bounce * Math.abs(Math.sin(t * 6 + i)) * 3;
        ctx.fillStyle = crowdColors[Math.floor(rng() * crowdColors.length)];
        ctx.globalAlpha = 0.55 + rng() * 0.45;
        ctx.fillRect(x, y - jump, 3, 3);
      }
      ctx.globalAlpha = 1;
    });

    // Floodlight glow from the four corners.
    [[70, 60], [MC.CANVAS_W - 70, 60], [70, MC.CANVAS_H - 60], [MC.CANVAS_W - 70, MC.CANVAS_H - 60]].forEach(function (c) {
      var g = ctx.createRadialGradient(c[0], c[1], 10, c[0], c[1], 260);
      g.addColorStop(0, C.floodlight);
      g.addColorStop(1, 'rgba(255,244,180,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, MC.CANVAS_W, MC.CANVAS_H);
    });
  }

  function drawPitch(ctx) {
    // Striped grass.
    var stripes = 12;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? C.grassA : C.grassB;
      ctx.fillRect(P.x + (i * P.w) / stripes, P.y, P.w / stripes + 1, P.h);
    }
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.fillStyle = C.line;

    // Boundary.
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(P.x + P.w / 2, P.y);
    ctx.lineTo(P.x + P.w / 2, P.y + P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    [[P.x, 1], [P.x + P.w, -1]].forEach(function (side) {
      var x0 = side[0];
      var dir = side[1];
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), P.y + P.h / 2 - 105, 150, 210);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), P.y + P.h / 2 - 58, 62, 116);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(x0 + dir * 105, P.y + P.h / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    // Corner arcs.
    [[P.x, P.y, 0], [P.x + P.w, P.y, Math.PI / 2], [P.x + P.w, P.y + P.h, Math.PI], [P.x, P.y + P.h, -Math.PI / 2]].forEach(function (c) {
      ctx.beginPath();
      ctx.arc(c[0], c[1], 12, c[2], c[2] + Math.PI / 2);
      ctx.stroke();
    });
  }

  function drawGoals(ctx) {
    var cy = MC.goalCenterY();
    var top = MC.mouthTop();
    var bottom = MC.mouthBottom();
    [[P.x, -1], [P.x + P.w, 1]].forEach(function (side) {
      var x0 = side[0];
      var dir = side[1];
      // Net box.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(x0, x0 + dir * MC.GOAL_DEPTH), top, MC.GOAL_DEPTH, bottom - top);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(Math.min(x0, x0 + dir * MC.GOAL_DEPTH), top, MC.GOAL_DEPTH, bottom - top);
      // Net mesh.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (var gx = 0; gx <= MC.GOAL_DEPTH; gx += 5) {
        ctx.beginPath();
        ctx.moveTo(x0 + dir * gx, top);
        ctx.lineTo(x0 + dir * gx, bottom);
        ctx.stroke();
      }
      for (var gy = top; gy <= bottom; gy += 8) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x0, x0 + dir * MC.GOAL_DEPTH), gy);
        ctx.lineTo(Math.max(x0, x0 + dir * MC.GOAL_DEPTH), gy);
        ctx.stroke();
      }
      // Goal posts.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x0, top, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x0, bottom, 4, 0, Math.PI * 2); ctx.fill();
    });
  }

  function drawStar(ctx, world) {
    var star = world.star;
    if (!star.active) return;
    var g = ctx.createRadialGradient(star.x, star.y, 2, star.x, star.y, 34);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,214,64,0.55)');
    g.addColorStop(1, 'rgba(255,214,64,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 34, 0, Math.PI * 2);
    ctx.fill();
    // Streak tail.
    ctx.strokeStyle = 'rgba(255,240,170,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(star.x, star.y);
    ctx.lineTo(star.x - star.vx * 9, star.y - star.vy * 9);
    ctx.stroke();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath();
    ctx.arc(star.x, star.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6c9';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 4;
    ctx.fillText('SHOOTING STAR', star.x, star.y - 16);
    ctx.shadowBlur = 0;
  }

  function drawBall(ctx, world, nowMs) {
    var ball = world.ball;
    // Moonlight trail.
    ball.trail.forEach(function (pt, i) {
      var a = (i / ball.trail.length) * 0.35;
      ctx.fillStyle = 'rgba(190,220,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3 + (i / ball.trail.length) * 5, 0, Math.PI * 2);
      ctx.fill();
    });
    // Shadow and ball.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 4, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, MC.BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222233';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222233';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5, ball.y - 3, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, ball.y - 3, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x, ball.y + 5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayers(ctx, world, nowMs) {
    world.players.forEach(function (p) {
      var team = MC.teamOf(world, p.team);
      var boosted = nowMs < p.boostUntil;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 4, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Boost glow.
      if (boosted) {
        var g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 26);
        g.addColorStop(0, 'rgba(255,214,64,0.55)');
        g.addColorStop(1, 'rgba(255,214,64,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      // Shirt.
      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, MC.PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.faceX * 10, p.y + p.faceY * 10);
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);
      // Captain marker: gold ring + arrow, so the player always finds themselves.
      if (p.captain && p.team === 'foxes') {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, MC.PLAYER_RADIUS + 4, 0, Math.PI * 2);
        ctx.stroke();
        var bob = Math.sin(nowMs / 240) * 3;
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - MC.PLAYER_RADIUS - 12 + bob);
        ctx.lineTo(p.x - 6, p.y - MC.PLAYER_RADIUS - 20 + bob);
        ctx.lineTo(p.x + 6, p.y - MC.PLAYER_RADIUS - 20 + bob);
        ctx.closePath();
        ctx.fill();
      }
      // Name tag for the ball carrier.
      if (world.ball.owner === p) {
        ctx.fillStyle = 'rgba(8,12,34,0.85)';
        var label = p.name;
        var w = ctx.measureText(label).width + 12;
        roundRect(ctx, p.x - w / 2, p.y + MC.PLAYER_RADIUS + 6, w, 16, 7);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(label, p.x, p.y + MC.PLAYER_RADIUS + 14.5);
      }
    });
  }

  function drawScoreboard(ctx, world) {
    var cx = MC.CANVAS_W / 2;
    var w = 470;
    var h = 34;
    var x = cx - w / 2;
    var y = 5;
    ctx.fillStyle = C.boardBg;
    roundRect(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = C.boardEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = MC.TEAMS.foxes.trim;
    ctx.fillText('EMBER FOXES', x + 82, y + h / 2 + 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(MC.scoreText(world), cx, y + h / 2 + 0.5);
    ctx.fillStyle = MC.TEAMS.sharks.trim;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('TIDE SHARKS', x + w - 82, y + h / 2 + 0.5);
    // Clock pill, to the right of the board.
    var cw = 86;
    ctx.fillStyle = world.extraTime ? '#7a1f1f' : C.boardBg;
    roundRect(ctx, x + w + 8, y, cw, h, 9);
    ctx.fill();
    ctx.strokeStyle = world.extraTime ? '#ff8080' : C.boardEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(MC.clockText(world), x + w + 8 + cw / 2, y + h / 2 + 0.5);
    // Half label under the board, on its own dark pill so it reads over grass.
    var half = world.extraTime ? 'GOLDEN GOAL' : (world.elapsed < MC.MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF');
    var halfText = 'MOONLIGHT CUP  •  ' + half;
    ctx.font = 'bold 10px sans-serif';
    var halfW = ctx.measureText(halfText).width + 16;
    ctx.fillStyle = 'rgba(8,12,34,0.85)';
    roundRect(ctx, cx - halfW / 2, y + h + 3, halfW, 15, 7);
    ctx.fill();
    ctx.fillStyle = C.muted;
    ctx.fillText(halfText, cx, y + h + 11);
  }

  function drawChargeBar(ctx, world) {
    if (!world.charging) return;
    var cap = world.captain;
    var w = 54;
    var x = cap.x - w / 2;
    var y = cap.y - MC.PLAYER_RADIUS - 34;
    ctx.fillStyle = 'rgba(8,12,34,0.85)';
    roundRect(ctx, x - 2, y - 2, w + 4, 10, 5);
    ctx.fill();
    ctx.fillStyle = world.charge > 0.75 ? '#ff5a3c' : world.charge > 0.4 ? '#ffd23e' : '#7ec8ff';
    roundRect(ctx, x, y, w * world.charge, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', cap.x, y - 6);
  }

  function drawStamina(ctx, world) {
    var cap = world.captain;
    var x = 14;
    var y = MC.CANVAS_H - 22;
    ctx.fillStyle = 'rgba(8,12,34,0.8)';
    roundRect(ctx, x - 4, y - 4, 148, 16, 7);
    ctx.fill();
    ctx.fillStyle = cap.stamina > 30 ? '#7ec8ff' : '#ff8080';
    roundRect(ctx, x, y, 110 * (cap.stamina / MC.STAMINA_MAX), 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT', x + 116, y + 4.5);
  }

  function drawControlsHint(ctx) {
    ctx.fillStyle = 'rgba(8,12,34,0.8)';
    roundRect(ctx, MC.CANVAS_W - 344, MC.CANVAS_H - 22, 330, 16, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move  •  SPACE hold to shoot  •  X / click pass  •  SHIFT sprint  •  P pause', MC.CANVAS_W - 179, MC.CANVAS_H - 13.5);
  }

  function drawBanner(ctx, world) {
    var b = world.banner;
    if (!b) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8,12,34,0.55)';
    ctx.fillRect(0, P.y + P.h / 2 - 52, MC.CANVAS_W, 104);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(b.text, MC.CANVAS_W / 2, P.y + P.h / 2 - 14);
    ctx.shadowBlur = 0;
    if (b.sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(b.sub, MC.CANVAS_W / 2, P.y + P.h / 2 + 26);
    }
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,12,34,0.94)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = C.boardEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(5,8,24,0.62)';
    ctx.fillRect(0, 0, MC.CANVAS_W, MC.CANVAS_H);
    var w = 660;
    var h = 330;
    var x = (MC.CANVAS_W - w) / 2;
    var y = (MC.CANVAS_H - h) / 2 - 8;
    panel(ctx, x, y, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText('MOONLIGHT CUP', MC.CANVAS_W / 2, y + 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('5-a-side street soccer under the floodlights', MC.CANVAS_W / 2, y + 76);
    ctx.fillStyle = MC.TEAMS.foxes.trim;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER FOXES  (you — captain Ash #9)', MC.CANVAS_W / 2 - 178, y + 104);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('vs', MC.CANVAS_W / 2 + 8, y + 104);
    ctx.fillStyle = MC.TEAMS.sharks.trim;
    ctx.fillText('TIDE SHARKS', MC.CANVAS_W / 2 + 108, y + 104);
    ctx.fillStyle = C.muted;
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    MC.HELP_LINES.forEach(function (line, i) {
      ctx.fillText('•  ' + line, x + 34, y + 136 + i * 20);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 19px sans-serif';
    var blink = Math.floor(Date.now() / 600) % 2 === 0;
    if (blink) ctx.fillText('Press ENTER to kick off', MC.CANVAS_W / 2, y + h - 30);
  }

  function drawPaused(ctx) {
    ctx.fillStyle = 'rgba(5,8,24,0.6)';
    ctx.fillRect(0, 0, MC.CANVAS_W, MC.CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('PAUSED', MC.CANVAS_W / 2, MC.CANVAS_H / 2 - 12);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = C.muted;
    ctx.fillText('Press P to resume  •  Enter to restart the match', MC.CANVAS_W / 2, MC.CANVAS_H / 2 + 24);
  }

  function drawFullTime(ctx, world) {
    ctx.fillStyle = 'rgba(5,8,24,0.66)';
    ctx.fillRect(0, 0, MC.CANVAS_W, MC.CANVAS_H);
    var w = 620;
    var h = 320;
    var x = (MC.CANVAS_W - w) / 2;
    var y = (MC.CANVAS_H - h) / 2;
    panel(ctx, x, y, w, h);
    var winner = world.winner ? MC.teamOf(world, world.winner) : null;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.muted;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('FULL TIME  •  MOONLIGHT CUP', MC.CANVAS_W / 2, y + 28);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(winner ? winner.name + ' WIN!' : 'DRAW', MC.CANVAS_W / 2, y + 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(MC.scoreText(world), MC.CANVAS_W / 2, y + 122);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = MC.TEAMS.foxes.trim;
    ctx.fillText('EMBER FOXES', MC.CANVAS_W / 2 - 150, y + 122);
    ctx.fillStyle = MC.TEAMS.sharks.trim;
    ctx.fillText('TIDE SHARKS', MC.CANVAS_W / 2 + 150, y + 122);
    // Scorers.
    ctx.fillStyle = C.muted;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('SCORERS', MC.CANVAS_W / 2, y + 164);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#ffffff';
    if (world.scorers.length === 0) {
      ctx.fillText('No goals — a goalless night under the moon.', MC.CANVAS_W / 2, y + 190);
    } else {
      world.scorers.forEach(function (s, i) {
        var team = MC.teamOf(world, s.team);
        ctx.fillStyle = team.color;
        ctx.fillText(s.minute + '  ' + s.name + '  (' + team.short + ')', MC.CANVAS_W / 2, y + 190 + i * 22);
      });
    }
    var lastLine = y + 190 + Math.max(1, world.scorers.length) * 22;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 17px sans-serif';
    if (Math.floor(Date.now() / 600) % 2 === 0) ctx.fillText('Press ENTER to play again', MC.CANVAS_W / 2, Math.min(lastLine + 14, y + h - 22));
  }

  function render(ctx, world, input, nowMs) {
    drawStands(ctx, world, nowMs);
    drawPitch(ctx);
    drawGoals(ctx);
    drawStar(ctx, world);
    drawPlayers(ctx, world, nowMs);
    drawBall(ctx, world, nowMs);
    drawScoreboard(ctx, world);
    if (world.screen === 'playing' || world.screen === 'goal') {
      drawChargeBar(ctx, world);
      drawStamina(ctx, world);
      drawControlsHint(ctx);
    }
    drawBanner(ctx, world);
    if (world.screen === 'title') drawTitle(ctx, world);
    if (world.screen === 'paused') drawPaused(ctx);
    if (world.screen === 'fulltime') drawFullTime(ctx, world);
  }

  MC.render = render;
})();

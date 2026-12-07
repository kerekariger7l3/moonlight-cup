// Moonlight Cup — the game's rules and state, with no drawing and no browser
// in it: the pitch, the players and their AI, ball physics, goals, the match
// clock, golden goal and the shooting star. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the small scorers list and particle pool.

import {
  AI,
  BALL,
  CELEBRATION_SECONDS,
  GOAL_CENTRE_Y,
  GOAL_HALF,
  KICKOFF_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STAR,
  STEP,
  TEAMS,
  WIN_GOALS,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_SAVE = 2;
export const EVENT_OVER = 4;
export const EVENT_STAR = 8;
export const EVENT_KICKOFF = 16;

const TRAIL_LENGTH = 12;
const MAX_PARTICLES = 90;

/** Formation spots as fractions of the pitch, for a team attacking right. */
const FORMATION = [
  { x: 0.045, y: 0.5 }, // goalie
  { x: 0.24, y: 0.26 }, // defender
  { x: 0.24, y: 0.74 }, // defender
  { x: 0.46, y: 0.3 }, // forward
  { x: 0.46, y: 0.7 }, // captain
];

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) {
      const spec = TEAMS[team].players[index];
      const attack = TEAMS[team].attack;
      const spot = FORMATION[index];
      const fx = attack === 1 ? spot.x : 1 - spot.x;
      players.push({
        team,
        index,
        name: spec.name,
        number: spec.number,
        role: spec.role,
        isCaptain: spec.role === 'captain',
        isHuman: team === 0 && spec.role === 'captain',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fx: attack,
        fy: 0,
        homeX: PITCH.x + fx * PITCH.width,
        homeY: PITCH.y + spot.y * PITCH.height,
        boost: 0,
        kickCd: 0,
        stealCd: 0,
        speed: spec.role === 'goalie' ? PLAYER.goalieSpeed : spec.role === 'captain' ? PLAYER.captainSpeed : PLAYER.speed,
      });
    }
  }

  const ball = { x: 0, y: 0, vx: 0, vy: 0, holder: null, lastKicker: null, holdTime: 0, noPickup: 0, trail: [] };
  for (let index = 0; index < TRAIL_LENGTH; index += 1) ball.trail.push({ x: 0, y: 0 });
  const particles = [];
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, kind: 0 });
  }

  const state = {
    players,
    ball,
    particles,
    score: [0, 0],
    scorers: [],
    timeLeft: MATCH_SECONDS,
    elapsed: 0,
    phase: 'kickoff',
    phaseTimer: KICKOFF_SECONDS,
    winner: -1,
    goldenGoal: false,
    kickoffTeam: 0,
    star: { active: false, x: 0, y: 0, vx: 0, vy: 0, spawned: [false, false] },
    starCaught: null,
    banner: null,
    lastScorer: null,
  };

  /** Who held the ball on the previous step, so a new holder's hold time restarts. */
  let prevHolder = null;

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function burst(x, y, count, kind, speed) {
    for (let index = 0; index < count; index += 1) {
      const p = freeParticle();
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.life = 0.5 + random() * 0.5;
      p.max = p.life;
      p.kind = kind;
    }
  }

  function setBanner(text, sub, seconds) {
    state.banner = { text, sub, t: seconds, max: seconds };
  }

  function goalX(team) {
    // The x of the goal the team attacks.
    return TEAMS[team].attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  }

  function ownGoalX(team) {
    return TEAMS[team].attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
  }

  function placeFormation() {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.fx = TEAMS[p.team].attack;
      p.fy = 0;
      p.boost = 0;
      p.kickCd = 0;
      p.stealCd = 0;
    }
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = GOAL_CENTRE_Y;
    ball.vx = 0;
    ball.vy = 0;
    ball.holder = null;
    ball.lastKicker = null;
    ball.holdTime = 0;
    for (const t of ball.trail) {
      t.x = ball.x;
      t.y = ball.y;
    }
  }

  function startKickoff(team) {
    state.kickoffTeam = team;
    placeFormation();
    // The kicking team's captain starts beside the ball.
    const kicker = players.find((p) => p.team === team && p.isCaptain);
    kicker.x = ball.x - TEAMS[team].attack * 26;
    kicker.y = ball.y;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_SECONDS;
    setBanner('KICK OFF', `${TEAMS[team].name} to start`, KICKOFF_SECONDS);
  }

  function reset() {
    state.score = [0, 0];
    state.scorers = [];
    state.timeLeft = MATCH_SECONDS;
    state.elapsed = 0;
    state.winner = -1;
    state.goldenGoal = false;
    state.star.active = false;
    state.star.spawned = [false, false];
    state.starCaught = null;
    state.banner = null;
    state.lastScorer = null;
    for (const p of particles) p.active = false;
    startKickoff(0);
  }

  function endMatch(winner) {
    state.phase = 'over';
    state.phaseTimer = 0;
    state.winner = winner;
    const name = winner < 0 ? 'A draw under the moonlight' : `${TEAMS[winner].name} lift the Moonlight Cup!`;
    setBanner('FULL TIME', name, 999);
  }

  function concedeGoal(team) {
    state.score[team] += 1;
    const scorer = ball.lastKicker;
    state.lastScorer = scorer;
    state.scorers.push({ name: scorer ? scorer.name : 'Own goal', team, at: state.elapsed });
    burst(ball.x, ball.y, 26, 1, 260);
    setBanner('GOAL!', `${TEAMS[team].name} — ${scorer ? scorer.name : 'own goal'} scores`, CELEBRATION_SECONDS);
    state.phase = 'celebrate';
    state.phaseTimer = CELEBRATION_SECONDS;
  }

  function finishCelebration() {
    const foxes = state.score[0];
    const sharks = state.score[1];
    if (state.goldenGoal) {
      endMatch(foxes > sharks ? 0 : 1);
      return;
    }
    if (foxes >= WIN_GOALS || sharks >= WIN_GOALS) {
      endMatch(foxes > sharks ? 0 : 1);
      return;
    }
    if (state.timeLeft <= 0) {
      if (foxes !== sharks) endMatch(foxes > sharks ? 0 : 1);
      else {
        state.goldenGoal = true;
        startKickoff(state.lastScorer ? 1 - state.lastScorer.team : 0);
        setBanner('GOLDEN GOAL', 'Next goal wins the Cup', 2.5);
      }
      return;
    }
    // The team that conceded kicks off.
    startKickoff(state.lastScorer ? 1 - state.lastScorer.team : 0);
  }

  /** Steer a player towards a target point at up to `speed`. */
  function steer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    const want = dist > 4 ? speed : 0;
    const tvx = dist > 0.01 ? (dx / dist) * want : 0;
    const tvy = dist > 0.01 ? (dy / dist) * want : 0;
    const accel = PLAYER.accel * dt;
    p.vx += clamp(tvx - p.vx, -accel, accel);
    p.vy += clamp(tvy - p.vy, -accel, accel);
    if (Math.hypot(p.vx, p.vy) > 4) {
      p.fx = p.vx / Math.hypot(p.vx, p.vy);
      p.fy = p.vy / Math.hypot(p.vx, p.vy);
    }
  }

  function movePlayer(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    p.y = clamp(p.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  }

  function separatePlayers() {
    for (let a = 0; a < players.length; a += 1) {
      for (let b = a + 1; b < players.length; b += 1) {
        const pa = players[a];
        const pb = players[b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 + 1;
        if (dist > 0.01 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          pa.x -= nx * push;
          pa.y -= ny * push;
          pb.x += nx * push;
          pb.y += ny * push;
        }
      }
    }
  }

  function nearestOpponentOf(p) {
    let best = null;
    let bestDist = Infinity;
    for (const other of players) {
      if (other.team === p.team) continue;
      const d = distance(p.x, p.y, other.x, other.y);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return { player: best, dist: bestDist };
  }

  function nearestTeammateTo(p, x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const other of players) {
      if (other.team !== p.team || other === p) continue;
      const d = distance(other.x, other.y, x, y);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  /** The most open teammate to pass to: forward progress plus room from markers. */
  function bestPassTarget(holder) {
    const attackDir = TEAMS[holder.team].attack;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== holder.team || mate === holder) continue;
      const forward = (mate.x - holder.x) * attackDir;
      const marker = nearestOpponentOf(mate).dist;
      const score = forward * 0.7 + Math.min(marker, 200);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function kickBall(from, tx, ty, speed) {
    const dx = tx - from.x;
    const dy = ty - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    const boostMul = from.boost > 0 ? STAR.shotMul : 1;
    const v = Math.min(speed * boostMul, BALL.maxSpeed);
    ball.holder = null;
    ball.lastKicker = from;
    ball.vx = (dx / dist) * v;
    ball.vy = (dy / dist) * v;
    ball.x = from.x + (dx / dist) * (PLAYER.radius + BALL.radius + 2);
    ball.y = from.y + (dy / dist) * (PLAYER.radius + BALL.radius + 2);
    ball.noPickup = 0.3;
    from.kickCd = PLAYER.kickCooldown;
    burst(ball.x, ball.y, 6, 0, 120);
  }

  function shootBall(shooter, power) {
    const gx = goalX(shooter.team);
    const aimY = GOAL_CENTRE_Y + shooter.fy * GOAL_HALF * 0.7;
    const speed = BALL.shotMin + power * (BALL.shotMax - BALL.shotMin);
    kickBall(shooter, gx, aimY, speed);
  }

  function passBall(passer, target) {
    if (target === null) return;
    const tx = target.x + target.vx * 0.25;
    const ty = target.y + target.vy * 0.25;
    kickBall(passer, tx, ty, BALL.passSpeed);
  }

  function goalieTarget(g) {
    const gx = ownGoalX(g.team);
    const lineX = gx === PITCH.x ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
    const ballComing = ball.holder === null && Math.hypot(ball.vx, ball.vy) > 240;
    const towardsGoal =
      (TEAMS[g.team].attack === 1 && ball.vx < 0) || (TEAMS[g.team].attack === -1 && ball.vx > 0);
    const ballNear = distance(ball.x, ball.y, gx, GOAL_CENTRE_Y) < 130;
    if (ballComing && towardsGoal && ballNear) {
      // Dive at the ball's path — fast, but the keeper cannot cover everything.
      return { x: ball.x, y: ball.y, speed: g.speed * 1.4 };
    }
    // The keeper shades towards the ball but never perfectly: they sit part
    // way between the ball's line and the centre, so the far corner stays open.
    const shadeY = ball.y * 0.65 + GOAL_CENTRE_Y * 0.35;
    return {
      x: lineX,
      y: clamp(shadeY, GOAL_CENTRE_Y - GOAL_HALF - 18, GOAL_CENTRE_Y + GOAL_HALF + 18),
      speed: g.speed,
    };
  }

  function aiThink(p, dt) {
    const holder = ball.holder;
    const myTeamHasIt = holder !== null && holder.team === p.team;
    const speed = p.speed * (p.boost > 0 ? STAR.speedMul : 1);
    if (p.role === 'goalie') {
      // A goalie who has gathered the ball does not stand on it: after a
      // short hold they play it upfield to a teammate.
      if (holder === p) {
        if (ball.holdTime > 0.6) {
          const target = bestPassTarget(p);
          if (target !== null) passBall(p, target);
          else kickBall(p, PITCH.x + PITCH.width / 2, GOAL_CENTRE_Y, BALL.passSpeed);
        }
        return;
      }
      const target = goalieTarget(p);
      steer(p, target.x, target.y, target.speed, dt);
      return;
    }
    if (holder === p) {
      // I have the ball: dribble at the goal, shoot in range, pass when pressed.
      const gx = goalX(p.team);
      const goalDist = distance(p.x, p.y, gx, GOAL_CENTRE_Y);
      const marker = nearestOpponentOf(p);
      if (goalDist < AI.shootRange) {
        const gy = GOAL_CENTRE_Y + (p.y > GOAL_CENTRE_Y ? -1 : 1) * GOAL_HALF * 0.8;
        kickBall(p, gx, gy, BALL.shotMin + (0.55 + random() * 0.35) * (BALL.shotMax - BALL.shotMin));
        return;
      }
      // Pressed, but only after a short hold: the carrier gets a chance to
      // dribble away first, so possession actually moves up the pitch.
      if (marker.dist < AI.pressureRange && ball.holdTime > 1.0) {
        passBall(p, bestPassTarget(p));
        return;
      }
      steer(p, gx, GOAL_CENTRE_Y + (p.y - GOAL_CENTRE_Y) * 0.4, speed * PLAYER.dribbleSlow, dt);
      return;
    }
    if (myTeamHasIt) {
      // Support: spread upfield of the ball, on my side of the pitch.
      const attackDir = TEAMS[p.team].attack;
      const tx = clamp(p.homeX + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.35, PITCH.x + 60, PITCH.x + PITCH.width - 60);
      const ty = clamp(p.homeY + (ball.y - GOAL_CENTRE_Y) * 0.3, PITCH.y + 40, PITCH.y + PITCH.height - 40);
      const ahead = (tx - holder.x) * attackDir > -40 ? tx : holder.x + attackDir * 90;
      steer(p, ahead, ty, speed, dt);
      return;
    }
    if (holder !== null) {
      // Defend: the closest outfielder presses the carrier, the rest go goalside.
      let rank = 0;
      for (const mate of players) {
        if (mate.team !== p.team || mate.role === 'goalie' || mate === p) continue;
        if (distance(mate.x, mate.y, holder.x, holder.y) < distance(p.x, p.y, holder.x, holder.y)) rank += 1;
      }
      if (rank < 1) {
        steer(p, holder.x, holder.y, speed, dt);
      } else {
        const gx = ownGoalX(p.team);
        steer(p, gx + TEAMS[p.team].attack * 160, clamp(holder.y, PITCH.y + 60, PITCH.y + PITCH.height - 60), speed, dt);
      }
      return;
    }
    // Loose ball: the closest outfielder of each team chases where the ball
    // is going, not where it is, so a rolling ball can be caught.
    let closest = true;
    for (const mate of players) {
      if (mate.team !== p.team || mate.role === 'goalie') continue;
      if (distance(mate.x, mate.y, ball.x, ball.y) < distance(p.x, p.y, ball.x, ball.y)) {
        closest = false;
        break;
      }
    }
    if (closest) {
      const reach = clamp(distance(p.x, p.y, ball.x, ball.y) / speed, 0, 0.8);
      steer(p, ball.x + ball.vx * reach, ball.y + ball.vy * reach, speed, dt);
    } else steer(p, p.homeX, p.homeY, speed * 0.8, dt);
  }

  function updateBall(dt) {
    if (ball.holder !== null) {
      const h = ball.holder;
      ball.x = h.x + h.fx * (PLAYER.radius + BALL.radius + 1);
      ball.y = h.y + h.fy * (PLAYER.radius + BALL.radius + 1);
      ball.vx = h.vx;
      ball.vy = h.vy;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-BALL.damping * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < BALL.restSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
    if (ball.noPickup > 0) ball.noPickup -= dt;

    // Goals: past the line inside the mouth, and only while play is live —
    // during a celebration the ball is already in the net and must not score twice.
    // Anywhere else the boards bounce it back.
    const inMouth = Math.abs(ball.y - GOAL_CENTRE_Y) < GOAL_HALF;
    if (ball.x - BALL.radius < PITCH.x) {
      if (inMouth && ball.x < PITCH.x && state.phase === 'play') {
        concedeGoal(1);
        return;
      }
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.7;
    } else if (ball.x + BALL.radius > PITCH.x + PITCH.width) {
      if (inMouth && ball.x > PITCH.x + PITCH.width && state.phase === 'play') {
        concedeGoal(0);
        return;
      }
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.7;
    } else if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.7;
    }
  }

  /** A loose ball is picked up, or bounced off a player when it is travelling too fast to hold. */
  function updatePickups() {
    let events = 0;
    if (ball.holder !== null || ball.noPickup > 0 || state.phase !== 'play') return events;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of players) {
      if (p.kickCd > 0) continue;
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d > PLAYER.pickup + BALL.radius) continue;
      if (speed > 520) {
        // Too hot to hold: deflect it, and a goalie stopping a shot is a save.
        const nx = (ball.x - p.x) / (d || 1);
        const ny = (ball.y - p.y) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.55 + (random() - 0.5) * 120;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.55 + (random() - 0.5) * 120;
        ball.noPickup = 0.25;
        burst(ball.x, ball.y, 8, 0, 140);
        if (p.role === 'goalie') {
          events |= EVENT_SAVE;
          setBanner('WHAT A SAVE!', `${p.name} keeps it out`, 1.4);
        }
        return events;
      }
      const wasHeadingAtGoal =
        (TEAMS[p.team].attack === 1 && ball.vx < -300) || (TEAMS[p.team].attack === -1 && ball.vx > 300);
      ball.holder = p;
      ball.vx = 0;
      ball.vy = 0;
      if (p.role === 'goalie' && speed > 300 && wasHeadingAtGoal) {
        events |= EVENT_SAVE;
        setBanner('WHAT A SAVE!', `${p.name} gathers it safely`, 1.4);
      }
      return events;
    }
    return events;
  }

  /** Markers steal the ball from the carrier. */
  function updateSteals(dt) {
    const holder = ball.holder;
    if (holder === null || state.phase !== 'play') return;
    for (const p of players) {
      if (p.team === holder.team || p.stealCd > 0) continue;
      if (distance(p.x, p.y, holder.x, holder.y) > PLAYER.radius * 2 + 4) continue;
      p.stealCd = AI.stealCooldown;
      if (random() < AI.stealChance) {
        ball.holder = p;
        ball.noPickup = 0;
        holder.kickCd = 0.3;
        burst(holder.x, holder.y, 8, 0, 130);
      }
    }
  }

  function updateStar(dt) {
    for (let index = 0; index < STAR.spawnAt.length; index += 1) {
      if (!state.star.spawned[index] && state.elapsed >= STAR.spawnAt[index] && state.phase === 'play') {
        state.star.spawned[index] = true;
        state.star.active = true;
        const fromLeft = random() < 0.5;
        state.star.x = fromLeft ? PITCH.x - 40 : PITCH.x + PITCH.width + 40;
        state.star.y = PITCH.y + 60 + random() * (PITCH.height - 120);
        state.star.vx = (fromLeft ? 1 : -1) * STAR.speed;
        state.star.vy = (random() - 0.5) * 90;
        setBanner('A SHOOTING STAR!', 'First to touch it gets a 10-second boost', 2.2);
      }
    }
    if (!state.star.active) return;
    state.star.x += state.star.vx * dt;
    state.star.y += state.star.vy * dt;
    if (state.star.x < PITCH.x - 80 || state.star.x > PITCH.x + PITCH.width + 80) {
      state.star.active = false;
      return;
    }
    for (const p of players) {
      if (distance(p.x, p.y, state.star.x, state.star.y) < STAR.catchRadius) {
        p.boost = STAR.boostSeconds;
        state.star.active = false;
        burst(p.x, p.y, 22, 2, 220);
        setBanner('SHOOTING STAR!', `${p.name} is boosted — faster and harder shots`, 2.2);
        state.starCaught = p;
        return;
      }
    }
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.5 * dt);
      p.vy *= Math.exp(-1.5 * dt);
    }
  }

  function updateTrail() {
    const trail = ball.trail;
    for (let index = trail.length - 1; index > 0; index -= 1) {
      trail[index].x = trail[index - 1].x;
      trail[index].y = trail[index - 1].y;
    }
    trail[0].x = ball.x;
    trail[0].y = ball.y;
  }

  /**
   * One fixed step. `input` is { mx, my, shoot } for the human captain, or
   * null on the title screen. `attract` runs the title backdrop: players drift
   * to formation, the ball sits at the centre, the clock never runs.
   */
  function step(dt, input, attract) {
    let events = 0;
    if (state.banner !== null) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    updateParticles(dt);

    if (attract) {
      for (const p of players) {
        steer(p, p.homeX, p.homeY, p.speed * 0.5, dt);
        movePlayer(p, dt);
      }
      separatePlayers();
      ball.x = PITCH.x + PITCH.width / 2;
      ball.y = GOAL_CENTRE_Y;
      updateTrail();
      return events;
    }

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      updateTrail();
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        state.banner = null;
        events |= EVENT_KICKOFF;
      }
      return events;
    }

    if (state.phase === 'celebrate') {
      updateBall(dt);
      updateTrail();
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) finishCelebration();
      return events;
    }

    if (state.phase === 'over') return events;

    // Playing.
    state.elapsed += dt;
    if (state.goldenGoal && state.elapsed > MATCH_SECONDS + 60) {
      // A golden goal that nobody takes is a draw, not an endless night.
      endMatch(-1);
      return EVENT_OVER;
    }
    if (!state.goldenGoal) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        if (state.score[0] !== state.score[1]) {
          endMatch(state.score[0] > state.score[1] ? 0 : 1);
          return EVENT_OVER;
        }
        state.goldenGoal = true;
        setBanner('GOLDEN GOAL', 'Next goal wins the Cup', 2.5);
      }
    }

    updateStar(dt);
    const starCaught = state.starCaught;
    if (starCaught) {
      state.starCaught = null;
      events |= EVENT_STAR;
    }

    const captain = players.find((p) => p.isHuman);
    for (const p of players) {
      if (p.boost > 0) p.boost -= dt;
      if (p.kickCd > 0) p.kickCd -= dt;
      if (p.stealCd > 0) p.stealCd -= dt;
    }
    if (ball.holder !== prevHolder) {
      ball.holdTime = 0;
      prevHolder = ball.holder;
    }
    if (ball.holder !== null) ball.holdTime += dt;
    else ball.holdTime = 0;

    // The human captain.
    if (input !== null && captain !== undefined) {
      const speed = captain.speed * (captain.boost > 0 ? STAR.speedMul : 1) * (ball.holder === captain ? PLAYER.dribbleSlow : 1);
      const tvx = input.mx * speed;
      const tvy = input.my * speed;
      const accel = PLAYER.accel * dt;
      captain.vx += clamp(tvx - captain.vx, -accel, accel);
      captain.vy += clamp(tvy - captain.vy, -accel, accel);
      if (Math.hypot(captain.vx, captain.vy) > 4) {
        captain.fx = captain.vx / Math.hypot(captain.vx, captain.vy);
        captain.fy = captain.vy / Math.hypot(captain.vx, captain.vy);
      }
      if (input.shoot !== null && ball.holder === captain) {
        if (input.shoot.pass === true) passBall(captain, bestPassTarget(captain));
        else shootBall(captain, input.shoot.power);
      } else if (input.shoot !== null && input.shoot.passTo && ball.holder === captain) {
        passBall(captain, nearestTeammateTo(captain, input.shoot.passTo.x, input.shoot.passTo.y));
      }
    }

    for (const p of players) {
      if (p.isHuman) continue;
      aiThink(p, dt);
    }
    for (const p of players) movePlayer(p, dt);
    separatePlayers();
    updateBall(dt);
    if (state.phase === 'celebrate') return events | EVENT_GOAL;
    updateTrail();
    events |= updatePickups();
    updateSteals(dt);
    return events;
  }

  reset();
  return { state, reset, step, startKickoff };
}

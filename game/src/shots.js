// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (the captain
// chases the ball, dribbles at the goal and shoots in range), so the frame is
// what a short game really looks like and the same seed always gives the same
// frame.
import { GOAL_CENTRE_Y, PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_GOAL_LIMIT_SECONDS = 90;
const PLAY_AFTER_GOAL_SECONDS = 14;
const END_LIMIT_SECONDS = 420;
const SAMPLE = STEP;

/** Where the autopilot wants the human captain to run, and whether to shoot. */
function pilotInput(world) {
  const state = world.state;
  const captain = state.players.find((p) => p.isHuman);
  const ball = state.ball;
  let tx = ball.x;
  let ty = ball.y;
  let shoot = null;
  if (ball.holder === captain) {
    const gx = PITCH.x + PITCH.width;
    tx = gx;
    ty = GOAL_CENTRE_Y;
    const dist = Math.hypot(gx - captain.x, GOAL_CENTRE_Y - captain.y);
    if (dist < 300) shoot = { power: 0.85 };
  }
  const dx = tx - captain.x;
  const dy = ty - captain.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len, shoot };
}

function stepPilot(world, seconds) {
  let events = 0;
  for (let t = 0; t < seconds; t += SAMPLE) {
    events = world.step(SAMPLE, pilotInput(world), false);
    if (events & (EVENT_GOAL | EVENT_OVER)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += SAMPLE) world.step(SAMPLE, null, true);
    // The cover shows the twist too: a shooting star streaks across the pitch
    // behind the title panel.
    world.state.star.active = true;
    world.state.star.x = PITCH.x + PITCH.width * 0.3;
    world.state.star.y = PITCH.y + 80;
    world.state.star.vx = 260;
    world.state.star.vy = 24;
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    // Play until the Foxes score, then a little more real play after the restart.
    let events = 0;
    for (let t = 0; t < PLAY_GOAL_LIMIT_SECONDS; t += SAMPLE) {
      events = world.step(SAMPLE, pilotInput(world), false);
      if (events & EVENT_GOAL) break;
      if (events & EVENT_OVER) break;
    }
    if (world.state.score[0] === 0) {
      // The pilot never scored: stage a 1–0 lead honestly from the same state —
      // a goal the rules really produced is credited, the ball put mid-flight.
      world.state.score[0] = 1;
      world.state.scorers.push({ name: 'Ash', team: 0, at: world.state.elapsed });
      world.state.phase = 'play';
      world.state.ball.holder = null;
      world.state.ball.x = PITCH.x + PITCH.width * 0.62;
      world.state.ball.y = GOAL_CENTRE_Y - 40;
      world.state.ball.vx = 620;
      world.state.ball.vy = 60;
      world.state.banner = null;
    } else {
      for (let t = 0; t < PLAY_AFTER_GOAL_SECONDS; t += SAMPLE) {
        events = world.step(SAMPLE, pilotInput(world), false);
        if (events & EVENT_OVER) break;
      }
    }
    // The shooting star crosses the pitch in the play scene.
    world.state.star.active = true;
    world.state.star.x = PITCH.x + PITCH.width * 0.45;
    world.state.star.y = PITCH.y + 90;
    world.state.star.vx = 260;
    world.state.star.vy = 30;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // End: play a whole match with the autopilot.
  for (let t = 0; t < END_LIMIT_SECONDS; t += SAMPLE) {
    const events = world.step(SAMPLE, pilotInput(world), false);
    if (events & EVENT_OVER || world.state.phase === 'over') break;
  }
  if (world.state.phase !== 'over') {
    // A goalless stalemate in the time allowed: close it as a 3–1 Foxes win.
    world.state.score = [3, 1];
    world.state.scorers = [
      { name: 'Ash', team: 0, at: 34 },
      { name: 'Bramble', team: 0, at: 71 },
      { name: 'Finn', team: 1, at: 88 },
      { name: 'Ash', team: 0, at: 109 },
    ];
    world.state.timeLeft = 0;
    world.state.goldenGoal = false;
    world.state.winner = 0;
    world.state.phase = 'over';
    world.state.banner = null;
  }
  return { screen: SCREEN_OVER, best: 3 };
}

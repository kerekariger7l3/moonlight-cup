// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x480 field is scaled to fit the window and centred, the margin filled
// with the night colour. Everything is code-drawn: striped grass, lines, two
// goals with nets, floodlight glow, a crowd in the stands, the glowing ball
// trail and the shooting star. Text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.
import { BALL, FIELD, FONT, GOAL_CENTRE_Y, GOAL_DEPTH, GOAL_HALF, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 620, line: 30, bottom: 64 };
const SCOREBOARD = { width: 660, height: 44, y: 6 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** A tiny deterministic generator, so the crowd is the same every visit. */
function crowdSeed() {
  let a = 20261207;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#f2c94c', '#e5534b', '#4fc3f7', '#f8fafc', '#ff9f43', '#a78bfa', '#34d399'];
const CROWD = [];
{
  const next = crowdSeed();
  for (let index = 0; index < 260; index += 1) {
    CROWD.push({
      x: 8 + next() * (FIELD.width - 16),
      y: 6 + next() * 42,
      r: 2 + next() * 2,
      color: CROWD_COLORS[Math.floor(next() * CROWD_COLORS.length)],
    });
  }
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

function formatMinute(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${total % 60 < 10 ? '0' : ''}${total % 60}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('');
  const clockLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRectPath(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawBackdrop() {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.nightTop);
    gradient.addColorStop(1, PALETTE.nightBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars in the night sky above the stands.
    context.fillStyle = 'rgba(255,255,255,0.5)';
    for (let index = 0; index < 40; index += 1) {
      const x = (index * 137.5) % FIELD.width;
      const y = (index * 29.7) % 26 + 2;
      context.fillRect(x, y, 1.6, 1.6);
    }
    // The stands: a dark band with a crowd of dots behind the scoreboard.
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, PITCH.y - 6);
    context.fillStyle = PALETTE.standRoof;
    context.fillRect(0, 0, FIELD.width, 4);
    for (const dot of CROWD) {
      context.fillStyle = dot.color;
      context.beginPath();
      context.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      context.fill();
    }
    // Floodlight glow from the top corners.
    for (const cx of [70, FIELD.width - 70]) {
      const glow = context.createRadialGradient(cx, 8, 4, cx, 8, 260);
      glow.addColorStop(0, 'rgba(255,244,200,0.28)');
      glow.addColorStop(1, 'rgba(255,244,200,0)');
      context.fillStyle = glow;
      context.fillRect(cx - 260, 0, 520, 300);
    }
    // Advertising boards under the pitch.
    context.fillStyle = '#0d1330';
    context.fillRect(0, PITCH.y + PITCH.height + 2, FIELD.width, FIELD.height - PITCH.y - PITCH.height - 2);
    context.textBaseline = 'alphabetic';
    text('MOONLIGHT CUP  •  STREET SOCCER UNDER THE STARS  •  FIRST TO 3 GOALS OR BEST AT FULL TIME', FIELD.width / 2, FIELD.height - 4, 11, 'rgba(170,179,204,0.7)', 'center');
  }

  function drawPitch() {
    const { x, y, width, height } = PITCH;
    // Mown stripes.
    const stripes = 10;
    for (let index = 0; index < stripes; index += 1) {
      context.fillStyle = index % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(x + (index * width) / stripes, y, width / stripes + 1, height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(x + width / 2, y);
    context.lineTo(x + width / 2, y + height);
    context.stroke();
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, 52, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes and goal areas, both ends.
    for (const side of [0, 1]) {
      const bx = side === 0 ? x : x + width;
      context.strokeRect(side === 0 ? x : x + width - 150, y + 78, 150, height - 156);
      context.strokeRect(side === 0 ? x : x + width - 62, y + 148, 62, height - 296);
      context.beginPath();
      context.arc(bx, y + height / 2, 8, 0, Math.PI * 2);
      context.fill();
    }
    // Corner arcs.
    for (const cx of [x, x + width]) {
      for (const cy of [y, y + height]) {
        context.beginPath();
        context.arc(cx, cy, 14, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawGoal(side) {
    const { x, width } = PITCH;
    const lineX = side === 0 ? x : x + width;
    const dir = side === 0 ? -1 : 1;
    const top = GOAL_CENTRE_Y - GOAL_HALF;
    const gx0 = lineX;
    const gx1 = lineX + dir * GOAL_DEPTH;
    // Net.
    context.fillStyle = 'rgba(244,246,251,0.10)';
    context.fillRect(Math.min(gx0, gx1), top, GOAL_DEPTH, GOAL_HALF * 2);
    context.strokeStyle = PALETTE.goalNet;
    context.lineWidth = 1;
    for (let ny = top + 8; ny < top + GOAL_HALF * 2; ny += 8) {
      context.beginPath();
      context.moveTo(gx0, ny);
      context.lineTo(gx1, ny);
      context.stroke();
    }
    for (let nx = 4; nx < GOAL_DEPTH; nx += 6) {
      context.beginPath();
      context.moveTo(lineX + dir * nx, top);
      context.lineTo(lineX + dir * nx, top + GOAL_HALF * 2);
      context.stroke();
    }
    // Frame: two posts and the bar.
    context.strokeStyle = PALETTE.goalFrame;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(gx1, top);
    context.lineTo(gx0, top);
    context.lineTo(gx0, top + GOAL_HALF * 2);
    context.lineTo(gx1, top + GOAL_HALF * 2);
    context.stroke();
  }

  function drawStar(star, now) {
    if (!star.active) return;
    const pulse = 0.75 + 0.25 * Math.sin(now / 90);
    const glow = context.createRadialGradient(star.x, star.y, 2, star.x, star.y, 34);
    glow.addColorStop(0, `rgba(253,230,138,${0.85 * pulse})`);
    glow.addColorStop(1, 'rgba(253,230,138,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(star.x, star.y, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.star;
    context.beginPath();
    for (let index = 0; index < 8; index += 1) {
      const angle = (index * Math.PI) / 4 - Math.PI / 2;
      const r = index % 2 === 0 ? 13 : 5;
      const px = star.x + Math.cos(angle) * r;
      const py = star.y + Math.sin(angle) * r;
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.max);
      if (p.kind === 2) context.fillStyle = `rgba(253,230,138,${alpha})`;
      else if (p.kind === 1) context.fillStyle = `rgba(242,201,76,${alpha})`;
      else context.fillStyle = `rgba(220,228,255,${alpha * 0.8})`;
      context.beginPath();
      context.arc(p.x, p.y, p.kind === 1 ? 3.4 : 2.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Glowing trail.
    for (let index = ball.trail.length - 1; index >= 1; index -= 1) {
      const t = ball.trail[index];
      const alpha = (1 - index / ball.trail.length) * 0.4;
      context.fillStyle = `rgba(190,227,255,${alpha})`;
      context.beginPath();
      context.arc(t.x, t.y, BALL.radius * (1 - index / ball.trail.length) * 0.9 + 1, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + BALL.radius + 3, BALL.radius, 3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1e293b';
    context.beginPath();
    context.arc(ball.x, ball.y, 2.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayer(p, charge, now) {
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(p.x, p.y + PLAYER.radius + 2, PLAYER.radius, 4, 0, 0, Math.PI * 2);
    context.fill();
    // Boost glow.
    if (p.boost > 0) {
      const pulse = 0.5 + 0.3 * Math.sin(now / 110);
      context.strokeStyle = `rgba(253,230,138,${pulse})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
      context.stroke();
    }
    const team = TEAMS[p.team];
    context.fillStyle = team.color;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = team.dark;
    context.lineWidth = 2;
    context.stroke();
    // Facing tick.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(p.x, p.y);
    context.lineTo(p.x + p.fx * (PLAYER.radius + 3), p.y + p.fy * (PLAYER.radius + 3));
    context.stroke();
    // Shirt number.
    context.textBaseline = 'middle';
    text(String(p.number), p.x, p.y + 0.5, 12, '#ffffff', 'center', 'bold');
    // The human captain wears a gold ring and a YOU tag.
    if (p.isHuman) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 3.5, 0, Math.PI * 2);
      context.stroke();
      context.textBaseline = 'alphabetic';
      text('YOU', p.x, p.y + PLAYER.radius + 15, 11, PALETTE.gold, 'center', 'bold');
    }
    // Shot-power bar while the captain charges a shot.
    if (p.isHuman && charge > 0) {
      const w = 48;
      const bx = p.x - w / 2;
      const by = p.y - PLAYER.radius - 16;
      context.fillStyle = 'rgba(10,14,30,0.8)';
      roundRectPath(bx - 1, by - 1, w + 2, 8, 3);
      context.fill();
      context.fillStyle = charge > 0.66 ? '#f87171' : PALETTE.gold;
      roundRectPath(bx, by, w * charge, 6, 3);
      context.fill();
    }
  }

  function drawScoreboard(state) {
    const x = (FIELD.width - SCOREBOARD.width) / 2;
    const y = SCOREBOARD.y;
    context.fillStyle = PALETTE.board;
    roundRectPath(x, y, SCOREBOARD.width, SCOREBOARD.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.boardEdge;
    context.lineWidth = 2;
    context.stroke();
    const cy = y + 29;
    context.textBaseline = 'alphabetic';
    // Left team.
    context.fillStyle = TEAMS[0].color;
    context.beginPath();
    context.arc(x + 22, y + SCOREBOARD.height / 2, 7, 0, Math.PI * 2);
    context.fill();
    text('EMBER FOXES', x + 38, cy, 19, PALETTE.text, 'left', 'bold');
    text(String(state.score[0]), x + 218, cy, 30, TEAMS[0].color, 'center', 'bold');
    // Clock.
    text('–', x + SCOREBOARD.width / 2, cy, 26, PALETTE.muted, 'center', 'bold');
    if (state.goldenGoal) {
      text('GOLDEN GOAL', x + SCOREBOARD.width / 2, y + 14, 11, PALETTE.gold, 'center', 'bold');
    } else {
      text(clockLabel(formatClock(state.timeLeft)), x + SCOREBOARD.width / 2, y + 15, 12, PALETTE.muted, 'center');
    }
    // Right team.
    text(String(state.score[1]), x + SCOREBOARD.width - 218, cy, 30, TEAMS[1].color, 'center', 'bold');
    text('TIDE SHARKS', x + SCOREBOARD.width - 38, cy, 19, PALETTE.text, 'right', 'bold');
    context.fillStyle = TEAMS[1].color;
    context.beginPath();
    context.arc(x + SCOREBOARD.width - 22, y + SCOREBOARD.height / 2, 7, 0, Math.PI * 2);
    context.fill();
    // Boost timer for the human captain.
    const captain = state.players.find((p) => p.isHuman);
    if (captain && captain.boost > 0) {
      context.textBaseline = 'alphabetic';
      text(`BOOST ${Math.ceil(captain.boost)}s`, x + SCOREBOARD.width + 12, cy, 15, PALETTE.gold, 'left', 'bold');
    }
    void scoreLabel;
  }

  function drawBanner(state) {
    const banner = state.banner;
    if (banner === null) return;
    const alpha = Math.min(1, banner.t / 0.4, (banner.max - banner.t) / 0.15 + 0.4);
    context.save();
    context.globalAlpha = Math.max(0, Math.min(1, alpha));
    context.textBaseline = 'alphabetic';
    text(banner.text, FIELD.width / 2, 210, 52, '#ffffff', 'center', 'bold');
    if (banner.sub) text(banner.sub, FIELD.width / 2, 244, 20, PALETTE.gold, 'center');
    context.restore();
  }

  function drawPanel(title, lines, prompt) {
    const height = 118 + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRectPath(x, y, PANEL.width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 62, 46, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * PANEL.line, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 21, PALETTE.gold, 'center', 'bold');
  }

  const TITLE_LINES = [
    '5-a-side street soccer under the floodlights.',
    'You are Ash, captain of the Ember Foxes. Beat the Tide Sharks.',
    'Move: WASD or arrow keys.  Hold SPACE to charge a shot, let go to fire.',
    'Tap SPACE to pass.  Click a spot to pass there.  P pauses.',
    'Catch a shooting star for a 10-second speed + shot boost.',
    'First to 3 goals, or best score at full time. Tied? Golden goal.',
  ];

  /** Paint one frame: the pitch, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, charge, now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop();
    drawPitch();
    drawGoal(0);
    drawGoal(1);
    drawStar(state.star, now);
    drawParticles(state);
    drawBall(state);
    for (const p of state.players) drawPlayer(p, charge, now);
    drawScoreboard(state);
    // Banners (GOAL!, SAVE!, the shooting star) belong to live play only: the
    // title, pause and full-time panels speak for themselves.
    if (screen === SCREEN_PLAY) drawBanner(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('MOONLIGHT CUP', TITLE_LINES, 'Press Space or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The moonlight will wait for you.'], 'Press P or Space to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = state.winner;
      const title = winner < 0 ? 'A draw!' : `${TEAMS[winner].name} win!`;
      const lines = [
        `Final score  ${TEAMS[0].short} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].short}   •   ${formatClock(MATCH_SECONDS)} played`,
      ];
      const scorers = state.scorers.slice(0, 5);
      for (const s of scorers) {
        lines.push(`${formatMinute(s.at)}  ${s.name} (${TEAMS[s.team].short})`);
      }
      if (state.scorers.length === 0) lines.push('No goals — a goalless night under the lights.');
      if (best > 0) lines.push(`Best result so far: ${best} goals for the Foxes`);
      drawPanel(title, lines, 'Press Space or click to play again');
    }
  }

  /** Convert a client (mouse) position to logical field coordinates. */
  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}

// Moonlight Cup — every tuning number, colour and name in one place.
// The logical field is 1280x480: the same size as the screenshots, so the
// renderer scales it to the window and no rule depends on the screen size.

export const FIELD = { width: 1280, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle inside the field; the scoreboard sits above it, the stands behind it. */
export const PITCH = { x: 36, y: 58, width: 1208, height: 410 };
export const GOAL_CENTRE_Y = PITCH.y + PITCH.height / 2;
/** Half the height of a goal mouth. */
export const GOAL_HALF = 55;
/** How far the goal frame sticks out past the pitch line. */
export const GOAL_DEPTH = 26;

/** A match lasts two minutes of playing time; the first team to three goals wins at once. */
export const MATCH_SECONDS = 120;
export const WIN_GOALS = 3;
/** How long a goal celebration freezes play, and how long a kick-off countdown lasts. */
export const CELEBRATION_SECONDS = 2.5;
export const KICKOFF_SECONDS = 1.0;

export const PLAYER = {
  radius: 11,
  speed: 205,
  captainSpeed: 218,
  goalieSpeed: 185,
  accel: 1500,
  /** A player carrying the ball runs a little slower than one chasing it. */
  dribbleSlow: 0.97,
  /** How close the ball must be to be picked up. */
  pickup: 19,
  /** How long after a kick the kicker cannot pick the ball straight back up. */
  kickCooldown: 0.45,
};

export const BALL = {
  radius: 7,
  /** Per-second damping of a rolling ball (velocity *= exp(-damping * dt)). */
  damping: 1.2,
  /** A ball slower than this is treated as stopped. */
  restSpeed: 12,
  /** The fastest a shot may travel. */
  maxSpeed: 950,
  /** A shot's speed at zero charge and at full charge. */
  shotMin: 380,
  shotMax: 900,
  /** A pass travels at this speed. */
  passSpeed: 400,
};

export const STAR = {
  /** Elapsed seconds when a shooting star crosses the pitch (once a half). */
  spawnAt: [45, 100],
  speed: 260,
  /** Radius inside which a player catches the star. */
  catchRadius: 28,
  /** Seconds of boost a caught star gives. */
  boostSeconds: 10,
  speedMul: 1.35,
  shotMul: 1.3,
};

export const AI = {
  /** An AI ball carrier shoots when this close to the goal it attacks. */
  shootRange: 300,
  /** An AI ball carrier passes when a marker gets this close. */
  pressureRange: 28,
  /** The closest defender presses the carrier; the rest go goalside. */
  pressRange: 320,
  /** Chance a marker steals the ball on one attempt. */
  stealChance: 0.22,
  /** Seconds a tackler must wait between steal attempts on the same carrier. */
  stealCooldown: 0.8,
};

/** The two teams. `attack` is +1 when the team attacks the right-hand goal. */
export const TEAMS = [
  {
    name: 'Ember Foxes',
    short: 'FOX',
    color: '#ff7a1a',
    dark: '#b34d05',
    trim: '#ffd166',
    attack: 1,
    players: [
      { name: 'Rowan', number: 1, role: 'goalie' },
      { name: 'Flick', number: 2, role: 'defender' },
      { name: 'Ember', number: 4, role: 'defender' },
      { name: 'Bramble', number: 9, role: 'forward' },
      { name: 'Ash', number: 7, role: 'captain' },
    ],
  },
  {
    name: 'Tide Sharks',
    short: 'SHK',
    color: '#14b8a6',
    dark: '#0a6e63',
    trim: '#a7f3ea',
    attack: -1,
    players: [
      { name: 'Marina', number: 1, role: 'goalie' },
      { name: 'Tide', number: 3, role: 'defender' },
      { name: 'Coral', number: 5, role: 'defender' },
      { name: 'Reef', number: 8, role: 'forward' },
      { name: 'Finn', number: 10, role: 'captain' },
    ],
  },
];

export const PALETTE = {
  backdrop: '#0a0e1e',
  nightTop: '#0d1230',
  nightBottom: '#131a3d',
  stand: '#1a2044',
  standRoof: '#232c5c',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.85)',
  goalFrame: '#f4f6fb',
  goalNet: 'rgba(255,255,255,0.35)',
  ball: '#f8fafc',
  ballTrail: 'rgba(190,227,255,0.55)',
  star: '#fde68a',
  panel: 'rgba(10,14,30,0.88)',
  panelEdge: '#3b4a7a',
  text: '#eef1f5',
  muted: '#aab3cc',
  gold: '#f2c94c',
  board: '#101736',
  boardEdge: '#2c3a6e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'moonlight-cup.best';

// Moonlight Cup — configuration: pitch geometry, teams, rules and tuning.
// Every number here is a design choice for a fast 5-a-side street match.
(function () {
  'use strict';

  var MC = window.MoonlightCup || (window.MoonlightCup = {});

  // Logical canvas size. The canvas element is exactly this big; CSS scales it.
  MC.CANVAS_W = 1280;
  MC.CANVAS_H = 480;

  // Pitch rectangle (the grass). The strips above and below it are the stands.
  MC.PITCH = { x: 48, y: 44, w: 1184, h: 392 };
  // Goal mouths: centred on the pitch's vertical middle, on each end line.
  MC.GOAL_MOUTH = 116; // height of the opening, in pixels
  MC.GOAL_DEPTH = 20;  // how far the net box sticks out past the end line

  // Match rules.
  MC.MATCH_SECONDS = 120;      // a 2:00 match
  MC.WIN_GOALS = 3;            // first team to 3 goals wins at once
  MC.GOLDEN_GOAL = true;       // tied at full time -> next goal wins
  MC.GOAL_FREEZE_MS = 1900;    // celebration pause after a goal
  MC.KICKOFF_FREEZE_MS = 900;  // pause before play resumes after kickoff

  // Shooting star: appears once per half (elapsed seconds), crosses the pitch.
  MC.STAR_TIMES = [30, 90];
  MC.STAR_DURATION = 6.5;      // seconds the star is on the pitch
  MC.BOOST_SECONDS = 10;       // speed + shot power boost after touching the star

  // Movement and physics (per frame at 60 fps).
  MC.PLAYER_RADIUS = 13;
  MC.BALL_RADIUS = 8;
  MC.WALK_SPEED = 2.55;
  MC.SPRINT_SPEED = 3.55;
  MC.BOOST_SPEED = 4.45;
  MC.CARRY_SPEED = 0.86;       // ball carrier is a little slower
  MC.STAMINA_MAX = 100;
  MC.STAMINA_DRAIN = 0.55;     // per sprinting frame
  MC.STAMINA_REGEN = 0.22;     // per resting frame
  MC.BALL_FRICTION = 0.982;
  MC.BALL_STOP = 0.25;         // below this speed the ball is treated as still
  MC.SHOT_MIN_SPEED = 7;
  MC.SHOT_MAX_SPEED = 15.5;
  MC.PASS_SPEED = 8.5;
  MC.TACKLE_RADIUS = 15;
  MC.TRAP_RADIUS = 20;         // a slow ball is trapped by a nearby player

  // The two teams. Foxes (you) attack to the right; Sharks attack to the left.
  MC.TEAMS = {
    foxes: {
      key: 'foxes',
      name: 'Ember Foxes',
      short: 'FOX',
      color: '#ff7a1a',
      dark: '#c85a08',
      trim: '#ffd23e',
      attackDir: 1,
      players: [
        { name: 'Flint', num: 1, role: 'GK' },
        { name: 'Ember', num: 4, role: 'DF' },
        { name: 'Cinder', num: 10, role: 'MF' },
        { name: 'Blaze', num: 7, role: 'FW' },
        { name: 'Ash', num: 9, role: 'FW', captain: true }
      ]
    },
    sharks: {
      key: 'sharks',
      name: 'Tide Sharks',
      short: 'SHK',
      color: '#0fb5a8',
      dark: '#07807a',
      trim: '#bff3ee',
      attackDir: -1,
      players: [
        { name: 'Tide', num: 1, role: 'GK' },
        { name: 'Coral', num: 5, role: 'DF' },
        { name: 'Reef', num: 8, role: 'MF' },
        { name: 'Surge', num: 9, role: 'FW' },
        { name: 'Finn', num: 10, role: 'FW' }
      ]
    }
  };

  // Kickoff formation spots, as fractions of the pitch (from the team's own
  // goal line). Mirrored automatically for the team attacking left.
  MC.FORMATION = {
    GK: [0.05, 0.5],
    DF: [0.24, 0.68],
    MF: [0.38, 0.32],
    FW: [0.55, 0.62],
    captain: [0.52, 0.3]
  };

  // Colours for the night scene.
  MC.COLORS = {
    skyTop: '#0a1030',
    skyBottom: '#16204d',
    stand: '#0c1233',
    grassA: '#2f9e4f',
    grassB: '#2a8f47',
    line: 'rgba(255,255,255,0.85)',
    floodlight: 'rgba(255,244,180,0.16)',
    boardBg: 'rgba(8,12,34,0.92)',
    boardEdge: '#ffd23e',
    text: '#ffffff',
    muted: '#c9d2ff'
  };

  MC.HELP_LINES = [
    'Move: WASD or Arrow keys  |  Sprint: hold Shift (uses stamina)',
    'Shoot: hold SPACE to charge, release to shoot — aim with the mouse',
    'Pass: X key, or click anywhere on the pitch to pass there',
    'Pause: P  |  First to 3 goals wins, or most goals at 2:00',
    'Tied at full time? Golden goal — next goal wins the Cup.',
    'Catch the shooting star for 10 seconds of speed + power!'
  ];
})();

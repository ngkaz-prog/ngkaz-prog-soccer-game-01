// Street Strikers — every tunable number in one place.
export const VIEW = { w: 1280, h: 800 };

export const PITCH = {
  x: 70, y: 110, w: 1140, h: 620, // the green rectangle
  goalDepth: 26, goalMouth: 150, // mouth height, centred on the pitch
  line: '#f4f6f0',
};

export const MATCH = {
  seconds: 180, // a 3-minute match, shown as 90:00 on the clock
  goalPause: 2.6, // seconds the GOAL! banner holds before kick-off
  kickoffPause: 1.1,
};

export const BALL = {
  radius: 9,
  maxSpeed: 980,
  friction: 0.55, // velocity kept per second while rolling (damping)
  stopSpeed: 6,
  shotRise: 46, // how high a full-power shot lifts, in pixels of shadow gap
};

export const PLAYER = {
  radius: 13,
  walk: 225,
  sprint: 315,
  accel: 2600,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 16,
  lowStaminaSpeed: 0.72,
};

export const TEAMS = {
  home: {
    name: 'Ember FC',
    short: 'EMB',
    shirt: '#e23b3b',
    shirtDark: '#a82323',
    shorts: '#23232e',
    socks: '#f4f6f0',
    attackRight: true,
  },
  away: {
    name: 'Harbour City',
    short: 'HAR',
    shirt: '#2b6fd6',
    shirtDark: '#1d4f9e',
    shorts: '#f4f6f0',
    socks: '#23232e',
    attackRight: false,
  },
};

// Home spots as fractions of the pitch (x across, y down), from each team's own
// left-to-right view. 5-a-side: goalkeeper, two defenders, two forwards.
export const FORMATION = [
  { x: 0.06, y: 0.5, role: 'gk' },
  { x: 0.3, y: 0.24, role: 'df' },
  { x: 0.3, y: 0.76, role: 'df' },
  { x: 0.62, y: 0.3, role: 'fw' },
  { x: 0.62, y: 0.7, role: 'fw' },
];

export const COLORS = {
  surround: '#0d2b16',
  stripeA: '#2f9e4f',
  stripeB: '#2a8f47',
  hud: '#101820',
  hudText: '#f4f6f0',
  accent: '#ffd23e',
  crowd: ['#f2c14e', '#e2574c', '#4c8de2', '#f4f6f0', '#7bc96f', '#e28ad0'],
};

// config.js - every tuning number for Skyhaul in one place.
// The renderer, the flight model and the missions all read from here so a
// balance change never means hunting through the drawing code.

export const VIEW = {
  width: 1280,
  height: 800,
  horizonBase: 330, // px from the top when flying level
  fovSpread: 1.15, // how wide the ground fan opens toward the viewer
  stripCount: 62, // ground strips drawn from horizon to the bottom edge
  columnCount: 44, // samples across each strip
  viewDistance: 4200, // metres of terrain visible ahead
  nearDistance: 14,
};

export const PLANE = {
  minSpeed: 24, // m/s, below this the wing stops holding you up
  cruiseSpeed: 62,
  maxSpeed: 118,
  idleThrottleSpeed: 18,
  throttleAccel: 26, // m/s gained per second at full throttle
  dragFactor: 0.0035,
  pitchRate: 0.85, // rad/s of pitch authority
  rollRate: 1.9, // rad/s of bank authority
  turnPerBank: 0.62, // heading change per radian of bank, per second
  climbPerPitch: 0.92, // how much pitch becomes vertical speed
  stallSink: 9.5, // extra sink (m/s) while stalled
  gravityBlend: 0.55, // speed trades against climb, like a real wing
  groundEffect: 14, // metres above ground where the cushion starts
  maxAltitude: 2400,
  startAltitude: 260,
  startSpeed: 58,
};

export const WORLD = {
  size: 9000, // the valley is a square this many metres across, and wraps
  waterLevel: 6,
  runway: { x: 0, z: -300, heading: 0, length: 620, width: 34 },
  town: { x: 620, z: -980 },
  lake: { x: -1450, z: 900, radius: 520 },
};

export const SCORING = {
  ringBase: 100,
  ringSpeedBonusMax: 60,
  lowPassBonus: 40,
  landingBonus: 500,
  landingCenterBonus: 150,
  missionTimeBonusPerSecond: 6,
};

export const FUEL = {
  tank: 100,
  burnPerSecondAtFullThrottle: 0.55,
  burnIdle: 0.08,
  lowWarning: 22,
};

export const KEYS_HINT = [
  'Arrows / WASD / mouse - pitch and bank the aeroplane',
  'Shift - throttle up      Ctrl - throttle down',
  'G - landing gear    F - flaps    B - air brake',
  'C - chase / cockpit camera    P - pause    R - restart sortie',
];

// Lantern Ridge — tunables in one place.
//
// Everything the game measures is in metres, seconds and knots. The world is a
// coastal highland: a ridge of hills in the north-west, a river running out to
// the sea in the east, fields and forest between them, and one lit strip of
// asphalt at Lantern Field where the sorties begin and end.

export const WORLD = {
  // The playable region, in metres, measured from the origin in the south-west.
  size: 6144,
  // The heightmap's resolution: cells across the world.
  cells: 384,
  seaLevel: 0,
  // The airfield: a flat rectangle cut into the valley.
  field: { x: 2200, z: 3800, width: 46, length: 900, heading: 78 },
  // The settlement below the field.
  town: { x: 2310, z: 4040, radius: 340 },
  // The lake the river widens into on its way to the coast.
  lake: { x: 3860, z: 2280, radius: 430 },
};

export const SEA = {
  // The water's colour, and the line where the land meets it.
  shallow: '#2f6f7a',
  deep: '#123c4d',
  foam: '#cfe9e6',
};

export const SKY = {
  // Dawn light: a low sun in the east, cool sky above it.
  top: '#1d3b63',
  horizon: '#f0b27a',
  haze: '#d9c3a4',
  sun: '#ffd9a0',
  sunDirection: [0.62, 0.26, -0.74],
};

export const GROUND = {
  sand: '#c4b087',
  grass: '#65764a',
  grassDry: '#8b8d55',
  forest: '#3d5334',
  forestDeep: '#2b3d26',
  field: '#a89a5c',
  rock: '#7a7163',
  town: '#a29d93',
  runway: '#3a3a3c',
  runwayEdge: '#d8d4c8',
  runwayMark: '#e8e6dc',
};

// The aircraft: a light single, "Kestrel", built for short strips.
export const PLANE = {
  // Airspeed in knots; stall speed is where the wing stops holding.
  stallKnots: 38,
  cruiseKnots: 112,
  maxKnots: 155,
  // Climb and descent rates, metres per second.
  climbRate: 5.4,
  descentRate: 4.2,
  // How fast the aircraft answers the stick, radians per second.
  pitchRate: 0.62,
  rollRate: 1.5,
  yawRate: 0.42,
  // Fuel in litres, and the litres per second at full throttle.
  fuelLitres: 62,
  burnAtFull: 0.62,
  // Damage thresholds, in metres per second of vertical speed at touchdown.
  firmLanding: 2.6,
  hardLanding: 5.2,
};

// The instruments, in the units a pilot reads them in.
export const UNITS = {
  metresPerFoot: 0.3048,
  knotsPerMetrePerSecond: 1.94384,
};

export const MISSIONS = [
  {
    id: 'field-landing',
    name: 'Field landing',
    brief: 'Take off from Lantern Field, and put the Kestrel back on the strip.',
    goal: 'Land on the runway',
    scoreLabel: 'Touchdown',
  },
  {
    id: 'ring-run',
    name: 'Ring run',
    brief: 'Five target rings are lit over the ridge. Fly through every one.',
    goal: 'Five rings, in order',
    scoreLabel: 'Rings',
  },
  {
    id: 'supply-drop',
    name: 'Supply drop',
    brief: 'Three villages are cut off. Drop the parcels at low level and get home.',
    goal: 'Three drops, then return',
    scoreLabel: 'Parcels',
  },
];

export const PALETTE = {
  // The HUD, drawn in the green of a military head-up display.
  hud: '#7dfba4',
  hudDim: 'rgba(125, 251, 164, 0.45)',
  // The instrument panel: dark glass, warm needles.
  panel: '#15181c',
  bezel: '#2c3138',
  needle: '#e8e4d8',
  needleWarm: '#e8a13c',
  glass: 'rgba(180, 205, 220, 0.10)',
  // The aircraft's paint, and its lit instruments seen from outside.
  hull: '#d8dde2',
  hullShade: '#9aa3ab',
  trim: '#c2452f',
  panelGlow: '#ffb347',
};

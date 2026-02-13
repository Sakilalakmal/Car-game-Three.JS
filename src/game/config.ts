import type { CarSkinId, GraphicsQuality, PlayerProfile } from './types';

export const STORAGE_KEY = 'carGame:v1';

export const PHYSICS_CONFIG = {
  fixedDt: 1 / 120,
  maxSubSteps: 5,
  maxSpeed: 68,
  reverseSpeed: 18,
  acceleration: 32,
  braking: 48,
  drag: 0.92,
  rollingResistance: 1.8,
  steerRate: 4.8,
  maxSteerAngle: 0.65,
  baseTurnRate: 2.15,
  lateralGripArcade: 2.25,
  lateralGripGrip: 5.4,
  wallBounce: 0.14,
  wheelRadius: 0.42,
  inputSmoothing: {
    steerRise: 14,
    steerFall: 10,
    throttle: 13,
    brake: 13,
  },
};

export const CAMERA_CONFIG = {
  positionSmoothing: 0.12,
  fovSmoothing: 0.1,
  chaseBaseFov: 66,
  hoodBaseFov: 76,
  speedFovBoost: 9,
};

export const TRACK_CONFIG = {
  roadHalfWidth: 14.5,
  barrierHalfWidth: 19,
  checkpointCount: 10,
  checkpointRadius: 6.8,
  offRoadRespawnSeconds: 1.8,
  startYOffset: 0.6,
  lapsForRace: 3,
};

export const WORLD_CONFIG = {
  coinCount: 34,
  coinPickupRadius: 2.1,
  coinRespawnSeconds: 14,
  trafficCarCount: 7,
  trafficSpeedMin: 12,
  trafficSpeedMax: 19,
  trafficCollisionRadius: 2.2,
};

export const SKIN_COLORS: Record<CarSkinId, { body: number; stripe: number; wheel: number }> = {
  stock: { body: 0xd5442d, stripe: 0xfff4d4, wheel: 0x222222 },
  neon: { body: 0x1db4ff, stripe: 0xe5ff3f, wheel: 0x181818 },
  carbon: { body: 0x3b3f44, stripe: 0x8f99a1, wheel: 0x0f0f0f },
};

export const QUALITY_SETTINGS: Record<
  GraphicsQuality,
  { pixelRatioCap: number; shadows: boolean; msaa: boolean; fogNear: number; fogFar: number }
> = {
  low: {
    pixelRatioCap: 1,
    shadows: false,
    msaa: false,
    fogNear: 72,
    fogFar: 195,
  },
  medium: {
    pixelRatioCap: 1.5,
    shadows: false,
    msaa: true,
    fogNear: 90,
    fogFar: 255,
  },
  high: {
    pixelRatioCap: Number.POSITIVE_INFINITY,
    shadows: true,
    msaa: true,
    fogNear: 106,
    fogFar: 335,
  },
};

export const DEFAULT_PROFILE: PlayerProfile = {
  settings: {
    volume: 0.7,
    steeringSensitivity: 1.25,
    cameraDistance: 10,
    cameraMode: 'chase',
    graphicsQuality: 'high',
  },
  records: {
    bestLapByMode: {
      race: null,
      timeTrial: null,
    },
    bestRaceTime: null,
  },
  unlocks: {
    skins: {
      stock: true,
      neon: false,
      carbon: false,
    },
  },
  selectedSkin: 'stock',
  handlingMode: 'arcade',
};

export const UNLOCK_TARGETS = {
  neonRaceMs: 170000,
  carbonTimeTrialLapMs: 43000,
};

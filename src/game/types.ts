export type GameMode = 'race' | 'timeTrial';

export type HandlingMode = 'arcade' | 'grip';

export type CameraMode = 'chase' | 'hood';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CarSkinId = 'stock' | 'neon' | 'carbon';

export interface Settings {
  volume: number;
  steeringSensitivity: number;
  cameraDistance: number;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
}

export interface Unlocks {
  skins: Record<CarSkinId, boolean>;
}

export interface Records {
  bestLapByMode: Record<GameMode, number | null>;
  bestRaceTime: number | null;
}

export interface PlayerProfile {
  settings: Settings;
  records: Records;
  unlocks: Unlocks;
  selectedSkin: CarSkinId;
  handlingMode: HandlingMode;
}

export interface EngineSnapshot {
  speedKmh: number;
  gearLabel: string;
  mode: GameMode;
  cameraMode: CameraMode;
  handlingMode: HandlingMode;
  steeringSensitivity: number;
  lapDisplay: number;
  totalLaps: number | null;
  completedLaps: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  raceTimeMs: number;
  currentLapTimeMs: number;
  lastLapTimeMs: number | null;
  score: number;
  coinsCollected: number;
  coinsTotal: number;
  bestLapMs: number | null;
  bestRaceTimeMs: number | null;
  nextCheckpointAngle: number;
  offTrack: boolean;
  finished: boolean;
}

export interface CompletedRun {
  mode: GameMode;
  raceTimeMs: number;
  bestLapMs: number | null;
  score: number;
  laps: number;
}

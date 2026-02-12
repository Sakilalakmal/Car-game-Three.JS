import { DEFAULT_PROFILE } from '../game/config';
import type {
  CarSkinId,
  GameMode,
  HandlingMode,
  PlayerProfile,
  Records,
  Settings,
  Unlocks,
} from '../game/types';

const STORAGE_KEY = 'carGame:v1';
const LEGACY_STORAGE_KEY = 'car-game-v1';
const STORAGE_VERSION = 1;
const MAX_LEADERBOARD_ENTRIES = 24;

export interface BestTimes {
  bestLapByMode: Record<GameMode, number | null>;
  bestRaceTime: number | null;
}

export interface UnlockData {
  skins: Unlocks['skins'];
  selectedSkin: CarSkinId;
  handlingMode: HandlingMode;
}

export interface LeaderboardEntry {
  id: string;
  mode: GameMode;
  raceTimeMs: number;
  bestLapMs: number | null;
  score: number;
  laps: number;
  recordedAt: string;
}

interface PersistedDataV1 {
  version: number;
  settings: Settings;
  bestTimes: BestTimes;
  unlocks: UnlockData;
  leaderboard: LeaderboardEntry[];
}

let hasWarnedVersionMismatch = false;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function warnVersionMismatch(version: unknown): void {
  if (hasWarnedVersionMismatch) {
    return;
  }
  hasWarnedVersionMismatch = true;
  console.warn(`[storage] Unsupported schema version "${String(version)}". Data has been reset.`);
}

function createDefaultData(): PersistedDataV1 {
  return {
    version: STORAGE_VERSION,
    settings: structuredClone(DEFAULT_PROFILE.settings),
    bestTimes: {
      bestLapByMode: {
        race: DEFAULT_PROFILE.records.bestLapByMode.race,
        timeTrial: DEFAULT_PROFILE.records.bestLapByMode.timeTrial,
      },
      bestRaceTime: DEFAULT_PROFILE.records.bestRaceTime,
    },
    unlocks: {
      skins: {
        stock: true,
        neon: false,
        carbon: false,
      },
      selectedSkin: DEFAULT_PROFILE.selectedSkin,
      handlingMode: DEFAULT_PROFILE.handlingMode,
    },
    leaderboard: [],
  };
}

function parseStoredValue(key: string): unknown | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function sanitizeSettings(raw: unknown, fallback: Settings): Settings {
  const value = typeof raw === 'object' && raw !== null ? (raw as Partial<Settings>) : {};
  return {
    volume: clamp(Number(value.volume ?? fallback.volume), 0, 1),
    steeringSensitivity: clamp(Number(value.steeringSensitivity ?? fallback.steeringSensitivity), 0.7, 2.4),
    cameraDistance: clamp(Number(value.cameraDistance ?? fallback.cameraDistance), 6, 15),
    cameraMode: value.cameraMode === 'hood' ? 'hood' : 'chase',
    graphicsQuality: value.graphicsQuality === 'low' || value.graphicsQuality === 'medium' ? value.graphicsQuality : 'high',
  };
}

function sanitizeBestTimes(raw: unknown, fallback: BestTimes): BestTimes {
  const value = typeof raw === 'object' && raw !== null ? (raw as Partial<BestTimes>) : {};
  return {
    bestLapByMode: {
      race: typeof value.bestLapByMode?.race === 'number' ? value.bestLapByMode.race : fallback.bestLapByMode.race,
      timeTrial: typeof value.bestLapByMode?.timeTrial === 'number' ? value.bestLapByMode.timeTrial : fallback.bestLapByMode.timeTrial,
    },
    bestRaceTime: typeof value.bestRaceTime === 'number' ? value.bestRaceTime : fallback.bestRaceTime,
  };
}

function sanitizeUnlocks(raw: unknown, fallback: UnlockData): UnlockData {
  const value = typeof raw === 'object' && raw !== null ? (raw as Partial<UnlockData>) : {};
  const skins = {
    stock: true,
    neon: Boolean(value.skins?.neon ?? fallback.skins.neon),
    carbon: Boolean(value.skins?.carbon ?? fallback.skins.carbon),
  };

  const selectedSkin = value.selectedSkin === 'neon' || value.selectedSkin === 'carbon' ? value.selectedSkin : 'stock';

  return {
    skins,
    selectedSkin: skins[selectedSkin] ? selectedSkin : 'stock',
    handlingMode: value.handlingMode === 'grip' ? 'grip' : 'arcade',
  };
}

function sanitizeLeaderboard(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry): LeaderboardEntry | null => {
      if (!entry || typeof entry !== 'object') {
        return null;
      }

      const value = entry as Partial<LeaderboardEntry>;
      if (value.mode !== 'race' && value.mode !== 'timeTrial') {
        return null;
      }
      if (typeof value.raceTimeMs !== 'number') {
        return null;
      }

      const id = typeof value.id === 'string' ? value.id : `${value.mode}-${Math.round(value.raceTimeMs)}-${Math.random().toString(36).slice(2, 8)}`;
      const recordedAt = typeof value.recordedAt === 'string' ? value.recordedAt : new Date().toISOString();

      return {
        id,
        mode: value.mode,
        raceTimeMs: Math.max(0, value.raceTimeMs),
        bestLapMs: typeof value.bestLapMs === 'number' ? Math.max(0, value.bestLapMs) : null,
        score: typeof value.score === 'number' ? Math.round(value.score) : 0,
        laps: typeof value.laps === 'number' ? Math.max(0, Math.round(value.laps)) : 0,
        recordedAt,
      };
    })
    .filter((entry): entry is LeaderboardEntry => entry !== null)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

function sanitizeV1(raw: unknown, fallback: PersistedDataV1): PersistedDataV1 | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const value = raw as Partial<PersistedDataV1>;
  return {
    version: STORAGE_VERSION,
    settings: sanitizeSettings(value.settings, fallback.settings),
    bestTimes: sanitizeBestTimes(value.bestTimes, fallback.bestTimes),
    unlocks: sanitizeUnlocks(value.unlocks, fallback.unlocks),
    leaderboard: sanitizeLeaderboard(value.leaderboard),
  };
}

function migrateLegacyProfile(raw: unknown, fallback: PersistedDataV1): PersistedDataV1 | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const value = raw as Partial<PlayerProfile>;
  const hasLegacyShape = Boolean(value.settings || value.records || value.unlocks);
  if (!hasLegacyShape) {
    return null;
  }

  return {
    version: STORAGE_VERSION,
    settings: sanitizeSettings(value.settings, fallback.settings),
    bestTimes: sanitizeBestTimes(value.records as unknown as Partial<Records>, fallback.bestTimes),
    unlocks: sanitizeUnlocks(
      {
        skins: value.unlocks?.skins,
        selectedSkin: value.selectedSkin,
        handlingMode: value.handlingMode,
      },
      fallback.unlocks,
    ),
    leaderboard: [],
  };
}

function writeData(data: PersistedDataV1): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function readData(): PersistedDataV1 {
  const fallback = createDefaultData();
  const currentRaw = parseStoredValue(STORAGE_KEY);

  if (currentRaw !== null) {
    const currentRecord = currentRaw as { version?: unknown };
    if (currentRecord.version === STORAGE_VERSION) {
      const sanitized = sanitizeV1(currentRaw, fallback) ?? fallback;
      writeData(sanitized);
      return sanitized;
    }

    const migratedCurrent = migrateLegacyProfile(currentRaw, fallback);
    if (migratedCurrent) {
      writeData(migratedCurrent);
      return migratedCurrent;
    }

    warnVersionMismatch(currentRecord.version);
    writeData(fallback);
    return fallback;
  }

  const legacyRaw = parseStoredValue(LEGACY_STORAGE_KEY);
  const migratedLegacy = migrateLegacyProfile(legacyRaw, fallback);
  if (migratedLegacy) {
    writeData(migratedLegacy);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    return migratedLegacy;
  }

  writeData(fallback);
  return fallback;
}

export function loadSettings(): Settings {
  return readData().settings;
}

export function saveSettings(settings: Settings): void {
  const data = readData();
  data.settings = sanitizeSettings(settings, createDefaultData().settings);
  writeData(data);
}

export function loadBestTimes(): BestTimes {
  return readData().bestTimes;
}

export function saveBestTimes(bestTimes: BestTimes): void {
  const data = readData();
  data.bestTimes = sanitizeBestTimes(bestTimes, createDefaultData().bestTimes);
  writeData(data);
}

export function loadUnlocks(): UnlockData {
  return readData().unlocks;
}

export function saveUnlocks(unlocks: UnlockData): void {
  const data = readData();
  data.unlocks = sanitizeUnlocks(unlocks, createDefaultData().unlocks);
  writeData(data);
}

export function loadLeaderboard(): LeaderboardEntry[] {
  return readData().leaderboard;
}

export function addLeaderboardEntry(entry: Omit<LeaderboardEntry, 'id' | 'recordedAt'>): void {
  const data = readData();
  const normalized: LeaderboardEntry = {
    id: `${entry.mode}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    mode: entry.mode,
    raceTimeMs: Math.max(0, entry.raceTimeMs),
    bestLapMs: typeof entry.bestLapMs === 'number' ? Math.max(0, entry.bestLapMs) : null,
    score: Math.round(entry.score),
    laps: Math.max(0, Math.round(entry.laps)),
    recordedAt: new Date().toISOString(),
  };

  const next = [normalized, ...data.leaderboard].slice(0, MAX_LEADERBOARD_ENTRIES);
  data.leaderboard = next;
  writeData(data);
}

export function resetAllData(): void {
  const fresh = createDefaultData();
  localStorage.removeItem(LEGACY_STORAGE_KEY);
  writeData(fresh);
}


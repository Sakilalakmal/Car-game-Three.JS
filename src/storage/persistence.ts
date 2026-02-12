import { DEFAULT_PROFILE, UNLOCK_TARGETS } from '../game/config';
import type { GameMode, PlayerProfile } from '../game/types';
import {
  loadBestTimes,
  loadSettings,
  loadUnlocks,
  resetAllData,
  saveBestTimes,
  saveSettings,
  saveUnlocks,
} from '../data/storage';

export function loadProfile(): PlayerProfile {
  const settings = loadSettings();
  const bestTimes = loadBestTimes();
  const unlocks = loadUnlocks();

  return {
    settings,
    records: {
      bestLapByMode: bestTimes.bestLapByMode,
      bestRaceTime: bestTimes.bestRaceTime,
    },
    unlocks: {
      skins: unlocks.skins,
    },
    selectedSkin: unlocks.selectedSkin,
    handlingMode: unlocks.handlingMode,
  };
}

export function saveProfile(profile: PlayerProfile): void {
  saveSettings(profile.settings);
  saveBestTimes(profile.records);
  saveUnlocks({
    skins: profile.unlocks.skins,
    selectedSkin: profile.selectedSkin,
    handlingMode: profile.handlingMode,
  });
}

export function resetProfile(): PlayerProfile {
  resetAllData();
  return structuredClone(DEFAULT_PROFILE);
}

export function updateRecords(profile: PlayerProfile, mode: GameMode, lapMs: number | null, raceMs: number | null): PlayerProfile {
  const next = structuredClone(profile);

  if (lapMs !== null) {
    const currentBest = next.records.bestLapByMode[mode];
    if (currentBest === null || lapMs < currentBest) {
      next.records.bestLapByMode[mode] = lapMs;
    }
  }

  if (raceMs !== null) {
    const currentRaceBest = next.records.bestRaceTime;
    if (currentRaceBest === null || raceMs < currentRaceBest) {
      next.records.bestRaceTime = raceMs;
    }
  }

  const raceBest = next.records.bestRaceTime;
  if (raceBest !== null && raceBest <= UNLOCK_TARGETS.neonRaceMs) {
    next.unlocks.skins.neon = true;
  }

  const ttBest = next.records.bestLapByMode.timeTrial;
  if (ttBest !== null && ttBest <= UNLOCK_TARGETS.carbonTimeTrialLapMs) {
    next.unlocks.skins.carbon = true;
  }

  if (!next.unlocks.skins[next.selectedSkin]) {
    next.selectedSkin = 'stock';
  }

  return next;
}

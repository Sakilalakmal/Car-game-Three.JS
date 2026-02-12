import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { GameEngine } from './game/core/GameEngine';
import { createGameStateStore, useGameSnapshot } from './game/core/GameStateStore';
import { TRACK_CONFIG } from './game/config';
import type { CompletedRun, EngineSnapshot, GameMode, PlayerProfile, Settings } from './game/types';
import { loadProfile, resetProfile, saveProfile, updateRecords } from './storage/persistence';
import { addLeaderboardEntry } from './data/storage';
import { HUD } from './ui/HUD';
import { ConfirmModal, GaragePanel, HowToPlay, MainMenu, ModeSelect, PauseMenu, ResultPanel, SettingsPanel } from './ui/Menus';

type Screen = 'main' | 'mode' | 'settingsMain' | 'garage' | 'how' | 'playing' | 'paused' | 'settingsPause' | 'results';

function createInitialSnapshot(profile: PlayerProfile): EngineSnapshot {
  return {
    speedKmh: 0,
    gearLabel: 'N',
    mode: 'race',
    cameraMode: profile.settings.cameraMode,
    handlingMode: profile.handlingMode,
    steeringSensitivity: profile.settings.steeringSensitivity,
    lapDisplay: 1,
    totalLaps: TRACK_CONFIG.lapsForRace,
    completedLaps: 0,
    checkpointIndex: 1,
    totalCheckpoints: TRACK_CONFIG.checkpointCount,
    raceTimeMs: 0,
    currentLapTimeMs: 0,
    lastLapTimeMs: null,
    score: 0,
    coinsCollected: 0,
    coinsTotal: 0,
    bestLapMs: profile.records.bestLapByMode.race,
    bestRaceTimeMs: profile.records.bestRaceTime,
    nextCheckpointAngle: 0,
    offTrack: false,
    finished: false,
  };
}

export default function App() {
  const [initialProfile] = useState<PlayerProfile>(() => loadProfile());
  const [profile, setProfile] = useState<PlayerProfile>(initialProfile);
  const [screen, setScreen] = useState<Screen>('main');
  const [result, setResult] = useState<CompletedRun | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [activeMode, setActiveMode] = useState<GameMode>('race');
  const gameStateStoreRef = useRef(createGameStateStore(createInitialSnapshot(initialProfile)));
  const snapshot = useGameSnapshot(gameStateStoreRef.current);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const profileRef = useRef(profile);
  const screenRef = useRef(screen);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const engine = new GameEngine(containerRef.current, profileRef.current, {
      onSnapshot: (next) => {
        gameStateStoreRef.current.setSnapshot(next);
      },
      onPauseRequested: () => {
        if (screenRef.current === 'playing') {
          engine.pause();
          setScreen('paused');
        }
      },
      onRaceFinished: (run) => {
        const nextProfile = updateRecords(profileRef.current, run.mode, run.bestLapMs, run.mode === 'race' ? run.raceTimeMs : null);
        profileRef.current = nextProfile;
        setProfile(nextProfile);
        saveProfile(nextProfile);
        addLeaderboardEntry({
          mode: run.mode,
          raceTimeMs: run.raceTimeMs,
          bestLapMs: run.bestLapMs,
          score: run.score,
          laps: run.laps,
        });
        setResult(run);
        setScreen('results');
      },
      onCameraModeChanged: (cameraMode) => {
        const nextProfile = {
          ...profileRef.current,
          settings: {
            ...profileRef.current.settings,
            cameraMode,
          },
        };
        profileRef.current = nextProfile;
        setProfile(nextProfile);
        saveProfile(nextProfile);
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setProfile(profile);
  }, [profile]);

  useEffect(() => {
    if (screen !== 'playing') {
      return;
    }

    const currentBest = profile.records.bestLapByMode[snapshot.mode];
    if (snapshot.bestLapMs !== null && (currentBest === null || snapshot.bestLapMs < currentBest)) {
      const nextProfile = updateRecords(profile, snapshot.mode, snapshot.bestLapMs, null);
      profileRef.current = nextProfile;
      setProfile(nextProfile);
      saveProfile(nextProfile);
    }
  }, [profile, screen, snapshot.bestLapMs, snapshot.mode]);

  const menuVisible = useMemo(() => screen !== 'playing', [screen]);

  const click = (): void => {
    engineRef.current?.playUiClick();
  };

  const applyProfile = (next: PlayerProfile): void => {
    profileRef.current = next;
    setProfile(next);
    saveProfile(next);
  };

  const applySettings = (settings: Settings): void => {
    applyProfile({ ...profile, settings });
  };

  const startMode = (mode: GameMode): void => {
    click();
    engineRef.current?.start(mode);
    setActiveMode(mode);
    setResult(null);
    setScreen('playing');
  };

  const resumeGame = (): void => {
    click();
    engineRef.current?.resume();
    setScreen('playing');
  };

  const restartGame = (): void => {
    click();
    if (screen === 'results') {
      engineRef.current?.start(activeMode);
    } else {
      engineRef.current?.restart();
    }
    setResult(null);
    setScreen('playing');
  };

  const quitToMain = (): void => {
    click();
    engineRef.current?.pause();
    setScreen('main');
  };

  const openSettings = (): void => {
    click();
    setScreen(screen === 'paused' ? 'settingsPause' : 'settingsMain');
  };

  const handleResetData = (): void => {
    click();
    const fresh = resetProfile();
    profileRef.current = fresh;
    setProfile(fresh);
    gameStateStoreRef.current.setSnapshot(createInitialSnapshot(fresh));
    setShowResetConfirm(false);
  };

  return (
    <div className="app-root">
      <div className="scene-root" ref={containerRef} />

      {screen === 'playing' || screen === 'paused' || screen === 'results' ? <HUD snapshot={snapshot} /> : null}

      {menuVisible ? <div className="menu-overlay" /> : null}

      <div className={`menu-layer ${menuVisible ? 'visible' : ''}`}>
        {screen === 'main' ? (
          <MainMenu
            onPlay={() => {
              click();
              setScreen('mode');
            }}
            onSettings={openSettings}
            onGarage={() => {
              click();
              setScreen('garage');
            }}
            onHowToPlay={() => {
              click();
              setScreen('how');
            }}
          />
        ) : null}

        {screen === 'mode' ? (
          <ModeSelect
            raceBestMs={profile.records.bestRaceTime}
            ttBestMs={profile.records.bestLapByMode.timeTrial}
            onRace={() => startMode('race')}
            onTimeTrial={() => startMode('timeTrial')}
            onBack={() => {
              click();
              setScreen('main');
            }}
          />
        ) : null}

        {screen === 'settingsMain' || screen === 'settingsPause' ? (
          <SettingsPanel
            settings={profile.settings}
            onChange={applySettings}
            onBack={() => {
              click();
              setScreen(screen === 'settingsPause' ? 'paused' : 'main');
            }}
            onResetData={() => setShowResetConfirm(true)}
          />
        ) : null}

        {screen === 'garage' ? (
          <GaragePanel
            profile={profile}
            onSkinChange={(skin) => {
              click();
              if (!profile.unlocks.skins[skin]) {
                return;
              }
              applyProfile({ ...profile, selectedSkin: skin });
            }}
            onHandlingChange={(handlingMode) => {
              click();
              applyProfile({ ...profile, handlingMode });
            }}
            onBack={() => {
              click();
              setScreen('main');
            }}
          />
        ) : null}

        {screen === 'how' ? (
          <HowToPlay
            onBack={() => {
              click();
              setScreen('main');
            }}
          />
        ) : null}

        {screen === 'paused' ? (
          <PauseMenu onResume={resumeGame} onRestart={restartGame} onSettings={openSettings} onQuit={quitToMain} />
        ) : null}

        {screen === 'results' && result ? (
          <ResultPanel result={result} bestRaceTime={profile.records.bestRaceTime} onRestart={restartGame} onQuit={quitToMain} />
        ) : null}
      </div>

      {showResetConfirm ? (
        <ConfirmModal
          title="Reset All Data"
          description="This will clear best times, settings, and unlocked skins."
          onConfirm={handleResetData}
          onCancel={() => {
            click();
            setShowResetConfirm(false);
          }}
        />
      ) : null}
    </div>
  );
}

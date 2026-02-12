import * as THREE from 'three';
import { PHYSICS_CONFIG, TRACK_CONFIG } from '../config';
import { AudioManager } from '../audio/AudioManager';
import { FixedStepLoop } from './FixedStepLoop';
import { InputManager } from '../input/InputManager';
import { CarController } from '../physics/CarController';
import { CheckpointSystem } from '../race/CheckpointSystem';
import { createTrackLayout } from '../track/TrackLayout';
import { TrackSystem } from '../track/TrackSystem';
import { SceneRenderer } from '../render/SceneRenderer';
import { CoinSystem } from '../world/CoinSystem';
import { TrafficSystem } from '../world/TrafficSystem';
import type { CompletedRun, EngineSnapshot, GameMode, PlayerProfile } from '../types';

interface GameEngineCallbacks {
  onSnapshot: (snapshot: EngineSnapshot) => void;
  onPauseRequested: () => void;
  onRaceFinished: (result: CompletedRun) => void;
  onCameraModeChanged: (cameraMode: PlayerProfile['settings']['cameraMode']) => void;
}

function getGearLabel(speedKmh: number): string {
  if (speedKmh < 2) return 'N';
  if (speedKmh < 26) return '1';
  if (speedKmh < 52) return '2';
  if (speedKmh < 82) return '3';
  if (speedKmh < 112) return '4';
  if (speedKmh < 145) return '5';
  return '6';
}

export class GameEngine {
  private readonly layout = createTrackLayout();
  private readonly trackSystem = new TrackSystem(this.layout);
  private readonly checkpointSystem = new CheckpointSystem(this.layout.checkpoints);
  private readonly coinSystem = new CoinSystem(this.layout);
  private readonly trafficSystem = new TrafficSystem(this.layout);
  private readonly car = new CarController();
  private readonly input = new InputManager();
  private readonly audio = new AudioManager();
  private readonly scene: SceneRenderer;

  private readonly loop: FixedStepLoop;

  private profile: PlayerProfile;
  private mode: GameMode = 'race';
  private running = false;
  private finished = false;

  private elapsedMs = 0;
  private lapStartMs = 0;
  private lastLapMs: number | null = null;
  private score = 0;
  private offRoadTimer = 0;
  private uiTick = 0;
  private readonly callbacks: GameEngineCallbacks;

  constructor(container: HTMLElement, profile: PlayerProfile, callbacks: GameEngineCallbacks) {
    this.callbacks = callbacks;
    this.profile = structuredClone(profile);
    this.scene = new SceneRenderer(container, this.layout, this.trackSystem, profile.settings, profile.selectedSkin);

    this.loop = new FixedStepLoop(PHYSICS_CONFIG.fixedDt, PHYSICS_CONFIG.maxSubSteps, {
      update: this.update,
      render: this.render,
    });

    this.input.attach();
    this.resetCarToStart();
    this.emitSnapshot();
  }

  interact(): void {
    this.audio.unlock();
  }

  playUiClick(): void {
    this.audio.unlock();
    this.audio.playUiClick();
  }

  setProfile(profile: PlayerProfile): void {
    this.profile = structuredClone(profile);
    this.scene.setCameraMode(this.profile.settings.cameraMode);
    this.scene.setCameraDistance(this.profile.settings.cameraDistance);
    this.scene.setGraphicsQuality(this.profile.settings.graphicsQuality);
    this.scene.setCarSkin(this.profile.selectedSkin);
    this.audio.setVolume(this.profile.settings.volume);
    this.emitSnapshot();
  }

  start(mode: GameMode): void {
    this.interact();
    this.mode = mode;
    this.finished = false;
    this.running = true;
    this.elapsedMs = 0;
    this.lapStartMs = 0;
    this.lastLapMs = null;
    this.score = 0;
    this.offRoadTimer = 0;
    this.uiTick = 0;

    this.checkpointSystem.reset();
    this.coinSystem.reset();
    this.trafficSystem.reset();
    this.resetCarToStart();
    this.input.resetFilters();

    this.scene.setCameraMode(this.profile.settings.cameraMode);
    this.scene.setCameraDistance(this.profile.settings.cameraDistance);
    this.scene.setGraphicsQuality(this.profile.settings.graphicsQuality);
    this.scene.setCarSkin(this.profile.selectedSkin);

    this.audio.setVolume(this.profile.settings.volume);
    this.audio.startEngine();

    this.loop.start();
  }

  restart(): void {
    this.start(this.mode);
  }

  pause(): void {
    if (!this.running) {
      return;
    }
    this.running = false;
    this.loop.stop();
    this.audio.stopEngine();
  }

  resume(): void {
    if (this.running || this.finished) {
      return;
    }
    this.running = true;
    this.loop.start();
    this.audio.startEngine();
  }

  dispose(): void {
    this.pause();
    this.input.detach();
    this.scene.dispose();
    this.audio.dispose();
  }

  private resetCarToStart(): void {
    this.car.respawn(this.layout.startPosition.clone(), this.layout.startHeading);
  }

  private readonly update = (dt: number): void => {
    const actions = this.input.consumeActions();
    if (actions.pausePressed) {
      this.callbacks.onPauseRequested();
    }
    if (actions.cameraTogglePressed) {
      const nextMode = this.profile.settings.cameraMode === 'chase' ? 'hood' : 'chase';
      this.profile.settings.cameraMode = nextMode;
      this.scene.setCameraMode(nextMode);
      this.callbacks.onCameraModeChanged(nextMode);
    }

    if (this.finished) {
      this.car.applyOffRoadDrag();
      return;
    }

    const inputFrame = this.input.getFrame(this.profile.settings.steeringSensitivity, dt);
    this.car.update(dt, inputFrame, this.profile.handlingMode);
    this.trafficSystem.update(dt);

    const trafficCollision = this.trafficSystem.checkPlayerCollision(this.car.state.position);
    if (trafficCollision) {
      this.car.state.position.addScaledVector(trafficCollision.normal, trafficCollision.penetration * 0.4);
      this.car.applyWallBounce(trafficCollision.normal);
      this.score = Math.max(0, this.score - 20);
    }

    const contact = this.trackSystem.findClosest(this.car.state.position);
    if (contact.offRoad) {
      this.offRoadTimer += dt;
      this.car.applyOffRoadDrag();
      this.score = Math.max(0, this.score - 1);
    } else {
      this.offRoadTimer = 0;
    }

    if (contact.collidedWall && contact.correctedPosition) {
      this.car.state.position.copy(contact.correctedPosition);
      this.car.applyWallBounce(contact.normal);
      this.score = Math.max(0, this.score - 8);
    }

    if (contact.outOfBounds || this.offRoadTimer > TRACK_CONFIG.offRoadRespawnSeconds) {
      const checkpointIndex = this.checkpointSystem.getState().lastVisitedCheckpoint;
      const spawn = this.trackSystem.getCheckpointRespawn(checkpointIndex);
      this.car.respawn(spawn.position, spawn.heading);
      this.offRoadTimer = 0;
      this.score = Math.max(0, this.score - 120);
    }

    const coinUpdate = this.coinSystem.update(this.car.state.position, dt, this.mode);
    if (coinUpdate.collectedCount > 0) {
      this.score += coinUpdate.collectedCount * 45;
    }

    this.elapsedMs += dt * 1000;
    const checkpointUpdate = this.checkpointSystem.update(this.car.state.position, dt);
    if (checkpointUpdate.checkpointHit) {
      this.score += 100;
    }

    if (checkpointUpdate.lapCompleted) {
      const lapTime = this.elapsedMs - this.lapStartMs;
      this.lastLapMs = lapTime;
      this.lapStartMs = this.elapsedMs;
      this.score += Math.max(600, Math.round(1600 - lapTime * 0.015));

      const profileBest = this.profile.records.bestLapByMode[this.mode];
      if (profileBest === null || lapTime < profileBest) {
        this.profile.records.bestLapByMode[this.mode] = lapTime;
      }

      if (this.mode === 'race' && checkpointUpdate.completedLaps >= TRACK_CONFIG.lapsForRace) {
        this.finishRace();
      }
    }

    const speedNorm = THREE.MathUtils.clamp(this.car.state.velocity.length() / PHYSICS_CONFIG.maxSpeed, 0, 1);
    this.audio.updateEngine(speedNorm);

    this.uiTick += dt;
    if (this.uiTick >= 1 / 30) {
      this.uiTick = 0;
      this.emitSnapshot();
    }
  };

  private readonly render = (): void => {
    const checkpointIndex = this.checkpointSystem.getState().nextCheckpointIndex;
    const nextCheckpoint = this.layout.checkpoints[checkpointIndex].position;
    const speedNorm = THREE.MathUtils.clamp(this.car.state.velocity.length() / PHYSICS_CONFIG.maxSpeed, 0, 1);

    this.scene.update(this.car.state, nextCheckpoint, speedNorm, this.trafficSystem.getCars(), this.coinSystem.getCoins(), this.elapsedMs);
    this.scene.render(checkpointIndex);
  };

  private finishRace(): void {
    this.finished = true;
    this.running = false;
    this.loop.stop();
    this.audio.stopEngine();

    const result: CompletedRun = {
      mode: this.mode,
      raceTimeMs: this.elapsedMs,
      bestLapMs: this.profile.records.bestLapByMode[this.mode],
      score: this.score,
      laps: this.checkpointSystem.getState().completedLaps,
    };

    this.emitSnapshot();
    this.callbacks.onRaceFinished(result);
  }

  private emitSnapshot(): void {
    const checkpointState = this.checkpointSystem.getState();
    const nextCheckpoint = this.layout.checkpoints[checkpointState.nextCheckpointIndex].position;
    const speed = this.car.getSpeedKmh();
    const coinStats = this.coinSystem.getStats();

    const snapshot: EngineSnapshot = {
      speedKmh: speed,
      gearLabel: getGearLabel(speed),
      mode: this.mode,
      cameraMode: this.profile.settings.cameraMode,
      handlingMode: this.profile.handlingMode,
      steeringSensitivity: this.profile.settings.steeringSensitivity,
      lapDisplay:
        this.mode === 'race'
          ? Math.min(TRACK_CONFIG.lapsForRace, checkpointState.completedLaps + 1)
          : checkpointState.completedLaps + 1,
      totalLaps: this.mode === 'race' ? TRACK_CONFIG.lapsForRace : null,
      completedLaps: checkpointState.completedLaps,
      checkpointIndex: checkpointState.nextCheckpointIndex,
      totalCheckpoints: checkpointState.totalCheckpoints,
      raceTimeMs: this.elapsedMs,
      currentLapTimeMs: this.elapsedMs - this.lapStartMs,
      lastLapTimeMs: this.lastLapMs,
      score: this.score,
      coinsCollected: coinStats.collectedCoins,
      coinsTotal: coinStats.totalCoins,
      bestLapMs: this.profile.records.bestLapByMode[this.mode],
      bestRaceTimeMs: this.profile.records.bestRaceTime,
      nextCheckpointAngle: this.scene.getNextCheckpointAngle(this.car.state, nextCheckpoint),
      offTrack: this.offRoadTimer > 0.1,
      finished: this.finished,
    };

    this.callbacks.onSnapshot(snapshot);
  }
}

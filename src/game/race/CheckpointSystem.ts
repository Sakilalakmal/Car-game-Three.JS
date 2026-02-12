import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';
import type { CheckpointData } from '../track/TrackLayout';

export interface CheckpointUpdate {
  checkpointHit: boolean;
  lapCompleted: boolean;
  completedLaps: number;
  nextCheckpointIndex: number;
  lastVisitedCheckpoint: number;
}

export class CheckpointSystem {
  private nextCheckpointIndex = 1;
  private lastVisitedCheckpoint = 0;
  private completedLaps = 0;
  private triggerLockTime = 0;
  private readonly checkpoints: CheckpointData[];

  constructor(checkpoints: CheckpointData[]) {
    this.checkpoints = checkpoints;
  }

  reset(): void {
    this.nextCheckpointIndex = 1;
    this.lastVisitedCheckpoint = 0;
    this.completedLaps = 0;
    this.triggerLockTime = 0;
  }

  update(position: THREE.Vector3, dt: number): CheckpointUpdate {
    if (this.triggerLockTime > 0) {
      this.triggerLockTime -= dt;
    }

    let checkpointHit = false;
    let lapCompleted = false;
    const target = this.checkpoints[this.nextCheckpointIndex];
    const distance = position.distanceTo(target.position);

    if (distance <= TRACK_CONFIG.checkpointRadius && this.triggerLockTime <= 0) {
      checkpointHit = true;
      this.lastVisitedCheckpoint = this.nextCheckpointIndex;
      this.triggerLockTime = 0.35;

      if (this.nextCheckpointIndex === 0) {
        this.completedLaps += 1;
        lapCompleted = true;
        this.nextCheckpointIndex = 1;
      } else if (this.nextCheckpointIndex === this.checkpoints.length - 1) {
        this.nextCheckpointIndex = 0;
      } else {
        this.nextCheckpointIndex += 1;
      }
    }

    return {
      checkpointHit,
      lapCompleted,
      completedLaps: this.completedLaps,
      nextCheckpointIndex: this.nextCheckpointIndex,
      lastVisitedCheckpoint: this.lastVisitedCheckpoint,
    };
  }

  getState(): { nextCheckpointIndex: number; completedLaps: number; lastVisitedCheckpoint: number; totalCheckpoints: number } {
    return {
      nextCheckpointIndex: this.nextCheckpointIndex,
      completedLaps: this.completedLaps,
      lastVisitedCheckpoint: this.lastVisitedCheckpoint,
      totalCheckpoints: this.checkpoints.length,
    };
  }
}

import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';
import type { TrackLayout } from './TrackLayout';

export interface TrackContact {
  distanceToCenter: number;
  offRoad: boolean;
  collidedWall: boolean;
  outOfBounds: boolean;
  closestPoint: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  correctedPosition: THREE.Vector3 | null;
}

export class TrackSystem {
  readonly roadHalfWidth = TRACK_CONFIG.roadHalfWidth;
  readonly barrierHalfWidth = TRACK_CONFIG.barrierHalfWidth;
  readonly carRadius = 1.2;
  private readonly layout: TrackLayout;

  constructor(layout: TrackLayout) {
    this.layout = layout;
  }

  getLayout(): TrackLayout {
    return this.layout;
  }

  distanceToCenterline(position: THREE.Vector3): number {
    return this.findClosest(position).distanceToCenter;
  }

  findClosest(position: THREE.Vector3): TrackContact {
    const samples = this.layout.samples;
    let bestIndex = 0;
    let bestDistanceSq = Number.POSITIVE_INFINITY;

    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i];
      const dx = position.x - sample.x;
      const dz = position.z - sample.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestDistanceSq) {
        bestDistanceSq = distSq;
        bestIndex = i;
      }
    }

    const closest = samples[bestIndex];
    const prev = samples[(bestIndex - 1 + samples.length) % samples.length];
    const next = samples[(bestIndex + 1) % samples.length];
    const tangent = new THREE.Vector3(next.x - prev.x, 0, next.z - prev.z).normalize();

    const toCar = new THREE.Vector3(position.x - closest.x, 0, position.z - closest.z);
    const distanceToCenter = toCar.length();

    const normal = distanceToCenter > 0.0001 ? toCar.clone().normalize() : new THREE.Vector3(tangent.z, 0, -tangent.x);

    const collisionEdge = this.barrierHalfWidth - this.carRadius;
    const collidedWall = distanceToCenter > collisionEdge;
    const offRoad = distanceToCenter > this.roadHalfWidth;
    const outOfBounds = distanceToCenter > this.barrierHalfWidth + 2.5;

    let correctedPosition: THREE.Vector3 | null = null;
    if (collidedWall) {
      correctedPosition = closest.clone().addScaledVector(normal, collisionEdge);
      correctedPosition.y = TRACK_CONFIG.startYOffset;
    }

    return {
      distanceToCenter,
      offRoad,
      collidedWall,
      outOfBounds,
      closestPoint: new THREE.Vector3(closest.x, TRACK_CONFIG.startYOffset, closest.z),
      tangent,
      normal,
      correctedPosition,
    };
  }

  getCheckpointRespawn(checkpointIndex: number): { position: THREE.Vector3; heading: number } {
    const safeIndex = THREE.MathUtils.clamp(checkpointIndex, 0, this.layout.checkpoints.length - 1);
    const checkpoint = this.layout.checkpoints[safeIndex];
    const position = checkpoint.position.clone().addScaledVector(checkpoint.tangent, 1.8);
    position.y = TRACK_CONFIG.startYOffset;
    const heading = Math.atan2(checkpoint.tangent.x, checkpoint.tangent.z);
    return { position, heading };
  }
}

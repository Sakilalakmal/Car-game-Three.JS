import * as THREE from 'three';
import { TRACK_CONFIG, WORLD_CONFIG } from '../config';
import type { TrackLayout } from '../track/TrackLayout';

export interface TrafficCarState {
  position: THREE.Vector3;
  heading: number;
  speed: number;
  color: number;
}

interface MutableTrafficCarState extends TrafficCarState {
  curveT: number;
  laneOffset: number;
  hitCooldown: number;
}

export interface TrafficCollision {
  normal: THREE.Vector3;
  penetration: number;
}

const TRAFFIC_COLORS = [0x3c8dff, 0xff7347, 0x55d67f, 0xf7d156, 0xbb8dff, 0xff6faa];

export class TrafficSystem {
  private readonly cars: MutableTrafficCarState[] = [];
  private readonly layout: TrackLayout;

  constructor(layout: TrackLayout) {
    this.layout = layout;
    this.buildCars();
  }

  reset(): void {
    for (const car of this.cars) {
      car.hitCooldown = 0;
    }
  }

  update(dt: number): void {
    const approxTrackLength = this.layout.samples.length * 2.6;

    for (const car of this.cars) {
      car.hitCooldown = Math.max(0, car.hitCooldown - dt);
      const normalizedSpeed = car.speed / approxTrackLength;
      car.curveT = (car.curveT + normalizedSpeed * dt) % 1;

      const point = this.layout.curve.getPointAt(car.curveT);
      const tangent = this.layout.curve.getTangentAt(car.curveT).normalize();
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      car.position.copy(point).addScaledVector(side, car.laneOffset);
      car.position.y = TRACK_CONFIG.startYOffset;
      car.heading = Math.atan2(tangent.x, tangent.z);
    }
  }

  checkPlayerCollision(playerPosition: THREE.Vector3): TrafficCollision | null {
    const combinedRadius = WORLD_CONFIG.trafficCollisionRadius + 1.15;
    const combinedRadiusSq = combinedRadius * combinedRadius;

    for (const car of this.cars) {
      if (car.hitCooldown > 0) {
        continue;
      }

      const dx = playerPosition.x - car.position.x;
      const dz = playerPosition.z - car.position.z;
      const distSq = dx * dx + dz * dz;

      if (distSq > combinedRadiusSq) {
        continue;
      }

      const dist = Math.sqrt(Math.max(0.0001, distSq));
      const penetration = combinedRadius - dist;
      const normal = new THREE.Vector3(dx / dist, 0, dz / dist);
      car.hitCooldown = 0.6;

      return {
        normal,
        penetration,
      };
    }

    return null;
  }

  getCars(): readonly TrafficCarState[] {
    return this.cars;
  }

  private buildCars(): void {
    let seed = 4491;
    const rand = (): number => {
      seed = (seed * 22695477 + 1) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < WORLD_CONFIG.trafficCarCount; i += 1) {
      const t = (i / WORLD_CONFIG.trafficCarCount + rand() * 0.08) % 1;
      const speed = THREE.MathUtils.lerp(WORLD_CONFIG.trafficSpeedMin, WORLD_CONFIG.trafficSpeedMax, rand());
      const laneOffset = (rand() - 0.5) * TRACK_CONFIG.roadHalfWidth * 1.1;
      const point = this.layout.curve.getPointAt(t);
      const tangent = this.layout.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      this.cars.push({
        position: new THREE.Vector3(point.x, TRACK_CONFIG.startYOffset, point.z).addScaledVector(side, laneOffset),
        heading: Math.atan2(tangent.x, tangent.z),
        speed,
        color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        curveT: t,
        laneOffset,
        hitCooldown: 0,
      });
    }
  }
}

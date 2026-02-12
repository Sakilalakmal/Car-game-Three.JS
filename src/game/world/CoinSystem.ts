import * as THREE from 'three';
import { TRACK_CONFIG, WORLD_CONFIG } from '../config';
import type { GameMode } from '../types';
import type { TrackLayout } from '../track/TrackLayout';

export interface CoinState {
  readonly position: THREE.Vector3;
  readonly collected: boolean;
  readonly seed: number;
}

export interface CoinUpdateResult {
  collectedCount: number;
  totalCollected: number;
}

interface MutableCoinState {
  position: THREE.Vector3;
  collected: boolean;
  respawnTimer: number;
  seed: number;
}

export class CoinSystem {
  private readonly coins: MutableCoinState[] = [];
  private totalCollected = 0;

  constructor(layout: TrackLayout) {
    const curve = layout.curve;
    let seed = 8011;

    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < WORLD_CONFIG.coinCount; i += 1) {
      const t = (i + 0.5) / WORLD_CONFIG.coinCount;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const laneBias = (rand() - 0.5) * TRACK_CONFIG.roadHalfWidth * 1.25;
      const position = point.clone().addScaledVector(side, laneBias);
      position.y = TRACK_CONFIG.startYOffset + 1.35 + rand() * 0.4;

      this.coins.push({
        position,
        collected: false,
        respawnTimer: 0,
        seed: rand() * Math.PI * 2,
      });
    }
  }

  reset(): void {
    this.totalCollected = 0;
    for (const coin of this.coins) {
      coin.collected = false;
      coin.respawnTimer = 0;
    }
  }

  update(carPosition: THREE.Vector3, dt: number, mode: GameMode): CoinUpdateResult {
    let collectedCount = 0;
    const pickupDistSq = WORLD_CONFIG.coinPickupRadius * WORLD_CONFIG.coinPickupRadius;

    for (const coin of this.coins) {
      if (coin.collected) {
        if (mode === 'timeTrial') {
          coin.respawnTimer -= dt;
          if (coin.respawnTimer <= 0) {
            coin.collected = false;
            coin.respawnTimer = 0;
          }
        }
        continue;
      }

      const dx = coin.position.x - carPosition.x;
      const dz = coin.position.z - carPosition.z;
      if (dx * dx + dz * dz <= pickupDistSq) {
        coin.collected = true;
        coin.respawnTimer = WORLD_CONFIG.coinRespawnSeconds;
        collectedCount += 1;
      }
    }

    this.totalCollected += collectedCount;

    return {
      collectedCount,
      totalCollected: this.totalCollected,
    };
  }

  getCoins(): readonly CoinState[] {
    return this.coins;
  }

  getStats(): { totalCoins: number; collectedCoins: number } {
    return {
      totalCoins: this.coins.length,
      collectedCoins: this.totalCollected,
    };
  }
}


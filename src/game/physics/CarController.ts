import * as THREE from 'three';
import { PHYSICS_CONFIG } from '../config';
import type { HandlingMode } from '../types';
import type { InputFrame } from '../input/InputManager';

export interface CarState {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  heading: number;
  steerAngle: number;
  wheelSpin: number;
}

export class CarController {
  readonly state: CarState = {
    position: new THREE.Vector3(0, 0.6, 0),
    velocity: new THREE.Vector3(),
    heading: 0,
    steerAngle: 0,
    wheelSpin: 0,
  };

  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();

  update(dt: number, input: InputFrame, handlingMode: HandlingMode): void {
    this.forward.set(Math.sin(this.state.heading), 0, Math.cos(this.state.heading));
    this.right.set(this.forward.z, 0, -this.forward.x);

    const speedForward = this.state.velocity.dot(this.forward);
    const speedRight = this.state.velocity.dot(this.right);

    const targetSteer = input.steer * PHYSICS_CONFIG.maxSteerAngle;
    this.state.steerAngle += (targetSteer - this.state.steerAngle) * Math.min(1, dt * PHYSICS_CONFIG.steerRate * 8);

    let engineForce = input.throttle * PHYSICS_CONFIG.acceleration;
    if (input.brake > 0) {
      if (speedForward > 0.4) {
        engineForce -= input.brake * PHYSICS_CONFIG.braking;
      } else {
        engineForce -= input.brake * PHYSICS_CONFIG.acceleration * 0.85;
      }
    }

    if (speedForward < -PHYSICS_CONFIG.reverseSpeed && engineForce < 0) {
      engineForce = 0;
    }

    this.state.velocity.addScaledVector(this.forward, engineForce * dt);

    const speedFactor = THREE.MathUtils.clamp(Math.abs(speedForward) / PHYSICS_CONFIG.maxSpeed, 0, 1);
    const baseGrip = handlingMode === 'grip' ? PHYSICS_CONFIG.lateralGripGrip : PHYSICS_CONFIG.lateralGripArcade;
    const speedGripMultiplier = handlingMode === 'grip' ? 1 - speedFactor * 0.16 : 1 - speedFactor * 0.48;
    const handbrakePenalty = input.handbrake ? 0.4 : 1;
    const lateralGrip = Math.max(0.8, baseGrip * speedGripMultiplier * handbrakePenalty);
    this.state.velocity.addScaledVector(this.right, -speedRight * lateralGrip * dt);

    this.state.velocity.addScaledVector(this.state.velocity, -PHYSICS_CONFIG.rollingResistance * dt * 0.2);
    this.state.velocity.multiplyScalar(1 - Math.min(0.32, PHYSICS_CONFIG.drag * dt * 0.12));

    const absForwardSpeed = Math.abs(speedForward);
    if (absForwardSpeed > 0.5) {
      const turnSpeedFactor = THREE.MathUtils.clamp(absForwardSpeed / 30, 0.2, 1.35);
      const reverseFactor = speedForward >= 0 ? 1 : -0.55;
      this.state.heading += this.state.steerAngle * PHYSICS_CONFIG.baseTurnRate * turnSpeedFactor * reverseFactor * dt;
    }

    const velocityLength = this.state.velocity.length();
    if (velocityLength > PHYSICS_CONFIG.maxSpeed) {
      this.state.velocity.setLength(PHYSICS_CONFIG.maxSpeed);
    }

    this.state.position.addScaledVector(this.state.velocity, dt);
    this.state.position.y = 0.6;

    this.state.wheelSpin += this.getForwardSpeed() / PHYSICS_CONFIG.wheelRadius * dt;
  }

  getForwardSpeed(): number {
    this.forward.set(Math.sin(this.state.heading), 0, Math.cos(this.state.heading));
    return this.state.velocity.dot(this.forward);
  }

  getSpeedKmh(): number {
    return Math.abs(this.state.velocity.length()) * 3.6;
  }

  applyWallBounce(normal: THREE.Vector3): void {
    const outward = this.state.velocity.dot(normal);
    if (outward > 0) {
      this.state.velocity.addScaledVector(normal, -outward * (1 + PHYSICS_CONFIG.wallBounce));
    }
    this.state.velocity.multiplyScalar(0.78);
  }

  applyOffRoadDrag(): void {
    this.state.velocity.multiplyScalar(0.986);
  }

  respawn(position: THREE.Vector3, heading: number): void {
    this.state.position.copy(position);
    this.state.velocity.set(0, 0, 0);
    this.state.heading = heading;
    this.state.steerAngle = 0;
  }
}

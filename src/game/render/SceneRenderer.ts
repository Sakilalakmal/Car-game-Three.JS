import * as THREE from 'three';
import { CAMERA_CONFIG, QUALITY_SETTINGS, WORLD_CONFIG } from '../config';
import type { CameraMode, CarSkinId, GraphicsQuality, Settings } from '../types';
import type { CarState } from '../physics/CarController';
import type { TrackLayout } from '../track/TrackLayout';
import { TrackSystem } from '../track/TrackSystem';
import { CarVisual } from './CarVisual';
import { TrackVisual } from './TrackVisual';
import type { CoinState } from '../world/CoinSystem';
import type { TrafficCarState } from '../world/TrafficSystem';

export class SceneRenderer {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(68, 1, 0.1, 450);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly carVisual: CarVisual;
  private readonly trackVisual: TrackVisual;
  private readonly trafficMesh: THREE.InstancedMesh;
  private readonly coinMesh: THREE.InstancedMesh;

  private readonly chaseLook = new THREE.Vector3();
  private readonly desiredCameraPos = new THREE.Vector3();
  private readonly tempMatrix = new THREE.Matrix4();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly tempScale = new THREE.Vector3(1, 1, 1);
  private readonly tempColor = new THREE.Color();

  private cameraMode: CameraMode;
  private cameraDistance: number;
  private speedFx = 0;
  private readonly container: HTMLElement;

  constructor(container: HTMLElement, layout: TrackLayout, trackSystem: TrackSystem, settings: Settings, skin: CarSkinId) {
    this.container = container;
    const quality = QUALITY_SETTINGS[settings.graphicsQuality];
    this.renderer = new THREE.WebGLRenderer({ antialias: quality.msaa, alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x8bc8ff);
    this.scene.fog = new THREE.Fog(0x9ecaf6, 85, 250);

    const hemi = new THREE.HemisphereLight(0xe5f4ff, 0x3f4a38, 0.88);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.position.set(-35, 52, 28);
    sun.castShadow = quality.shadows;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 420;
    sun.shadow.camera.left = -220;
    sun.shadow.camera.right = 220;
    sun.shadow.camera.top = 220;
    sun.shadow.camera.bottom = -220;
    this.scene.add(sun);

    this.trackVisual = new TrackVisual(layout, trackSystem);
    this.scene.add(this.trackVisual.root);

    this.carVisual = new CarVisual(skin);
    this.scene.add(this.carVisual.root);

    this.trafficMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.7, 1.05, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.35, vertexColors: true }),
      WORLD_CONFIG.trafficCarCount,
    );
    this.trafficMesh.castShadow = true;
    this.trafficMesh.receiveShadow = true;
    this.scene.add(this.trafficMesh);

    this.coinMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.2, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd85d, emissive: 0x896b00, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.28 }),
      WORLD_CONFIG.coinCount,
    );
    this.coinMesh.castShadow = true;
    this.coinMesh.receiveShadow = false;
    this.scene.add(this.coinMesh);

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(320, 32, 20),
      new THREE.MeshBasicMaterial({ color: 0xaad7ff, side: THREE.BackSide }),
    );
    this.scene.add(skyDome);

    this.cameraMode = settings.cameraMode;
    this.cameraDistance = settings.cameraDistance;

    this.camera.position.set(layout.startPosition.x, 7, layout.startPosition.z - 10);
    this.chaseLook.copy(layout.startPosition);

    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    const config = QUALITY_SETTINGS[quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, config.pixelRatio));
    this.renderer.shadowMap.enabled = config.shadows;
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  setCameraDistance(distance: number): void {
    this.cameraDistance = distance;
  }

  setCarSkin(skin: CarSkinId): void {
    this.carVisual.applySkin(skin);
  }

  update(
    carState: CarState,
    nextCheckpoint: THREE.Vector3,
    speedNorm: number,
    trafficCars: readonly TrafficCarState[],
    coins: readonly CoinState[],
    raceTimeMs: number,
  ): void {
    const forward = new THREE.Vector3(Math.sin(carState.heading), 0, Math.cos(carState.heading));
    const side = new THREE.Vector3(forward.z, 0, -forward.x);
    const lateralVelocity = carState.velocity.dot(side);
    this.carVisual.update(carState.position, carState.heading, carState.steerAngle, carState.wheelSpin, lateralVelocity);

    if (this.cameraMode === 'hood') {
      this.desiredCameraPos.copy(carState.position)
        .addScaledVector(forward, 1.08)
        .setY(1.65);
      this.chaseLook.copy(carState.position)
        .addScaledVector(forward, 18)
        .setY(1.85);
    } else {
      this.desiredCameraPos.copy(carState.position)
        .addScaledVector(forward, -this.cameraDistance)
        .addScaledVector(side, -carState.steerAngle * 1.35)
        .setY(4.5 + speedNorm * 1.55);
      this.chaseLook.copy(carState.position)
        .addScaledVector(forward, 6.2)
        .setY(1.9);
    }

    this.camera.position.lerp(this.desiredCameraPos, CAMERA_CONFIG.positionSmoothing);
    this.camera.lookAt(this.chaseLook);

    const baseFov = this.cameraMode === 'hood' ? CAMERA_CONFIG.hoodBaseFov : CAMERA_CONFIG.chaseBaseFov;
    const targetFov = baseFov + speedNorm * CAMERA_CONFIG.speedFovBoost;
    this.camera.fov += (targetFov - this.camera.fov) * CAMERA_CONFIG.fovSmoothing;
    this.camera.updateProjectionMatrix();

    const vectorToCheckpoint = nextCheckpoint.clone().sub(carState.position).normalize();
    const dot = forward.dot(vectorToCheckpoint);
    this.speedFx = THREE.MathUtils.lerp(this.speedFx, dot, 0.03);

    this.updateTrafficVisuals(trafficCars);
    this.updateCoinVisuals(coins, raceTimeMs);
  }

  render(activeCheckpointIndex: number): void {
    this.trackVisual.setActiveCheckpoint(activeCheckpointIndex);
    this.renderer.render(this.scene, this.camera);
  }

  getNextCheckpointAngle(carState: CarState, nextCheckpoint: THREE.Vector3): number {
    const forward = new THREE.Vector2(Math.sin(carState.heading), Math.cos(carState.heading)).normalize();
    const toCheckpoint = new THREE.Vector2(nextCheckpoint.x - carState.position.x, nextCheckpoint.z - carState.position.z).normalize();
    const angle = Math.atan2(forward.x * toCheckpoint.y - forward.y * toCheckpoint.x, forward.x * toCheckpoint.x + forward.y * toCheckpoint.y);
    return angle;
  }

  getSpeedFx(): number {
    return this.speedFx;
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private readonly handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updateTrafficVisuals(cars: readonly TrafficCarState[]): void {
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      this.tempQuat.setFromEuler(new THREE.Euler(0, car.heading, 0));
      this.tempMatrix.compose(
        new THREE.Vector3(car.position.x, car.position.y + 0.35, car.position.z),
        this.tempQuat,
        this.tempScale,
      );
      this.trafficMesh.setMatrixAt(i, this.tempMatrix);
      this.tempColor.setHex(car.color);
      this.trafficMesh.setColorAt(i, this.tempColor);
    }

    this.trafficMesh.count = cars.length;
    this.trafficMesh.instanceMatrix.needsUpdate = true;
    if (this.trafficMesh.instanceColor) {
      this.trafficMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCoinVisuals(coins: readonly CoinState[], raceTimeMs: number): void {
    let visibleCount = 0;
    const spin = raceTimeMs * 0.0032;

    for (const coin of coins) {
      if (coin.collected) {
        continue;
      }

      const bob = Math.sin(spin + coin.seed) * 0.22;
      this.tempQuat.setFromEuler(new THREE.Euler(0, spin + coin.seed, Math.PI / 2));
      this.tempMatrix.compose(
        new THREE.Vector3(coin.position.x, coin.position.y + bob, coin.position.z),
        this.tempQuat,
        this.tempScale,
      );
      this.coinMesh.setMatrixAt(visibleCount, this.tempMatrix);
      visibleCount += 1;
    }

    this.coinMesh.count = visibleCount;
    this.coinMesh.instanceMatrix.needsUpdate = true;
  }
}

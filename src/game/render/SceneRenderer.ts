import * as THREE from "three";
import { CAMERA_CONFIG, QUALITY_SETTINGS, WORLD_CONFIG } from "../config";
import type {
  CameraMode,
  CarSkinId,
  GraphicsQuality,
  Settings,
} from "../types";
import type { CarState } from "../physics/CarController";
import type { TrackLayout } from "../track/TrackLayout";
import { TrackSystem } from "../track/TrackSystem";
import { CarVisual } from "./CarVisual";
import { TrackVisual } from "./TrackVisual";
import type { CoinState } from "../world/CoinSystem";
import type { TrafficCarState } from "../world/TrafficSystem";

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const TRAFFIC_BODY_OFFSET = new THREE.Vector3(0, 0.78, 0);
const TRAFFIC_ROOF_OFFSET = new THREE.Vector3(0, 1.11, -0.18);
const TRAFFIC_NOSE_OFFSET = new THREE.Vector3(0, 0.72, 1.3);
const TRAFFIC_WINDOW_OFFSET = new THREE.Vector3(0, 1.12, -0.14);
const TRAFFIC_WHEEL_OFFSETS = [
  new THREE.Vector3(-0.9, 0.43, 1.27),
  new THREE.Vector3(0.9, 0.43, 1.27),
  new THREE.Vector3(-0.9, 0.43, -1.27),
  new THREE.Vector3(0.9, 0.43, -1.27),
];
const TRAFFIC_HEADLIGHT_OFFSETS = [
  new THREE.Vector3(-0.56, 0.8, 1.95),
  new THREE.Vector3(0.56, 0.8, 1.95),
];
const TRAFFIC_TAILLIGHT_OFFSETS = [
  new THREE.Vector3(-0.56, 0.8, -1.95),
  new THREE.Vector3(0.56, 0.8, -1.95),
];

export class SceneRenderer {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(68, 1, 0.1, 450);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sun: THREE.DirectionalLight;
  private readonly skyDome: THREE.Mesh;
  private readonly carVisual: CarVisual;
  private readonly trackVisual: TrackVisual;
  private readonly trafficBodyMesh: THREE.InstancedMesh;
  private readonly trafficRoofMesh: THREE.InstancedMesh;
  private readonly trafficNoseMesh: THREE.InstancedMesh;
  private readonly trafficWindowMesh: THREE.InstancedMesh;
  private readonly trafficWheelMesh: THREE.InstancedMesh;
  private readonly trafficHeadlightMesh: THREE.InstancedMesh;
  private readonly trafficTaillightMesh: THREE.InstancedMesh;
  private readonly coinMesh: THREE.InstancedMesh;

  private readonly chaseLook = new THREE.Vector3();
  private readonly desiredCameraPos = new THREE.Vector3();
  private readonly tempMatrix = new THREE.Matrix4();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly tempPos = new THREE.Vector3();
  private readonly tempScale = new THREE.Vector3(1, 1, 1);
  private readonly tempColor = new THREE.Color();

  private cameraMode: CameraMode;
  private cameraDistance: number;
  private speedFx = 0;
  private readonly container: HTMLElement;

  constructor(
    container: HTMLElement,
    layout: TrackLayout,
    trackSystem: TrackSystem,
    settings: Settings,
    skin: CarSkinId,
  ) {
    this.container = container;
    const quality = QUALITY_SETTINGS[settings.graphicsQuality];
    this.renderer = new THREE.WebGLRenderer({
      antialias: quality.msaa,
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.renderer.setPixelRatio(this.resolvePixelRatio(quality.pixelRatioCap));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0xc7d5e2);
    this.scene.fog = new THREE.Fog(0xc7d5e2, quality.fogNear, quality.fogFar);

    const hemi = new THREE.HemisphereLight(0xf0f6ff, 0x566848, 0.82);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight(0xfff4df, 1.25);
    this.sun.position.set(-58, 82, 34);
    this.sun.castShadow = quality.shadows;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 460;
    this.sun.shadow.camera.left = -230;
    this.sun.shadow.camera.right = 230;
    this.sun.shadow.camera.top = 230;
    this.sun.shadow.camera.bottom = -230;
    this.sun.shadow.bias = -0.0001;
    this.scene.add(this.sun);

    this.trackVisual = new TrackVisual(layout, trackSystem);
    this.scene.add(this.trackVisual.root);

    this.carVisual = new CarVisual(skin);
    this.scene.add(this.carVisual.root);

    const trafficCount = WORLD_CONFIG.trafficCarCount;
    const trafficBodyMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.3,
      vertexColors: true,
    });
    const trafficRoofMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.28,
      vertexColors: true,
    });
    const trafficWindowMaterial = new THREE.MeshStandardMaterial({
      color: 0xbfd0df,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.46,
    });
    const trafficWheelMaterial = new THREE.MeshStandardMaterial({
      color: 0x171717,
      roughness: 0.8,
      metalness: 0.04,
    });
    const trafficHeadlightMaterial = new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffedb8,
      emissiveIntensity: 1.18,
      roughness: 0.15,
      metalness: 0.1,
    });
    const trafficTaillightMaterial = new THREE.MeshStandardMaterial({
      color: 0xff5656,
      emissive: 0xa31212,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.05,
    });

    this.trafficBodyMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.9, 0.58, 3.9),
      trafficBodyMaterial,
      trafficCount,
    );
    this.trafficRoofMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.55, 0.38, 1.7),
      trafficRoofMaterial,
      trafficCount,
    );
    this.trafficNoseMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.75, 0.32, 1.15),
      trafficBodyMaterial,
      trafficCount,
    );
    this.trafficWindowMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.42, 0.28, 1.48),
      trafficWindowMaterial,
      trafficCount,
    );
    this.trafficWheelMesh = new THREE.InstancedMesh(
      (() => {
        const wheelGeometry = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 14);
        wheelGeometry.rotateZ(Math.PI / 2);
        return wheelGeometry;
      })(),
      trafficWheelMaterial,
      trafficCount * 4,
    );
    this.trafficHeadlightMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.08),
      trafficHeadlightMaterial,
      trafficCount * 2,
    );
    this.trafficTaillightMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.17, 0.11, 0.07),
      trafficTaillightMaterial,
      trafficCount * 2,
    );

    this.trafficBodyMesh.castShadow = true;
    this.trafficBodyMesh.receiveShadow = true;
    this.trafficRoofMesh.castShadow = true;
    this.trafficRoofMesh.receiveShadow = true;
    this.trafficNoseMesh.castShadow = true;
    this.trafficNoseMesh.receiveShadow = true;
    this.trafficWindowMesh.castShadow = false;
    this.trafficWindowMesh.receiveShadow = false;
    this.trafficWheelMesh.castShadow = true;
    this.trafficWheelMesh.receiveShadow = true;
    this.trafficHeadlightMesh.castShadow = false;
    this.trafficTaillightMesh.castShadow = false;

    this.trafficBodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficRoofMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficNoseMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficWindowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficWheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficHeadlightMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficTaillightMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.scene.add(this.trafficBodyMesh);
    this.scene.add(this.trafficRoofMesh);
    this.scene.add(this.trafficNoseMesh);
    this.scene.add(this.trafficWindowMesh);
    this.scene.add(this.trafficWheelMesh);
    this.scene.add(this.trafficHeadlightMesh);
    this.scene.add(this.trafficTaillightMesh);

    this.coinMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.2, 18),
      new THREE.MeshStandardMaterial({
        color: 0xffd85d,
        emissive: 0x896b00,
        emissiveIntensity: 0.45,
        metalness: 0.8,
        roughness: 0.28,
      }),
      WORLD_CONFIG.coinCount,
    );
    this.coinMesh.castShadow = true;
    this.coinMesh.receiveShadow = false;
    this.scene.add(this.coinMesh);

    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(320, 32, 20),
      createSkyMaterial(this.sun.position.clone().normalize()),
    );
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    this.cameraMode = settings.cameraMode;
    this.cameraDistance = settings.cameraDistance;

    this.camera.position.set(
      layout.startPosition.x,
      7,
      layout.startPosition.z - 10,
    );
    this.chaseLook.copy(layout.startPosition);

    window.addEventListener("resize", this.handleResize);
    this.handleResize();
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    const config = QUALITY_SETTINGS[quality];
    this.renderer.setPixelRatio(this.resolvePixelRatio(config.pixelRatioCap));
    this.renderer.shadowMap.enabled = config.shadows;
    this.sun.castShadow = config.shadows;
    const shadowSize = quality === "high" ? 2048 : 1024;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = config.fogNear;
      this.scene.fog.far = config.fogFar;
    }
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
    const forward = new THREE.Vector3(
      Math.sin(carState.heading),
      0,
      Math.cos(carState.heading),
    );
    const side = new THREE.Vector3(forward.z, 0, -forward.x);
    const lateralVelocity = carState.velocity.dot(side);
    this.carVisual.update(
      carState.position,
      carState.heading,
      carState.steerAngle,
      carState.wheelSpin,
      lateralVelocity,
    );

    if (this.cameraMode === "hood") {
      this.desiredCameraPos
        .copy(carState.position)
        .addScaledVector(forward, 1.08)
        .setY(1.65);
      this.chaseLook
        .copy(carState.position)
        .addScaledVector(forward, 18)
        .setY(1.85);
    } else {
      this.desiredCameraPos
        .copy(carState.position)
        .addScaledVector(forward, -this.cameraDistance)
        .addScaledVector(side, -carState.steerAngle * 1.35)
        .setY(4.5 + speedNorm * 1.55);
      this.chaseLook
        .copy(carState.position)
        .addScaledVector(forward, 6.2)
        .setY(1.9);
    }

    this.camera.position.lerp(
      this.desiredCameraPos,
      CAMERA_CONFIG.positionSmoothing,
    );
    this.camera.lookAt(this.chaseLook);
    this.skyDome.position.copy(this.camera.position);

    const baseFov =
      this.cameraMode === "hood"
        ? CAMERA_CONFIG.hoodBaseFov
        : CAMERA_CONFIG.chaseBaseFov;
    const targetFov = baseFov + speedNorm * CAMERA_CONFIG.speedFovBoost;
    this.camera.fov +=
      (targetFov - this.camera.fov) * CAMERA_CONFIG.fovSmoothing;
    this.camera.updateProjectionMatrix();

    const vectorToCheckpoint = nextCheckpoint
      .clone()
      .sub(carState.position)
      .normalize();
    const dot = forward.dot(vectorToCheckpoint);
    this.speedFx = THREE.MathUtils.lerp(this.speedFx, dot, 0.03);

    this.updateTrafficVisuals(trafficCars);
    this.updateCoinVisuals(coins, raceTimeMs);
  }

  render(activeCheckpointIndex: number): void {
    this.trackVisual.setActiveCheckpoint(activeCheckpointIndex);
    this.renderer.render(this.scene, this.camera);
  }

  getNextCheckpointAngle(
    carState: CarState,
    nextCheckpoint: THREE.Vector3,
  ): number {
    const forward = new THREE.Vector2(
      Math.sin(carState.heading),
      Math.cos(carState.heading),
    ).normalize();
    const toCheckpoint = new THREE.Vector2(
      nextCheckpoint.x - carState.position.x,
      nextCheckpoint.z - carState.position.z,
    ).normalize();
    const angle = Math.atan2(
      forward.x * toCheckpoint.y - forward.y * toCheckpoint.x,
      forward.x * toCheckpoint.x + forward.y * toCheckpoint.y,
    );
    return angle;
  }

  getSpeedFx(): number {
    return this.speedFx;
  }

  dispose(): void {
    window.removeEventListener("resize", this.handleResize);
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

  private resolvePixelRatio(cap: number): number {
    return Math.min(Math.max(1, window.devicePixelRatio || 1), cap);
  }

  private updateTrafficVisuals(cars: readonly TrafficCarState[]): void {
    let wheelIndex = 0;
    let lightIndex = 0;

    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      this.tempQuat.setFromAxisAngle(UP_AXIS, car.heading);

      this.composeTrafficPart(
        this.trafficBodyMesh,
        i,
        car.position,
        TRAFFIC_BODY_OFFSET,
      );
      this.composeTrafficPart(
        this.trafficRoofMesh,
        i,
        car.position,
        TRAFFIC_ROOF_OFFSET,
      );
      this.composeTrafficPart(
        this.trafficNoseMesh,
        i,
        car.position,
        TRAFFIC_NOSE_OFFSET,
      );
      this.composeTrafficPart(
        this.trafficWindowMesh,
        i,
        car.position,
        TRAFFIC_WINDOW_OFFSET,
      );

      for (const wheelOffset of TRAFFIC_WHEEL_OFFSETS) {
        this.composeTrafficPart(
          this.trafficWheelMesh,
          wheelIndex,
          car.position,
          wheelOffset,
        );
        wheelIndex += 1;
      }

      for (let j = 0; j < TRAFFIC_HEADLIGHT_OFFSETS.length; j += 1) {
        this.composeTrafficPart(
          this.trafficHeadlightMesh,
          lightIndex,
          car.position,
          TRAFFIC_HEADLIGHT_OFFSETS[j],
        );
        this.composeTrafficPart(
          this.trafficTaillightMesh,
          lightIndex,
          car.position,
          TRAFFIC_TAILLIGHT_OFFSETS[j],
        );
        lightIndex += 1;
      }

      this.tempColor.setHex(car.color);
      this.trafficBodyMesh.setColorAt(i, this.tempColor);
      this.tempColor.multiplyScalar(0.92);
      this.trafficNoseMesh.setColorAt(i, this.tempColor);
      this.tempColor.multiplyScalar(0.84);
      this.trafficRoofMesh.setColorAt(i, this.tempColor);
    }

    this.trafficBodyMesh.count = cars.length;
    this.trafficRoofMesh.count = cars.length;
    this.trafficNoseMesh.count = cars.length;
    this.trafficWindowMesh.count = cars.length;
    this.trafficWheelMesh.count = wheelIndex;
    this.trafficHeadlightMesh.count = lightIndex;
    this.trafficTaillightMesh.count = lightIndex;

    this.trafficBodyMesh.instanceMatrix.needsUpdate = true;
    this.trafficRoofMesh.instanceMatrix.needsUpdate = true;
    this.trafficNoseMesh.instanceMatrix.needsUpdate = true;
    this.trafficWindowMesh.instanceMatrix.needsUpdate = true;
    this.trafficWheelMesh.instanceMatrix.needsUpdate = true;
    this.trafficHeadlightMesh.instanceMatrix.needsUpdate = true;
    this.trafficTaillightMesh.instanceMatrix.needsUpdate = true;

    if (this.trafficBodyMesh.instanceColor) {
      this.trafficBodyMesh.instanceColor.needsUpdate = true;
    }
    if (this.trafficRoofMesh.instanceColor) {
      this.trafficRoofMesh.instanceColor.needsUpdate = true;
    }
    if (this.trafficNoseMesh.instanceColor) {
      this.trafficNoseMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCoinVisuals(
    coins: readonly CoinState[],
    raceTimeMs: number,
  ): void {
    let visibleCount = 0;
    const spin = raceTimeMs * 0.0032;

    for (const coin of coins) {
      if (coin.collected) {
        continue;
      }

      const bob = Math.sin(spin + coin.seed) * 0.22;
      this.tempQuat.setFromEuler(
        new THREE.Euler(0, spin + coin.seed, Math.PI / 2),
      );
      this.tempMatrix.compose(
        new THREE.Vector3(
          coin.position.x,
          coin.position.y + bob,
          coin.position.z,
        ),
        this.tempQuat,
        this.tempScale,
      );
      this.coinMesh.setMatrixAt(visibleCount, this.tempMatrix);
      visibleCount += 1;
    }

    this.coinMesh.count = visibleCount;
    this.coinMesh.instanceMatrix.needsUpdate = true;
  }

  private composeTrafficPart(
    mesh: THREE.InstancedMesh,
    index: number,
    carPosition: THREE.Vector3,
    localOffset: THREE.Vector3,
  ): void {
    this.tempPos
      .copy(localOffset)
      .applyQuaternion(this.tempQuat)
      .add(carPosition);
    this.tempMatrix.compose(this.tempPos, this.tempQuat, this.tempScale);
    mesh.setMatrixAt(index, this.tempMatrix);
  }
}

function createSkyMaterial(sunDirection: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x5d87b5) },
      horizonColor: { value: new THREE.Color(0xc9dde9) },
      bottomColor: { value: new THREE.Color(0xf0ece0) },
      sunColor: { value: new THREE.Color(0xfff0cb) },
      sunDirection: { value: sunDirection.normalize() },
      haze: { value: 0.33 },
      sunStrength: { value: 0.58 },
    },
    vertexShader: `
varying vec3 vDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`,
    fragmentShader: `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 bottomColor;
uniform vec3 sunColor;
uniform vec3 sunDirection;
uniform float haze;
uniform float sunStrength;
varying vec3 vDir;

void main() {
  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 sky = mix(bottomColor, horizonColor, smoothstep(0.0, 0.46, h));
  sky = mix(sky, topColor, smoothstep(0.36, 1.0, h));

  float sunAmount = max(dot(normalize(vDir), normalize(sunDirection)), 0.0);
  float sunDisk = pow(sunAmount, 420.0) * sunStrength;
  float sunGlow = pow(sunAmount, 8.0) * 0.2;
  float hazeBand = 1.0 - abs(vDir.y);
  sky += vec3(0.16, 0.15, 0.13) * hazeBand * haze;
  sky += sunColor * (sunDisk + sunGlow);

  gl_FragColor = vec4(sky, 1.0);
}
`,
  });
}

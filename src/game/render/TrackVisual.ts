import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';
import type { TrackLayout } from '../track/TrackLayout';
import { TrackSystem } from '../track/TrackSystem';

function createStrip(samples: THREE.Vector3[], halfWidth: number, y: number): THREE.BufferGeometry {
  const count = samples.length;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    const prev = samples[(i - 1 + count) % count];
    const curr = samples[i];
    const next = samples[(i + 1) % count];

    tangent.set(next.x - prev.x, 0, next.z - prev.z).normalize();
    normal.set(-tangent.z, 0, tangent.x).normalize();

    const left = curr.clone().addScaledVector(normal, halfWidth);
    const right = curr.clone().addScaledVector(normal, -halfWidth);
    left.y = y;
    right.y = y;

    const pIndex = i * 6;
    positions[pIndex + 0] = left.x;
    positions[pIndex + 1] = left.y;
    positions[pIndex + 2] = left.z;
    positions[pIndex + 3] = right.x;
    positions[pIndex + 4] = right.y;
    positions[pIndex + 5] = right.z;

    const uIndex = i * 4;
    uvs[uIndex + 0] = 0;
    uvs[uIndex + 1] = i / count;
    uvs[uIndex + 2] = 1;
    uvs[uIndex + 3] = i / count;

    const nextRow = ((i + 1) % count) * 2;
    const row = i * 2;
    indices.push(row, row + 1, nextRow);
    indices.push(row + 1, nextRow + 1, nextRow);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class TrackVisual {
  readonly root = new THREE.Group();
  private readonly checkpointMeshes: THREE.Mesh[] = [];

  constructor(layout: TrackLayout, trackSystem: TrackSystem) {
    const boundsRadius = layout.samples.reduce((max, sample) => Math.max(max, Math.hypot(sample.x, sample.z)), 0);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(boundsRadius + TRACK_CONFIG.barrierHalfWidth + 54, 120),
      new THREE.MeshStandardMaterial({ color: 0x2d5e34, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    const shoulderGeom = createStrip(layout.samples, TRACK_CONFIG.barrierHalfWidth, 0.06);
    const shoulder = new THREE.Mesh(
      shoulderGeom,
      new THREE.MeshStandardMaterial({ color: 0x596266, roughness: 0.92, metalness: 0.02 }),
    );
    shoulder.receiveShadow = true;
    this.root.add(shoulder);

    const roadGeom = createStrip(layout.samples, TRACK_CONFIG.roadHalfWidth, 0.08);
    const road = new THREE.Mesh(
      roadGeom,
      new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.82, metalness: 0.15 }),
    );
    road.receiveShadow = true;
    this.root.add(road);

    const lane = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(layout.samples.map((p) => p.clone().setY(0.11))),
      new THREE.LineBasicMaterial({ color: 0xfff4a0, linewidth: 1 }),
    );
    this.root.add(lane);

    this.addBarriers(layout.samples);
    this.addCheckpoints(layout);
    this.addStartLine(layout);
    this.addBridges(layout);
    this.addDecorations(trackSystem);
  }

  setActiveCheckpoint(index: number): void {
    this.checkpointMeshes.forEach((mesh, i) => {
      const material = mesh.material as THREE.MeshBasicMaterial;
      if (i === index) {
        material.color.setHex(0x50fff0);
        material.opacity = 0.85;
      } else {
        material.color.setHex(0xffce54);
        material.opacity = 0.32;
      }
    });
  }

  private addBarriers(samples: THREE.Vector3[]): void {
    const box = new THREE.BoxGeometry(0.8, 1.4, 2.7);
    const material = new THREE.MeshStandardMaterial({ color: 0xe0e4ea, roughness: 0.4, metalness: 0.3 });

    const step = 6;
    const count = Math.floor(samples.length / step) * 2;
    const barriers = new THREE.InstancedMesh(box, material, count);
    barriers.castShadow = true;
    barriers.receiveShadow = true;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();

    let instanceIndex = 0;
    for (let i = 0; i < samples.length; i += step) {
      const prev = samples[(i - 1 + samples.length) % samples.length];
      const curr = samples[i];
      const next = samples[(i + 1) % samples.length];

      tangent.set(next.x - prev.x, 0, next.z - prev.z).normalize();
      normal.set(-tangent.z, 0, tangent.x).normalize();
      const heading = Math.atan2(tangent.x, tangent.z);
      quaternion.setFromEuler(new THREE.Euler(0, heading, 0));

      const left = curr.clone().addScaledVector(normal, TRACK_CONFIG.barrierHalfWidth + 0.35).setY(0.7);
      matrix.compose(left, quaternion, scale);
      barriers.setMatrixAt(instanceIndex, matrix);
      instanceIndex += 1;

      const right = curr.clone().addScaledVector(normal, -TRACK_CONFIG.barrierHalfWidth - 0.35).setY(0.7);
      matrix.compose(right, quaternion, scale);
      barriers.setMatrixAt(instanceIndex, matrix);
      instanceIndex += 1;
    }

    this.root.add(barriers);
  }

  private addCheckpoints(layout: TrackLayout): void {
    for (const checkpoint of layout.checkpoints) {
      const postMaterial = new THREE.MeshStandardMaterial({ color: 0xe2eef9, roughness: 0.32 });
      const beamMaterial = new THREE.MeshStandardMaterial({ color: 0x96d2ff, roughness: 0.26, metalness: 0.35 });
      const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.2, 0.34), postMaterial);
      const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.2, 0.34), postMaterial);
      const side = new THREE.Vector3(-checkpoint.tangent.z, 0, checkpoint.tangent.x).normalize();
      leftPost.position.copy(checkpoint.position.clone().addScaledVector(side, TRACK_CONFIG.roadHalfWidth * 0.9));
      rightPost.position.copy(checkpoint.position.clone().addScaledVector(side, -TRACK_CONFIG.roadHalfWidth * 0.9));
      leftPost.position.y = 2.1;
      rightPost.position.y = 2.1;
      leftPost.castShadow = true;
      rightPost.castShadow = true;
      this.root.add(leftPost);
      this.root.add(rightPost);

      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(TRACK_CONFIG.roadHalfWidth * 1.82, 0.24, 0.44),
        beamMaterial,
      );
      beam.position.copy(checkpoint.position);
      beam.position.y = 4.1;
      beam.rotation.y = Math.atan2(checkpoint.tangent.x, checkpoint.tangent.z);
      beam.castShadow = true;
      this.root.add(beam);
    }
  }

  private addStartLine(layout: TrackLayout): void {
    const start = layout.checkpoints[0];
    const side = new THREE.Vector3(-start.tangent.z, 0, start.tangent.x).normalize();
    const stripeGroup = new THREE.Group();

    for (let i = -8; i < 8; i += 1) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.02, 0.55),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf6f6f7 : 0x2b2f33, roughness: 0.45 }),
      );
      const offset = side.clone().multiplyScalar(i);
      stripe.position.copy(start.position.clone().add(offset));
      stripe.position.y = 0.1;
      stripe.rotation.y = Math.atan2(start.tangent.x, start.tangent.z);
      stripeGroup.add(stripe);
    }

    this.root.add(stripeGroup);
  }

  private addDecorations(trackSystem: TrackSystem): void {
    const treeTopGeom = new THREE.ConeGeometry(1.6, 3.8, 8);
    const treeTopMat = new THREE.MeshStandardMaterial({ color: 0x2f8a47, roughness: 0.95 });
    const treeTrunkGeom = new THREE.CylinderGeometry(0.26, 0.32, 1.7, 8);
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x694a2f, roughness: 0.9 });
    const rockGeom = new THREE.DodecahedronGeometry(0.8, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6a6d71, roughness: 0.86 });

    const trees = new THREE.InstancedMesh(treeTopGeom, treeTopMat, 140);
    const trunks = new THREE.InstancedMesh(treeTrunkGeom, treeTrunkMat, 140);
    const rocks = new THREE.InstancedMesh(rockGeom, rockMat, 70);

    trees.castShadow = true;
    trunks.castShadow = true;
    rocks.castShadow = true;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromEuler(new THREE.Euler(0, 0, 0));

    let treeCount = 0;
    let rockCount = 0;
    let seed = 1337;

    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let attempt = 0; attempt < 1200; attempt += 1) {
      const x = rand() * 420 - 210;
      const z = rand() * 420 - 210;
      const probe = new THREE.Vector3(x, 0, z);
      const dist = trackSystem.distanceToCenterline(probe);
      if (dist < TRACK_CONFIG.barrierHalfWidth + 8.5) {
        continue;
      }

      if (treeCount < 140) {
        const scale = 0.7 + rand() * 1.25;
        matrix.compose(new THREE.Vector3(x, 3 * scale, z), quaternion, new THREE.Vector3(scale, scale, scale));
        trees.setMatrixAt(treeCount, matrix);
        matrix.compose(new THREE.Vector3(x, 0.9 * scale, z), quaternion, new THREE.Vector3(scale, scale, scale));
        trunks.setMatrixAt(treeCount, matrix);
        treeCount += 1;
      } else if (rockCount < 70) {
        const rockScale = 0.6 + rand() * 1.5;
        matrix.compose(new THREE.Vector3(x, 0.5 * rockScale, z), quaternion, new THREE.Vector3(rockScale, rockScale * 0.8, rockScale));
        rocks.setMatrixAt(rockCount, matrix);
        rockCount += 1;
      }

      if (treeCount >= 140 && rockCount >= 70) {
        break;
      }
    }

    trees.count = treeCount;
    trunks.count = treeCount;
    rocks.count = rockCount;

    this.root.add(trees);
    this.root.add(trunks);
    this.root.add(rocks);
  }

  private addBridges(layout: TrackLayout): void {
    const deckMaterial = new THREE.MeshStandardMaterial({ color: 0x4a5866, roughness: 0.55, metalness: 0.18 });
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0xaec2d1, roughness: 0.3, metalness: 0.4 });
    const supportMaterial = new THREE.MeshStandardMaterial({ color: 0x6a7683, roughness: 0.7, metalness: 0.15 });

    const bridgeIndices = [Math.floor(layout.samples.length * 0.16), Math.floor(layout.samples.length * 0.56)];
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();

    for (const index of bridgeIndices) {
      const prev = layout.samples[(index - 1 + layout.samples.length) % layout.samples.length];
      const center = layout.samples[index];
      const next = layout.samples[(index + 1) % layout.samples.length];
      tangent.set(next.x - prev.x, 0, next.z - prev.z).normalize();
      normal.set(-tangent.z, 0, tangent.x).normalize();

      const heading = Math.atan2(tangent.x, tangent.z) + Math.PI / 2;
      quat.setFromEuler(new THREE.Euler(0, heading, 0));
      const deckLength = TRACK_CONFIG.roadHalfWidth * 2 + 8;
      const deckHeight = 6.1;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckLength, 0.75, 5.4), deckMaterial);
      deck.position.set(center.x, deckHeight, center.z);
      deck.quaternion.copy(quat);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.root.add(deck);

      const railOffsetZ = 2.3;
      const leftRail = new THREE.Mesh(new THREE.BoxGeometry(deckLength - 0.8, 0.22, 0.28), railMaterial);
      leftRail.position.set(center.x, deckHeight + 0.55, center.z);
      leftRail.quaternion.copy(quat);
      leftRail.position.addScaledVector(tangent, railOffsetZ);
      this.root.add(leftRail);

      const rightRail = leftRail.clone();
      rightRail.position.addScaledVector(tangent, -railOffsetZ * 2);
      this.root.add(rightRail);

      const supportOffsets = [-0.42, 0.42];
      for (const nMul of supportOffsets) {
        const supportBase = center.clone().addScaledVector(normal, (deckLength * 0.5 - 1.2) * nMul / 0.42);
        const support = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.6, 1.15), supportMaterial);
        support.position.set(supportBase.x, 2.75, supportBase.z);
        support.castShadow = true;
        support.receiveShadow = true;
        this.root.add(support);
      }

      const braces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 3.4, 0.26), railMaterial, 4);
      const braceScale = new THREE.Vector3(1, 1, 1);
      const braceOffsets = [-0.35, -0.1, 0.1, 0.35];
      braceOffsets.forEach((offset, braceIndex) => {
        const pos = center.clone().addScaledVector(normal, deckLength * 0.5 * offset).addScaledVector(tangent, -2.2);
        pos.y = 4.35;
        matrix.compose(pos, quat, braceScale);
        braces.setMatrixAt(braceIndex, matrix);
      });
      braces.castShadow = true;
      this.root.add(braces);
    }
  }
}

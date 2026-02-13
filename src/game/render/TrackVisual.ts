import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';
import type { TrackLayout } from '../track/TrackLayout';
import { TrackSystem } from '../track/TrackSystem';

function createStrip(samples: THREE.Vector3[], halfWidth: number, y: number, centerOffset = 0): THREE.BufferGeometry {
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

    const centerX = curr.x + normal.x * centerOffset;
    const centerZ = curr.z + normal.z * centerOffset;
    const leftX = centerX + normal.x * halfWidth;
    const leftZ = centerZ + normal.z * halfWidth;
    const rightX = centerX - normal.x * halfWidth;
    const rightZ = centerZ - normal.z * halfWidth;

    const pIndex = i * 6;
    positions[pIndex + 0] = leftX;
    positions[pIndex + 1] = y;
    positions[pIndex + 2] = leftZ;
    positions[pIndex + 3] = rightX;
    positions[pIndex + 4] = y;
    positions[pIndex + 5] = rightZ;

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

function estimateTrackLength(samples: THREE.Vector3[]): number {
  let total = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const current = samples[i];
    const next = samples[(i + 1) % samples.length];
    total += current.distanceTo(next);
  }
  return total;
}

function seededRandomFactory(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0xffffffff;
  };
}

function createAsphaltTextures(): { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const size = 512;
  const rand = seededRandomFactory(9171);

  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = size;
  mapCanvas.height = size;
  const mapCtx = mapCanvas.getContext('2d');
  if (!mapCtx) {
    throw new Error('2D canvas context is unavailable.');
  }
  mapCtx.fillStyle = '#16181b';
  mapCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 22000; i += 1) {
    const shade = 26 + Math.floor(rand() * 25);
    const alpha = 0.12 + rand() * 0.23;
    mapCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 2}, ${alpha})`;
    mapCtx.fillRect(rand() * size, rand() * size, 1 + rand() * 1.7, 1 + rand() * 1.7);
  }

  mapCtx.strokeStyle = 'rgba(42, 43, 45, 0.24)';
  for (let i = 0; i < 78; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const length = 12 + rand() * 44;
    const angle = rand() * Math.PI * 2;
    mapCtx.lineWidth = 0.5 + rand() * 1.1;
    mapCtx.beginPath();
    mapCtx.moveTo(x, y);
    mapCtx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    mapCtx.stroke();
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  if (!roughCtx) {
    throw new Error('2D canvas context is unavailable.');
  }
  roughCtx.fillStyle = 'rgb(232, 232, 232)';
  roughCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18000; i += 1) {
    const value = 186 + Math.floor(rand() * 55);
    roughCtx.fillStyle = `rgba(${value}, ${value}, ${value}, ${0.18 + rand() * 0.25})`;
    roughCtx.fillRect(rand() * size, rand() * size, 1 + rand() * 1.8, 1 + rand() * 1.8);
  }

  const albedo = new THREE.CanvasTexture(mapCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, roughness };
}

function createGroundTextures(): { map: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const size = 512;
  const rand = seededRandomFactory(12017);

  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = size;
  mapCanvas.height = size;
  const mapCtx = mapCanvas.getContext('2d');
  if (!mapCtx) {
    throw new Error('2D canvas context is unavailable.');
  }

  mapCtx.fillStyle = '#2f5836';
  mapCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 17000; i += 1) {
    const r = 44 + Math.floor(rand() * 28);
    const g = 83 + Math.floor(rand() * 55);
    const b = 40 + Math.floor(rand() * 28);
    mapCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.2 + rand() * 0.26})`;
    mapCtx.fillRect(rand() * size, rand() * size, 2 + rand() * 2.6, 2 + rand() * 2.6);
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  if (!roughCtx) {
    throw new Error('2D canvas context is unavailable.');
  }

  roughCtx.fillStyle = 'rgb(226, 226, 226)';
  roughCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16000; i += 1) {
    const v = 176 + Math.floor(rand() * 74);
    roughCtx.fillStyle = `rgba(${v}, ${v}, ${v}, ${0.18 + rand() * 0.24})`;
    roughCtx.fillRect(rand() * size, rand() * size, 2 + rand() * 3.2, 2 + rand() * 3.2);
  }

  const map = new THREE.CanvasTexture(mapCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;

  return { map, roughness };
}

export class TrackVisual {
  readonly root = new THREE.Group();
  private readonly checkpointMeshes: THREE.Mesh[] = [];

  constructor(layout: TrackLayout, trackSystem: TrackSystem) {
    const trackLength = estimateTrackLength(layout.samples);
    const boundsRadius = layout.samples.reduce((max, sample) => Math.max(max, Math.hypot(sample.x, sample.z)), 0);
    const groundTextures = createGroundTextures();
    groundTextures.map.repeat.set(18, 18);
    groundTextures.roughness.repeat.set(18, 18);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(boundsRadius + TRACK_CONFIG.barrierHalfWidth + 54, 120),
      new THREE.MeshStandardMaterial({
        color: 0x3f5f3f,
        map: groundTextures.map,
        roughnessMap: groundTextures.roughness,
        roughness: 0.96,
        metalness: 0.01,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    const shoulderGeom = createStrip(layout.samples, TRACK_CONFIG.barrierHalfWidth, 0.06);
    const shoulder = new THREE.Mesh(
      shoulderGeom,
      new THREE.MeshStandardMaterial({ color: 0x4f5559, roughness: 0.93, metalness: 0.03 }),
    );
    shoulder.receiveShadow = true;
    this.root.add(shoulder);

    const asphaltTextures = createAsphaltTextures();
    asphaltTextures.albedo.repeat.set(3.2, trackLength / 17);
    asphaltTextures.roughness.repeat.set(3.2, trackLength / 17);
    const roadGeom = createStrip(layout.samples, TRACK_CONFIG.roadHalfWidth, 0.08);
    const road = new THREE.Mesh(
      roadGeom,
      new THREE.MeshStandardMaterial({
        color: 0x17181b,
        map: asphaltTextures.albedo,
        roughnessMap: asphaltTextures.roughness,
        roughness: 0.91,
        metalness: 0.03,
      }),
    );
    road.receiveShadow = true;
    this.root.add(road);

    this.addRoadMarkings(layout);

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

  private addRoadMarkings(layout: TrackLayout): void {
    const lineMaterial = new THREE.MeshStandardMaterial({
      color: 0xf5f5f1,
      roughness: 0.54,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const centerMaterial = new THREE.MeshStandardMaterial({
      color: 0xf6df8c,
      roughness: 0.52,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const edgeOffset = TRACK_CONFIG.roadHalfWidth - 0.55;
    const lineHalfWidth = 0.12;
    const leftEdge = new THREE.Mesh(createStrip(layout.samples, lineHalfWidth, 0.102, edgeOffset), lineMaterial);
    const rightEdge = new THREE.Mesh(createStrip(layout.samples, lineHalfWidth, 0.102, -edgeOffset), lineMaterial);
    leftEdge.receiveShadow = true;
    rightEdge.receiveShadow = true;
    this.root.add(leftEdge);
    this.root.add(rightEdge);

    const dashStep = 4;
    const dashMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.28, 0.024, 3.1),
      centerMaterial,
      Math.ceil(layout.samples.length / dashStep),
    );
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const tangent = new THREE.Vector3();
    let dashCount = 0;
    for (let i = 0; i < layout.samples.length; i += dashStep) {
      if (Math.floor(i / dashStep) % 2 === 1) {
        continue;
      }
      const prev = layout.samples[(i - 1 + layout.samples.length) % layout.samples.length];
      const curr = layout.samples[i];
      const next = layout.samples[(i + 1) % layout.samples.length];
      tangent.set(next.x - prev.x, 0, next.z - prev.z).normalize();
      quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(tangent.x, tangent.z), 0));
      matrix.compose(new THREE.Vector3(curr.x, 0.104, curr.z), quaternion, scale);
      dashMesh.setMatrixAt(dashCount, matrix);
      dashCount += 1;
    }
    dashMesh.count = dashCount;
    dashMesh.receiveShadow = true;
    this.root.add(dashMesh);

    const crossCount = layout.checkpoints.filter((_, index) => index === 0 || index % 3 === 0).length;
    const crossMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(TRACK_CONFIG.roadHalfWidth * 1.76, 0.022, 0.2),
      lineMaterial,
      crossCount,
    );
    let crossIndex = 0;
    for (let i = 0; i < layout.checkpoints.length; i += 1) {
      if (i !== 0 && i % 3 !== 0) {
        continue;
      }
      const checkpoint = layout.checkpoints[i];
      quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(checkpoint.tangent.x, checkpoint.tangent.z), 0));
      matrix.compose(
        checkpoint.position.clone().addScaledVector(checkpoint.tangent, i === 0 ? 0 : 1.4).setY(0.106),
        quaternion,
        scale,
      );
      crossMesh.setMatrixAt(crossIndex, matrix);
      crossIndex += 1;
    }
    crossMesh.count = crossIndex;
    crossMesh.receiveShadow = true;
    this.root.add(crossMesh);
  }

  private addBarriers(samples: THREE.Vector3[]): void {
    const postGeom = new THREE.BoxGeometry(0.16, 0.92, 0.16);
    const railGeom = new THREE.BoxGeometry(0.22, 0.24, 1);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xaeb8c1, roughness: 0.42, metalness: 0.36 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xc4ced7, roughness: 0.32, metalness: 0.5 });

    const step = 4;
    const count = Math.ceil(samples.length / step) * 2;
    const posts = new THREE.InstancedMesh(postGeom, postMat, count);
    const rails = new THREE.InstancedMesh(railGeom, railMat, count);
    posts.castShadow = true;
    posts.receiveShadow = true;
    rails.castShadow = true;
    rails.receiveShadow = true;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const railScale = new THREE.Vector3(1, 1, 1);
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const position = new THREE.Vector3();

    let instanceIndex = 0;
    for (let i = 0; i < samples.length; i += step) {
      const prev = samples[(i - 1 + samples.length) % samples.length];
      const curr = samples[i];
      const next = samples[(i + step) % samples.length];

      tangent.set(next.x - prev.x, 0, next.z - prev.z).normalize();
      normal.set(-tangent.z, 0, tangent.x).normalize();
      const heading = Math.atan2(tangent.x, tangent.z);
      quaternion.setFromEuler(new THREE.Euler(0, heading, 0));
      const segmentLength = Math.max(1.8, curr.distanceTo(next));

      for (let side = -1; side <= 1; side += 2) {
        position.copy(curr).addScaledVector(normal, (TRACK_CONFIG.barrierHalfWidth + 0.75) * side);
        position.y = 0.48;
        matrix.compose(position, quaternion, scale);
        posts.setMatrixAt(instanceIndex, matrix);

        position.addScaledVector(tangent, segmentLength * 0.5);
        position.y = 0.74;
        railScale.set(1, 1, segmentLength);
        matrix.compose(position, quaternion, railScale);
        rails.setMatrixAt(instanceIndex, matrix);

        instanceIndex += 1;
      }
    }

    posts.count = instanceIndex;
    rails.count = instanceIndex;
    this.root.add(rails);
    this.root.add(posts);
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
    const trunkGeom = new THREE.CylinderGeometry(0.22, 0.3, 1.85, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4b2a, roughness: 0.92 });
    const foliageLowerGeom = new THREE.ConeGeometry(2.1, 3.8, 7);
    const foliageUpperGeom = new THREE.ConeGeometry(1.55, 2.9, 7);
    const foliageLowerMat = new THREE.MeshStandardMaterial({ color: 0x2d7540, roughness: 0.93 });
    const foliageUpperMat = new THREE.MeshStandardMaterial({ color: 0x356f38, roughness: 0.92 });
    const rockGeom = new THREE.IcosahedronGeometry(0.86, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x666a70, roughness: 0.88, metalness: 0.04 });

    const maxTrees = 150;
    const maxRocks = 90;
    const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, maxTrees);
    const foliageLower = new THREE.InstancedMesh(foliageLowerGeom, foliageLowerMat, maxTrees);
    const foliageUpper = new THREE.InstancedMesh(foliageUpperGeom, foliageUpperMat, maxTrees);
    const rocks = new THREE.InstancedMesh(rockGeom, rockMat, maxRocks);

    trunks.castShadow = true;
    foliageLower.castShadow = true;
    foliageUpper.castShadow = true;
    rocks.castShadow = true;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const position = new THREE.Vector3();
    const probe = new THREE.Vector3();

    let treeCount = 0;
    let rockCount = 0;
    const rand = seededRandomFactory(1337);

    for (let attempt = 0; attempt < 1500; attempt += 1) {
      const x = rand() * 430 - 215;
      const z = rand() * 430 - 215;
      probe.set(x, 0, z);
      const dist = trackSystem.distanceToCenterline(probe);
      if (dist < TRACK_CONFIG.barrierHalfWidth + 8.8) {
        continue;
      }

      if (treeCount < maxTrees) {
        const s = 0.74 + rand() * 1.3;
        quaternion.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));

        position.set(x, 0.95 * s, z);
        scale.set(0.62 * s, 1.05 * s, 0.62 * s);
        matrix.compose(position, quaternion, scale);
        trunks.setMatrixAt(treeCount, matrix);

        position.set(x, 2.8 * s, z);
        scale.set(1.15 * s, 1.05 * s, 1.15 * s);
        matrix.compose(position, quaternion, scale);
        foliageLower.setMatrixAt(treeCount, matrix);

        position.set(x, 4.45 * s, z);
        scale.set(0.92 * s, 0.95 * s, 0.92 * s);
        matrix.compose(position, quaternion, scale);
        foliageUpper.setMatrixAt(treeCount, matrix);

        treeCount += 1;
      } else if (rockCount < maxRocks) {
        const rockScale = 0.58 + rand() * 1.45;
        quaternion.setFromEuler(new THREE.Euler(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5));
        position.set(x, 0.48 * rockScale, z);
        scale.set(rockScale, rockScale * (0.72 + rand() * 0.35), rockScale * (0.85 + rand() * 0.3));
        matrix.compose(position, quaternion, scale);
        rocks.setMatrixAt(rockCount, matrix);
        rockCount += 1;
      }

      if (treeCount >= maxTrees && rockCount >= maxRocks) {
        break;
      }
    }

    trunks.count = treeCount;
    foliageLower.count = treeCount;
    foliageUpper.count = treeCount;
    rocks.count = rockCount;

    this.root.add(trunks);
    this.root.add(foliageLower);
    this.root.add(foliageUpper);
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

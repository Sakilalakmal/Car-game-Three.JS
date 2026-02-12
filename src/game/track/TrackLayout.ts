import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';

export interface CheckpointData {
  index: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
}

export interface TrackLayout {
  curve: THREE.CatmullRomCurve3;
  samples: THREE.Vector3[];
  checkpoints: CheckpointData[];
  startPosition: THREE.Vector3;
  startHeading: number;
}

const CONTROL_POINTS = [
  new THREE.Vector3(-125, 0, -22),
  new THREE.Vector3(-96, 0, 58),
  new THREE.Vector3(-28, 0, 96),
  new THREE.Vector3(52, 0, 108),
  new THREE.Vector3(124, 0, 62),
  new THREE.Vector3(146, 0, -8),
  new THREE.Vector3(112, 0, -86),
  new THREE.Vector3(44, 0, -132),
  new THREE.Vector3(-28, 0, -120),
  new THREE.Vector3(-102, 0, -84),
  new THREE.Vector3(-138, 0, -30),
];

export function createTrackLayout(): TrackLayout {
  const curve = new THREE.CatmullRomCurve3(CONTROL_POINTS, true, 'catmullrom', 0.16);
  const samples = curve.getSpacedPoints(520);

  const checkpoints: CheckpointData[] = [];
  for (let i = 0; i < TRACK_CONFIG.checkpointCount; i += 1) {
    const t = i / TRACK_CONFIG.checkpointCount;
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    checkpoints.push({
      index: i,
      position: new THREE.Vector3(position.x, TRACK_CONFIG.startYOffset, position.z),
      tangent: new THREE.Vector3(tangent.x, 0, tangent.z).normalize(),
    });
  }

  const startTangent = checkpoints[0].tangent;
  const startHeading = Math.atan2(startTangent.x, startTangent.z);

  return {
    curve,
    samples,
    checkpoints,
    startPosition: checkpoints[0].position.clone(),
    startHeading,
  };
}

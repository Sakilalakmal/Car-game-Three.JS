import * as THREE from 'three';
import { SKIN_COLORS } from '../config';
import type { CarSkinId } from '../types';

export class CarVisual {
  readonly root = new THREE.Group();

  private readonly body: THREE.Mesh;
  private readonly stripe: THREE.Mesh;
  private readonly wheelPivots: THREE.Group[] = [];
  private readonly wheelMeshes: THREE.Mesh[] = [];

  constructor(initialSkin: CarSkinId) {
    const bodyGeom = new THREE.BoxGeometry(2.2, 0.8, 4.1);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.22, roughness: 0.42 });
    this.body = new THREE.Mesh(bodyGeom, bodyMat);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.position.y = 0.8;
    this.root.add(this.body);

    const stripeGeom = new THREE.BoxGeometry(0.5, 0.02, 4.05);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.2 });
    this.stripe = new THREE.Mesh(stripeGeom, stripeMat);
    this.stripe.position.set(0, 1.21, 0);
    this.stripe.castShadow = true;
    this.root.add(this.stripe);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.62, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x18202d, roughness: 0.2, metalness: 0.58 }),
    );
    cabin.position.set(0, 1.3, -0.2);
    cabin.castShadow = true;
    this.root.add(cabin);

    const wheelGeom = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 16);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.78, metalness: 0.1 });
    const wheelOffsets = [
      new THREE.Vector3(-1.05, 0.42, 1.45),
      new THREE.Vector3(1.05, 0.42, 1.45),
      new THREE.Vector3(-1.05, 0.42, -1.45),
      new THREE.Vector3(1.05, 0.42, -1.45),
    ];

    for (let i = 0; i < wheelOffsets.length; i += 1) {
      const pivot = new THREE.Group();
      pivot.position.copy(wheelOffsets[i]);
      const wheel = new THREE.Mesh(wheelGeom, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheel.receiveShadow = true;
      pivot.add(wheel);
      this.root.add(pivot);
      this.wheelPivots.push(pivot);
      this.wheelMeshes.push(wheel);
    }

    this.applySkin(initialSkin);
  }

  applySkin(skin: CarSkinId): void {
    const palette = SKIN_COLORS[skin];
    (this.body.material as THREE.MeshStandardMaterial).color.setHex(palette.body);
    (this.stripe.material as THREE.MeshStandardMaterial).color.setHex(palette.stripe);
    for (const wheel of this.wheelMeshes) {
      (wheel.material as THREE.MeshStandardMaterial).color.setHex(palette.wheel);
    }
  }

  update(position: THREE.Vector3, heading: number, steerAngle: number, wheelSpin: number, lateralVelocity: number): void {
    this.root.position.copy(position);
    this.root.rotation.set(0, heading, lateralVelocity * 0.01);

    this.wheelPivots[0].rotation.y = steerAngle;
    this.wheelPivots[1].rotation.y = steerAngle;
    for (const wheel of this.wheelMeshes) {
      wheel.rotation.x = wheelSpin;
    }
  }
}

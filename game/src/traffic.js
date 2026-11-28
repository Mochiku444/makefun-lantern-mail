// Ambient traffic that makes the archipelago feel lived-in: a mail
// boat running a slow circuit between the dock and Palm Islet with a
// foaming wake, and a second seaplane flying a wide circuit around
// Lantern Island, blinking its nav lights at night.
import * as THREE from 'three';
import { yawForDir } from './util.js';

export class Traffic {
  constructor(scene) {
    // --- Boat ---
    this.boat = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xdad3c2, roughness: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xb03a30, roughness: 0.7 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 13), hullMat);
    hull.position.y = 0.7;
    this.boat.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.4, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.7, -8.6);
    bow.scale.y = 1;
    this.boat.add(bow);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 3.4), trimMat);
    cabin.position.set(0, 2.2, 1.6);
    this.boat.add(cabin);
    this.boatLampMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffbe6e, emissiveIntensity: 0.5 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), this.boatLampMat);
    lamp.position.set(0, 3.6, 1.6);
    this.boat.add(lamp);
    // Wake: a fading foam quad stretched behind the boat.
    this.wakeMat = new THREE.MeshBasicMaterial({ color: 0xdff2f5, transparent: true, opacity: 0.35, depthWrite: false });
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 26), this.wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.12, 15);
    this.boat.add(wake);
    scene.add(this.boat);
    this.boatT = 0.15;

    // --- Circuit plane (simple, distant cousin of the player's) ---
    this.plane = new THREE.Group();
    const pMat = new THREE.MeshStandardMaterial({ color: 0x7fb3c8, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 8.6), pMat);
    body.position.y = 1.6;
    this.plane.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.26, 2), pMat);
    wing.position.set(0, 3.4, -0.4);
    this.plane.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 1.2), pMat);
    tail.position.set(0, 2.2, 4.4);
    this.plane.add(tail);
    this.planeLampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 });
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), this.planeLampMat);
    strobe.position.set(0, 2.4, 4.9);
    this.plane.add(strobe);
    scene.add(this.plane);
    this.planeT = 0.4;
    this.strobeT = 0;
  }

  setLampFactor(f) {
    this.boatLampMat.emissiveIntensity = 0.35 + f * 0.7;
    this.planeLampMat.emissiveIntensity = 0.4 + f * 0.8;
  }

  // Elliptical boat route on open water east of the home island.
  boatPose(t) {
    const a = t * Math.PI * 2;
    const x = 620 + Math.cos(a) * 480;
    const z = 260 + Math.sin(a) * 700;
    const dx = -Math.sin(a), dz = Math.cos(a);
    return { x, z, yaw: yawForDir(dx, dz) };
  }

  update(dt) {
    this.boatT = (this.boatT + dt * 0.0085) % 1;
    const bp = this.boatPose(this.boatT);
    this.boat.position.set(bp.x, Math.sin(performance.now() * 0.0011) * 0.16, bp.z);
    this.boat.rotation.y = bp.yaw;
    this.wakeMat.opacity = 0.22 + Math.sin(performance.now() * 0.002) * 0.06;

    this.planeT = (this.planeT + dt * 0.011) % 1;
    const a = this.planeT * Math.PI * 2;
    const px = Math.cos(a) * 1150, pz = 100 + Math.sin(a) * 1150;
    const py = 150 + Math.sin(a * 3) * 22;
    const tx = -Math.sin(a), tz = Math.cos(a);
    this.plane.position.set(px, py, pz);
    this.plane.rotation.y = yawForDir(tx, tz);
    this.plane.rotation.z = 0.16;
    this.strobeT = (this.strobeT + dt) % 1.3;
    this.planeLampMat.emissiveIntensity = this.strobeT < 0.06 ? 3.4 : 0.5;
  }

  // Pose the traffic for deterministic screenshots: set the route
  // parameters so update() itself holds these positions.
  poseForShot() {
    this.boatT = 0.62;
    this.planeT = 0.575;
    this.update(0);
  }
}

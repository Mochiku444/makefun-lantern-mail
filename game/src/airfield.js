// The home airfield on Lantern Island: a lit runway strip on the
// plateau, threshold + edge lights, working PAPI glide-slope lights,
// a hangar, a small tower with lit windows, a village of huts at the
// south end and a seaplane dock. All procedural primitives; lamp
// brightness follows the atmosphere so the strip owns the night.
import * as THREE from 'three';
import { RUNWAY, heightAt } from './terrain.js';

export class Airfield {
  constructor(scene) {
    this.group = new THREE.Group();
    const y = RUNWAY.y;

    // Runway slab + centreline dashes + threshold bars.
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x3c4147, roughness: 0.95 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(RUNWAY.width, 0.5, RUNWAY.length), slabMat);
    slab.position.set(RUNWAY.x, y - 0.2, (RUNWAY.zSouth + RUNWAY.zNorth) / 2);
    slab.receiveShadow = true;
    this.group.add(slab);
    const paintMat = new THREE.MeshBasicMaterial({ color: 0xe8e4da });
    for (let z = RUNWAY.zNorth + 40; z < RUNWAY.zSouth - 30; z += 46) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 20), paintMat);
      dash.position.set(RUNWAY.x, y + 0.08, z);
      this.group.add(dash);
    }
    for (const tz of [RUNWAY.zSouth - 14, RUNWAY.zNorth + 14]) {
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 10), paintMat);
        bar.position.set(RUNWAY.x + i * 4.6, y + 0.08, tz);
        this.group.add(bar);
      }
    }

    // Edge + threshold lights: small emissive boxes, one shared material.
    this.lampMat = new THREE.MeshStandardMaterial({
      color: 0xffe2b0, emissive: 0xffc478, emissiveIntensity: 0.7, roughness: 0.4,
    });
    const lampGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
    const lampPos = [];
    for (let z = RUNWAY.zNorth; z <= RUNWAY.zSouth; z += 65) {
      lampPos.push([RUNWAY.x - RUNWAY.width / 2 - 3, z], [RUNWAY.x + RUNWAY.width / 2 + 3, z]);
    }
    const lamps = new THREE.InstancedMesh(lampGeo, this.lampMat, lampPos.length);
    const dummy = new THREE.Object3D();
    lampPos.forEach(([x, z], i) => {
      dummy.position.set(x, y + 0.6, z);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
    });
    lamps.instanceMatrix.needsUpdate = true;
    this.group.add(lamps);
    // Threshold greens / runway-end reds.
    const mkEnd = (z, color) => {
      const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 });
      for (let i = -2; i <= 2; i++) {
        const b = new THREE.Mesh(lampGeo, m);
        b.position.set(RUNWAY.x + i * 7, y + 0.6, z);
        this.group.add(b);
      }
      return m;
    };
    this.threshMat = mkEnd(RUNWAY.zSouth + 2, 0x2eff7a);
    this.endMat = mkEnd(RUNWAY.zNorth - 2, 0xff4444);

    // PAPI: 4 units left of the south threshold; colours set per-frame
    // from the player's glide angle (see updatePAPI).
    this.papiMats = [];
    this.papi = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.1), m);
      box.position.set(RUNWAY.x - RUNWAY.width / 2 - 10 - i * 3.4, y + 0.8, RUNWAY.zSouth - 55);
      this.papiMats.push(m);
      this.papi.add(box);
    }
    this.group.add(this.papi);

    // Hangar + tower + huts.
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a7f6d, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5d4a38, roughness: 0.9 });
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(46, 13, 34), wallMat);
    hangar.position.set(78, y + 6.5, 300);
    hangar.castShadow = true;
    this.group.add(hangar);
    const hRoof = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 46, 12, 1, false, 0, Math.PI), roofMat);
    hRoof.rotation.z = Math.PI / 2;
    hRoof.rotation.y = Math.PI / 2;
    hRoof.position.set(78, y + 13, 300);
    this.group.add(hRoof);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(9, 26, 9), wallMat);
    tower.position.set(-72, y + 13, 380);
    tower.castShadow = true;
    this.group.add(tower);
    this.towerWinMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0x9fd0ff, emissiveIntensity: 0.5 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 12), this.towerWinMat);
    cab.position.set(-72, y + 28, 380);
    this.group.add(cab);

    // Village: huts with warm windows around the south bay.
    this.hutWinMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffbe6e, emissiveIntensity: 0.6 });
    const hutWall = new THREE.MeshStandardMaterial({ color: 0x9a8563, roughness: 1 });
    const hutSpots = [[-190, 640], [-140, 700], [-230, 720], [170, 680], [220, 620], [130, 760], [-90, 790], [60, 830]];
    for (const [hx, hz] of hutSpots) {
      const hy = Math.max(heightAt(hx, hz), 0);
      const hut = new THREE.Mesh(new THREE.BoxGeometry(11, 5, 9), hutWall);
      hut.position.set(hx, hy + 2.5, hz);
      hut.castShadow = true;
      this.group.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.6, 4), roofMat);
      roof.position.set(hx, hy + 6.8, hz);
      roof.rotation.y = Math.PI / 4;
      this.group.add(roof);
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 0.3), this.hutWinMat);
      win.position.set(hx + 3, hy + 2.6, hz + 4.6);
      this.group.add(win);
    }

    // Seaplane dock on the east shore.
    const dockMat = new THREE.MeshStandardMaterial({ color: 0x6d5136, roughness: 1 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 60), dockMat);
    dock.position.set(150, 0.6, -60);
    this.group.add(dock);
    for (let i = 0; i < 4; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.4, 6), dockMat);
      post.position.set(146 + (i % 2) * 8, -0.6, -84 + Math.floor(i / 2) * 48);
      this.group.add(post);
    }

    scene.add(this.group);
  }

  setLampFactor(f) {
    this.lampMat.emissiveIntensity = 0.55 * f;
    this.threshMat.emissiveIntensity = 0.7 * f;
    this.endMat.emissiveIntensity = 0.7 * f;
    this.towerWinMat.emissiveIntensity = 0.4 * f;
    this.hutWinMat.emissiveIntensity = 0.5 * f;
  }

  // PAPI logic: glide angle to the south threshold vs the ideal 3.2°.
  // 4 white = far too high, 2W/2R = on slope, 4 red = dangerously low.
  updatePAPI(pos) {
    const dx = pos.x - RUNWAY.x, dz = pos.z - RUNWAY.zSouth, dy = pos.y - RUNWAY.y;
    const dist = Math.hypot(dx, dz);
    let whites = 2;
    if (dist > 30 && dz > 0 && dy > 0) {
      const ang = Math.atan2(dy, dist) * 180 / Math.PI;
      whites = ang > 3.9 ? 4 : ang > 3.5 ? 3 : ang > 2.9 ? 2 : ang > 2.5 ? 1 : 0;
    }
    for (let i = 0; i < 4; i++) {
      const white = i < whites;
      this.papiMats[i].emissive.setHex(white ? 0xffffff : 0xff2a22);
      this.papiMats[i].color.setHex(white ? 0xffffff : 0xff2a22);
    }
  }
}

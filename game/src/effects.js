// Pooled particle effects — no per-frame allocation, fixed buffers:
//  - rain for the squall sortie (a Points volume that follows the plane)
//  - water spray when the floats bite at speed
//  - the rescue flare: a rising red star + drifting smoke at Flare Rock
//  - parcel drops: a small crate under a canopy that falls, sways and
//    splashes/flops at the target
import * as THREE from 'three';
import { clamp, makeDotTexture } from './util.js';

const RAIN_MAX = 1500;
const SPRAY_MAX = 240;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    // --- Rain ---
    this.rainGeo = new THREE.BufferGeometry();
    this.rainPos = new Float32Array(RAIN_MAX * 3);
    this.rainSeed = new Float32Array(RAIN_MAX);
    for (let i = 0; i < RAIN_MAX; i++) {
      this.rainPos[i * 3] = (Math.random() - 0.5) * 240;
      this.rainPos[i * 3 + 1] = Math.random() * 130;
      this.rainPos[i * 3 + 2] = (Math.random() - 0.5) * 240;
      this.rainSeed[i] = 0.7 + Math.random() * 0.6;
    }
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMat = new THREE.PointsMaterial({ color: 0xbdd2de, size: 2.6, transparent: true, opacity: 0, sizeAttenuation: true, map: makeDotTexture(THREE, '190,210,225'), depthWrite: false });
    this.rain = new THREE.Points(this.rainGeo, this.rainMat);
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    scene.add(this.rain);
    this.rainOn = false;
    this.rainCount = RAIN_MAX;

    // --- Spray ---
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayPos = new Float32Array(SPRAY_MAX * 3);
    this.sprayVel = new Float32Array(SPRAY_MAX * 3);
    this.sprayLife = new Float32Array(SPRAY_MAX);
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    this.sprayMat = new THREE.PointsMaterial({ color: 0xeaf7fa, size: 2.8, transparent: true, opacity: 0.75, map: makeDotTexture(THREE, '235,248,250'), depthWrite: false });
    this.spray = new THREE.Points(this.sprayGeo, this.sprayMat);
    this.spray.frustumCulled = false;
    scene.add(this.spray);
    this.sprayIdx = 0;

    // --- Flare (rescue sortie) ---
    this.flareGroup = new THREE.Group();
    this.flareMat = new THREE.MeshBasicMaterial({ color: 0xff4438, fog: false });
    this.flareBall = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), this.flareMat);
    this.flareGroup.add(this.flareBall);
    const flareCanvas = document.createElement('canvas');
    flareCanvas.width = flareCanvas.height = 128;
    const fc = flareCanvas.getContext('2d');
    const fg = fc.createRadialGradient(64, 64, 2, 64, 64, 62);
    fg.addColorStop(0, 'rgba(255,90,70,0.95)');
    fg.addColorStop(0.4, 'rgba(255,60,45,0.4)');
    fg.addColorStop(1, 'rgba(255,50,40,0)');
    fc.fillStyle = fg; fc.fillRect(0, 0, 128, 128);
    this.flareHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(flareCanvas), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.flareHalo.scale.set(60, 60, 1);
    this.flareGroup.add(this.flareHalo);
    this.flareLight = new THREE.PointLight(0xff5040, 0, 500, 1.7);
    this.flareGroup.add(this.flareLight);
    this.flareGroup.visible = false;
    scene.add(this.flareGroup);
    this.flarePos = new THREE.Vector3();
    this.flareT = 0;

    // --- Parcels (a few reusable crates under canopies) ---
    this.parcels = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.5), new THREE.MeshStandardMaterial({ color: 0xc8a165, roughness: 0.9 }));
      g.add(crate);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0xe8763f, roughness: 0.8, side: THREE.DoubleSide }));
      canopy.position.y = 2.6;
      g.add(canopy);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(0, 2.2, 0)]);
      g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xdddddd })));
      g.visible = false;
      scene.add(g);
      this.parcels.push({ group: g, active: false, landed: false, vy: 0, sway: Math.random() * 6, groundY: 0 });
    }
    this.parcelIdx = 0;
  }

  setRain(on, particleScale = 1) {
    this.rainOn = on;
    this.rain.visible = on;
    this.rainCount = Math.floor(RAIN_MAX * particleScale);
    this.rainGeo.setDrawRange(0, this.rainCount);
    this.rainMat.opacity = on ? 0.55 : 0;
  }

  setFlare(x, y, z, on) {
    this.flareGroup.visible = on;
    this.flarePos.set(x, y, z);
    this.flareGroup.position.copy(this.flarePos);
  }

  dropParcel(pos, groundY) {
    const p = this.parcels[this.parcelIdx++ % this.parcels.length];
    p.group.position.copy(pos);
    p.group.visible = true;
    p.active = true;
    p.landed = false;
    p.vy = -2;
    p.groundY = groundY;
  }

  emitSpray(pos, n, spread) {
    for (let k = 0; k < n; k++) {
      const i = this.sprayIdx++ % SPRAY_MAX;
      this.sprayPos[i * 3] = pos.x + (Math.random() - 0.5) * 3.4;
      this.sprayPos[i * 3 + 1] = pos.y + 0.4;
      this.sprayPos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 3.4;
      this.sprayVel[i * 3] = (Math.random() - 0.5) * spread;
      this.sprayVel[i * 3 + 1] = 2.5 + Math.random() * 4;
      this.sprayVel[i * 3 + 2] = (Math.random() - 0.5) * spread;
      this.sprayLife[i] = 0.55 + Math.random() * 0.3;
    }
  }

  update(dt, planePos, stormWind) {
    // Rain volume follows the aircraft; drops fall fast and wrap.
    if (this.rainOn) {
      const arr = this.rainPos;
      for (let i = 0; i < this.rainCount; i++) {
        arr[i * 3 + 1] -= dt * 95 * this.rainSeed[i];
        arr[i * 3] += dt * (stormWind ? stormWind.x * 2.2 : 0);
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] += 130;
      }
      this.rain.position.set(planePos.x, planePos.y - 40, planePos.z);
      this.rainGeo.attributes.position.needsUpdate = true;
    }
    // Spray particles integrate and die.
    let anySpray = false;
    for (let i = 0; i < SPRAY_MAX; i++) {
      if (this.sprayLife[i] <= 0) continue;
      anySpray = true;
      this.sprayLife[i] -= dt;
      this.sprayVel[i * 3 + 1] -= dt * 9;
      this.sprayPos[i * 3] += this.sprayVel[i * 3] * dt;
      this.sprayPos[i * 3 + 1] += this.sprayVel[i * 3 + 1] * dt;
      this.sprayPos[i * 3 + 2] += this.sprayVel[i * 3 + 2] * dt;
      if (this.sprayLife[i] <= 0) this.sprayPos[i * 3 + 1] = -50;
    }
    if (anySpray) this.sprayGeo.attributes.position.needsUpdate = true;

    // Flare: bob, flicker, pulse the light.
    if (this.flareGroup.visible) {
      this.flareT += dt;
      const flick = 0.82 + Math.sin(this.flareT * 23) * 0.1 + Math.sin(this.flareT * 7.3) * 0.08;
      this.flareBall.scale.setScalar(flick);
      this.flareLight.intensity = 1400 * flick;
      this.flareGroup.position.y = this.flarePos.y + Math.sin(this.flareT * 0.9) * 1.2;
    }

    // Parcels fall under canopy, sway, then rest at the surface.
    for (const p of this.parcels) {
      if (!p.active) continue;
      if (!p.landed) {
        p.vy = Math.max(p.vy - dt * 3.5, -7.5);
        p.group.position.y += p.vy * dt;
        p.sway += dt * 1.6;
        p.group.position.x += Math.sin(p.sway) * dt * 2.2;
        p.group.rotation.z = Math.sin(p.sway) * 0.16;
        if (p.group.position.y <= p.groundY + 0.6) {
          p.group.position.y = p.groundY + 0.6;
          p.landed = true;
        }
      }
    }
  }
}

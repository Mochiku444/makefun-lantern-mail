// The campaign as structured DATA: six sorties, golden hour sinking
// into full night, a storm squall, and a flare-rescue finale. Content
// scales by adding rows here, not code (the Herman-234 lesson). Each
// sortie declares its atmosphere, wind, fuel, par time, and a course
// of rings flown in order; 'drop' rings release a parcel (or rescue
// supplies) when flown through.
import * as THREE from 'three';

export const SORTIES = [
  {
    id: 'first-lantern', name: 'First Lantern', atmo: 'golden',
    sub: 'A gentle evening circuit to learn the mail run.',
    fuel: 1.0, fuelScale: 0.8, par: 150, wind: { x: 0, z: 0 },
    brief: 'Take off north, thread the four lanterns, come home and land.',
    rings: [
      { x: 0, y: 62, z: -320 },
      { x: 130, y: 92, z: -920 },
      { x: -160, y: 112, z: -1520 },
      { x: 240, y: 88, z: -2050 },
    ],
  },
  {
    id: 'dusk-post', name: 'Dusk Post', atmo: 'dusk',
    sub: 'Village mail as the light goes down.',
    fuel: 0.95, fuelScale: 1.0, par: 190, wind: { x: 1.5, z: 0 },
    brief: 'Run the east shore, drop the village parcel on the low pass, then land.',
    rings: [
      { x: 420, y: 82, z: -620 },
      { x: 940, y: 72, z: 160 },
      { x: 520, y: 56, z: 640 },
      { x: -170, y: 44, z: 705, kind: 'drop', label: 'Village parcel' },
      { x: -60, y: 64, z: 120 },
    ],
  },
  {
    id: 'night-mail', name: 'Night Mail', atmo: 'night',
    sub: 'The full night run past Lantern Rock.',
    fuel: 0.92, fuelScale: 1.1, par: 230, wind: { x: 0, z: 0 },
    brief: 'Follow the lanterns out to the lighthouse, then home to a lit strip.',
    rings: [
      { x: 0, y: 84, z: -820 },
      { x: -620, y: 104, z: -1620 },
      { x: 420, y: 118, z: -1980 },
      { x: 1830, y: 128, z: -1420 },
      { x: 880, y: 92, z: -620 },
      { x: 160, y: 70, z: -120 },
    ],
  },
  {
    id: 'caldera-run', name: 'Caldera Run', atmo: 'night',
    sub: 'Supplies for the survey camp inside Kala Caldera.',
    fuel: 0.9, fuelScale: 1.25, par: 260, wind: { x: -1, z: 1 },
    brief: 'Climb west to the caldera, drop supplies to the camp, and get home.',
    rings: [
      { x: -820, y: 130, z: -920 },
      { x: -1650, y: 215, z: -1720 },
      { x: -2420, y: 330, z: -2280 },
      { x: -2700, y: 306, z: -2520, kind: 'drop', label: 'Caldera camp supplies' },
      { x: -1750, y: 185, z: -1150 },
      { x: -120, y: 84, z: -320 },
    ],
  },
  {
    id: 'squall-line', name: 'Squall Line', atmo: 'storm',
    sub: 'A rain squall sits on the northern route.',
    fuel: 0.88, fuelScale: 1.15, par: 210, wind: { x: 6.5, z: 2.5 },
    brief: 'Punch through the squall, drop at Gull Rock, land in the crosswind.',
    rings: [
      { x: 320, y: 72, z: -520 },
      { x: 840, y: 62, z: -1120 },
      { x: 760, y: 46, z: -2620, kind: 'drop', label: 'Gull Rock parcel' },
      { x: 120, y: 58, z: -1500 },
      { x: -60, y: 56, z: -480 },
    ],
  },
  {
    id: 'flare-rescue', name: 'Flare Rescue', atmo: 'night',
    sub: 'A fishing crew is stranded on Flare Rock. Fly the supplies in.',
    fuel: 0.9, fuelScale: 1.2, par: 240, wind: { x: 2, z: -1 },
    brief: 'Find the red flare west of the island. Low pass over Flare Rock to drop supplies, then home.',
    rings: [
      { x: -320, y: 82, z: -720 },
      { x: -680, y: 58, z: -1300 },
      { x: -905, y: 36, z: -1755, kind: 'drop', label: 'Rescue supplies', rescue: true },
      { x: -240, y: 88, z: -980 },
      { x: 60, y: 68, z: -260 },
    ],
  },
];

const RING_R = 15;

export class Course {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.rings = [];
    this.index = 0;
    this.sortie = null;
    this.ringMatNext = new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9d2e, emissiveIntensity: 1.6, roughness: 0.4 });
    this.ringMatNextDrop = new THREE.MeshStandardMaterial({ color: 0x53e0d4, emissive: 0x2ec4b6, emissiveIntensity: 1.6, roughness: 0.4 });
    this.ringMatIdle = new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9d2e, emissiveIntensity: 0.35, roughness: 0.4, transparent: true, opacity: 0.55 });
    this.ringMatIdleDrop = new THREE.MeshStandardMaterial({ color: 0x53e0d4, emissive: 0x2ec4b6, emissiveIntensity: 0.35, roughness: 0.4, transparent: true, opacity: 0.55 });
    this.beaconMat = new THREE.MeshBasicMaterial({ color: 0x53e0d4, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.t = 0;
  }

  load(sortie) {
    this.clear();
    this.sortie = sortie;
    this.index = 0;
    let prev = { x: 0, z: 430 };
    sortie.rings.forEach((def, i) => {
      const heading = Math.atan2(def.x - prev.x, -(def.z - prev.z));
      const isDrop = def.kind === 'drop';
      const geo = new THREE.TorusGeometry(RING_R, 0.85, 10, 28);
      const mesh = new THREE.Mesh(geo, isDrop ? this.ringMatIdleDrop : this.ringMatIdle);
      mesh.position.set(def.x, def.y, def.z);
      mesh.rotation.y = heading;
      this.group.add(mesh);
      let beacon = null;
      if (isDrop) {
        beacon = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 260, 10, 1, true), this.beaconMat);
        beacon.position.set(def.x, def.y + 90, def.z);
        this.group.add(beacon);
      }
      this.rings.push({ def, mesh, beacon, passed: false });
      prev = def;
    });
    this.refreshMaterials();
  }

  clear() {
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mesh.geometry.dispose();
      if (r.beacon) { this.group.remove(r.beacon); r.beacon.geometry.dispose(); }
    }
    this.rings = [];
    this.index = 0;
  }

  refreshMaterials() {
    this.rings.forEach((r, i) => {
      const isDrop = r.def.kind === 'drop';
      if (r.passed) r.mesh.visible = false;
      else if (i === this.index) r.mesh.material = isDrop ? this.ringMatNextDrop : this.ringMatNext;
      else r.mesh.material = isDrop ? this.ringMatIdleDrop : this.ringMatIdle;
      if (r.beacon) r.beacon.visible = !r.passed;
    });
  }

  get next() { return this.rings[this.index] || null; }
  get complete() { return this.index >= this.rings.length; }
  get total() { return this.rings.length; }

  // Returns an event when the aircraft passes the current ring.
  update(dt, pos) {
    this.t += dt;
    const cur = this.next;
    if (cur && !cur.def.rescue) {
      const s = 1 + Math.sin(this.t * 3.2) * 0.045;
      cur.mesh.scale.set(s, s, s);
    }
    if (!cur) return null;
    const dx = pos.x - cur.def.x, dy = pos.y - cur.def.y, dz = pos.z - cur.def.z;
    if (dx * dx + dy * dy + dz * dz < (RING_R + 3) * (RING_R + 3)) {
      cur.passed = true;
      this.index++;
      this.refreshMaterials();
      return { type: cur.def.kind === 'drop' ? 'drop' : 'ring', def: cur.def, index: this.index };
    }
    return null;
  }

  setLampFactor(f) {
    this.ringMatNext.emissiveIntensity = 0.9 + f * 0.6;
    this.ringMatNextDrop.emissiveIntensity = 0.9 + f * 0.6;
  }
}

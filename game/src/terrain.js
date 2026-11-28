// Procedural volcanic archipelago. One analytic height function drives
// the terrain mesh, the flight model's ground height, vegetation
// placement and traffic routes — so what you see is exactly what you
// collide with. Islands are smooth bumps; the volcano subtracts a
// crater bowl to form the Kala Caldera; the home island is flattened
// into a plateau under the runway.
import * as THREE from 'three';

export const SEA_LEVEL = 0;
export const RUNWAY = { x: 0, zSouth: 520, zNorth: -520, y: 14, width: 38, length: 1040 };

// Island definitions: cx, cz, radius, height, kind.
export const ISLANDS = [
  { name: 'Lantern Island', cx: 0, cz: 200, r: 1500, h: 30, kind: 'home' },
  { name: 'Kala Caldera', cx: -2700, cz: -2500, r: 1300, h: 430, kind: 'volcano' },
  { name: 'Lantern Rock', cx: 1980, cz: -1580, r: 430, h: 66, kind: 'rock' },
  { name: 'Palm Islet', cx: 1500, cz: 1500, r: 520, h: 17, kind: 'isle' },
  { name: 'Turtle Islet', cx: -1500, cz: 1200, r: 620, h: 21, kind: 'isle' },
  { name: 'Gull Rock', cx: 800, cz: -2900, r: 380, h: 26, kind: 'rock' },
  { name: 'Flare Rock', cx: -900, cz: -1750, r: 300, h: 13, kind: 'rock' },
  { name: 'South Cay', cx: -400, cz: 2900, r: 560, h: 15, kind: 'isle' },
];

function bump(x, z, cx, cz, r, h) {
  const dx = x - cx, dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return 0;
  const t = Math.sqrt(d2) / r;
  const s = 0.5 + 0.5 * Math.cos(t * Math.PI); // smooth dome falloff
  return h * s * s;
}

export function heightAt(x, z) {
  let h = -9; // seabed
  for (const isl of ISLANDS) {
    if (isl.kind === 'volcano') {
      // Cone with a crater bowl subtracted at the summit.
      const cone = bump(x, z, isl.cx, isl.cz, isl.r, isl.h);
      const crater = bump(x, z, isl.cx, isl.cz, 300, 150);
      h = Math.max(h, cone - crater - 4);
    } else {
      h = Math.max(h, bump(x, z, isl.cx, isl.cz, isl.r, isl.h) - 3);
    }
  }
  // Flatten the home plateau under the runway strip.
  const dxr = Math.abs(x - RUNWAY.x);
  const inZ = z > RUNWAY.zNorth - 160 && z < RUNWAY.zSouth + 160;
  if (inZ && dxr < 200) {
    const t = Math.max(0, (dxr - 70) / 130);
    const s = t * t * (3 - 2 * t);
    h = h * s + RUNWAY.y * (1 - s);
  }
  return h;
}

// Ground height for the flight model: terrain or sea surface.
export function groundY(x, z) {
  const h = heightAt(x, z);
  return h > SEA_LEVEL ? h : SEA_LEVEL;
}

const C_SAND = new THREE.Color(0xc9b083);
const C_GRASS = new THREE.Color(0x4d7d3c);
const C_GRASS2 = new THREE.Color(0x6d9a4a);
const C_ROCK = new THREE.Color(0x6e6a63);
const C_ASH = new THREE.Color(0x3d3a38);
const C_SEABED = new THREE.Color(0x8a7a56);
const tmpC = new THREE.Color();

export function buildTerrain() {
  const SIZE = 9800, SEG = 190;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    // Slope estimate from a small offset sample.
    const s = Math.abs(heightAt(x + 14, z) - h) + Math.abs(heightAt(x, z + 14) - h);
    const dVolc = Math.hypot(x + 2700, z + 2500);
    if (h < 0.5) tmpC.copy(C_SEABED);
    else if (h < 2.6) tmpC.copy(C_SAND);
    else if (dVolc < 1150 && h > 26) tmpC.copy(C_ASH);
    else if (s > 5.5 || h > 60) tmpC.copy(C_ROCK);
    else tmpC.copy(((x * 12.9898 + z * 78.233) % 1 + 1) % 1 > 0.5 ? C_GRASS : C_GRASS2);
    colors[i * 3] = tmpC.r; colors[i * 3 + 1] = tmpC.g; colors[i * 3 + 2] = tmpC.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

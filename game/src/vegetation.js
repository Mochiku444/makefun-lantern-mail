// Instanced vegetation: palm trees on the low islands, pines on the
// higher ground, placed by the same analytic height function as the
// terrain (deterministic seed, so every run and every screenshot pose
// shows the same forest). Two InstancedMeshes total — cheap to draw,
// and the count scales with the graphics preset.
import * as THREE from 'three';
import { heightAt, ISLANDS } from './terrain.js';
import { mulberry32 } from './util.js';

export function buildVegetation(scene, density = 1) {
  const rng = mulberry32(20261128);
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 7, 5);
  trunkGeo.translate(0, 3.5, 0);
  const frondGeo = new THREE.ConeGeometry(4.6, 1.6, 6);
  frondGeo.translate(0, 7.4, 0);
  frondGeo.scale(1, 1, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3e, roughness: 1 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x3e7d3a, roughness: 1 });
  const pineGeo = new THREE.ConeGeometry(3.4, 11, 6);
  pineGeo.translate(0, 7.5, 0);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2e5d33, roughness: 1 });

  const palms = [], pines = [];
  const dummy = new THREE.Object3D();
  for (const isl of ISLANDS) {
    if (isl.kind === 'rock') continue;
    const tries = Math.floor((isl.kind === 'volcano' ? 260 : 700) * density);
    for (let i = 0; i < tries; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * isl.r * 0.92;
      const x = isl.cx + Math.cos(a) * r, z = isl.cz + Math.sin(a) * r;
      const h = heightAt(x, z);
      if (h < 2.8) continue;
      if (isl.kind === 'home' && Math.abs(x) < 95 && z > -700 && z < 720) continue; // runway clear
      if (isl.kind === 'volcano' && h > 120) continue; // ash zone bare
      dummy.position.set(x, h - 0.3, z);
      dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      const s = 0.75 + rng() * 0.8;
      dummy.scale.set(s, s * (0.85 + rng() * 0.4), s);
      dummy.updateMatrix();
      if (h > 34) pines.push(dummy.matrix.clone());
      else palms.push(dummy.matrix.clone());
    }
  }

  const group = new THREE.Group();
  const mk = (geo, mat, mats, shadow) => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = shadow;
    group.add(im);
    return im;
  };
  mk(trunkGeo, trunkMat, palms, false);
  mk(frondGeo, frondMat, palms, false);
  mk(pineGeo, pineMat, pines, false);
  scene.add(group);
  return group;
}

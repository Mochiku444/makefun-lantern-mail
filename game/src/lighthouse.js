// Lantern Rock: the game's signature landmark — a banded lighthouse on
// the rocky headland east of the home island, with a rotating double
// beam, a glowing lamp room and a halo sprite. The beam is two additive
// translucent cones (cheap, no post-processing) whose brightness scales
// with the atmosphere's lamp factor, so it owns the night shots.
import * as THREE from 'three';
import { heightAt } from './terrain.js';

export const LANTERN_ROCK = { x: 1980, z: -1580 };

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,230,170,1)');
  g.addColorStop(0.35, 'rgba(255,205,110,0.45)');
  g.addColorStop(1, 'rgba(255,190,90,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export class Lighthouse {
  constructor(scene) {
    this.group = new THREE.Group();
    const baseY = heightAt(LANTERN_ROCK.x, LANTERN_ROCK.z);
    this.baseY = baseY;
    this.group.position.set(LANTERN_ROCK.x, baseY - 2, LANTERN_ROCK.z);

    const white = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.8 });
    const red = new THREE.MeshStandardMaterial({ color: 0xb03a30, roughness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.6, metalness: 0.3 });

    // Tapered tower from stacked cylinders, alternating bands.
    const H = 46;
    let y = 0;
    const segH = H / 5;
    for (let i = 0; i < 5; i++) {
      const r0 = 5.4 - i * 0.55, r1 = 5.4 - (i + 1) * 0.55;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, segH, 14), i % 2 ? red : white);
      seg.position.y = y + segH / 2;
      seg.castShadow = true;
      this.group.add(seg);
      y += segH;
    }
    // Gallery + lamp room.
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 1.4, 14), dark);
    gallery.position.y = y + 0.7;
    this.group.add(gallery);
    this.lampMat = new THREE.MeshStandardMaterial({
      color: 0xffca7a, emissive: 0xffb84d, emissiveIntensity: 1.2, roughness: 0.3,
    });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 4.6, 10), this.lampMat);
    lamp.position.y = y + 3.7;
    this.group.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.2, 10), red);
    roof.position.y = y + 7.6;
    this.group.add(roof);
    this.lampY = y + 3.7;

    // Keeper's cottage at the base.
    const cottage = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 9), white);
    cottage.position.set(11, 2.5, 4);
    cottage.castShadow = true;
    this.group.add(cottage);
    const cRoof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 3.4, 4), red);
    cRoof.position.set(11, 6.6, 4);
    cRoof.rotation.y = Math.PI / 4;
    this.group.add(cRoof);
    this.windowMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffbe6e, emissiveIntensity: 0.8 });
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 0.3), this.windowMat);
    win.position.set(11, 2.8, 8.6);
    this.group.add(win);

    // Rotating beam assembly at lamp height.
    this.beamPivot = new THREE.Group();
    this.beamPivot.position.y = this.lampY;
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    for (const dir of [1, -1]) {
      const beamGeo = new THREE.ConeGeometry(26, 340, 18, 1, true);
      beamGeo.translate(0, -170, 0);
      const beam = new THREE.Mesh(beamGeo, this.beamMat);
      beam.rotation.z = dir * Math.PI / 2;
      beam.position.x = dir * 4;
      this.beamPivot.add(beam);
    }
    this.group.add(this.beamPivot);

    // Halo sprite at the lamp.
    this.haloMat = new THREE.SpriteMaterial({
      map: haloTexture(), transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    this.halo = new THREE.Sprite(this.haloMat);
    this.halo.scale.set(46, 46, 1);
    this.halo.position.y = this.lampY;
    this.group.add(this.halo);

    // Real light so the beam's sweep warms the rock at night (High/Med).
    this.light = new THREE.PointLight(0xffc478, 0, 900, 1.6);
    this.light.position.y = this.lampY;
    this.group.add(this.light);

    scene.add(this.group);
    this.angle = 0;
  }

  lampWorld(out) {
    return out.set(LANTERN_ROCK.x, this.baseY - 2 + this.lampY, LANTERN_ROCK.z);
  }

  setLampFactor(f, qualityGlow) {
    this.lampMat.emissiveIntensity = 0.7 * f;
    this.windowMat.emissiveIntensity = 0.45 * f;
    this.beamMat.opacity = qualityGlow ? 0.05 + 0.075 * f : 0.0;
    this.haloMat.opacity = qualityGlow ? 0.2 + 0.3 * f : 0.0;
    this.light.intensity = 900 * f * (qualityGlow ? 1 : 0);
  }

  update(dt) {
    this.angle += dt * 0.45;
    this.beamPivot.rotation.y = this.angle;
  }
}

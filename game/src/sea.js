// The sea: one large plane with a runtime-painted canvas texture of
// soft wave streaks, slowly scrolled in two directions by offsetting
// the texture — cheap animated water with zero external assets.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

export class Sea {
  constructor(scene) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d');
    c.fillStyle = '#1d4e66';
    c.fillRect(0, 0, 256, 256);
    const rng = mulberry32(4242);
    for (let i = 0; i < 700; i++) {
      const x = rng() * 256, y = rng() * 256, len = 6 + rng() * 22;
      const light = rng() > 0.5;
      c.strokeStyle = light ? 'rgba(140,200,225,0.16)' : 'rgba(8,30,44,0.20)';
      c.lineWidth = 1 + rng() * 1.6;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + len * 0.5, y + (rng() - 0.5) * 3, x + len, y);
      c.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);
    this.tex = tex;
    const mat = new THREE.MeshPhongMaterial({
      map: tex, color: 0x9fc4d4, shininess: 90, specular: 0x99ccee,
      transparent: true, opacity: 0.93,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(11000, 11000), mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = 0;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    this.t = 0;
  }

  update(dt) {
    this.t += dt;
    this.tex.offset.x = (this.t * 0.006) % 1;
    this.tex.offset.y = (this.t * 0.0042) % 1;
  }

  // Night darkens the water; storm greys it. Called by atmosphere apply.
  setMood(darkness, stormy) {
    if (stormy) this.mesh.material.color.setHex(0x8fa5ad);
    else if (darkness > 0.7) this.mesh.material.color.setHex(0x51677d);
    else if (darkness > 0.3) this.mesh.material.color.setHex(0x7d99ad);
    else this.mesh.material.color.setHex(0x9fc4d4);
  }
}

// Sky dome, stars, moon/sun and the four atmospheres (golden, dusk,
// night, storm). One gradient-shader dome follows the camera; atmosphere
// changes retint the dome, fog, lights and lamp emissives through a
// single applyAtmosphere() call so a sortie's mood is one data field.
import * as THREE from 'three';
import { mulberry32, makeDotTexture } from './util.js';

export const ATMOSPHERES = {
  golden: {
    top: 0x3a6db4, mid: 0xd9905f, bot: 0xffd9a0, fog: 0xe8b07e, fogNear: 900, fogFar: 6500,
    sun: 0xffc98a, sunI: 2.6, hemiI: 0.75, amb: 0.35, sunPos: [-2600, 900, -1800],
    darkness: 0.0, stars: 0.0, lamp: 0.7,
  },
  dusk: {
    top: 0x1d2f63, mid: 0x7a4a86, bot: 0xe8763f, fog: 0x9a6a7a, fogNear: 800, fogFar: 5600,
    sun: 0xff9a5c, sunI: 1.5, hemiI: 0.5, amb: 0.28, sunPos: [-3000, 380, -1200],
    darkness: 0.45, stars: 0.35, lamp: 1.4,
  },
  night: {
    top: 0x050a1e, mid: 0x0d1d3d, bot: 0x1d3350, fog: 0x0a1626, fogNear: 700, fogFar: 5200,
    sun: 0xbfd4ff, sunI: 0.55, hemiI: 0.22, amb: 0.16, sunPos: [1800, 2600, 900],
    darkness: 1.0, stars: 1.0, lamp: 2.2,
  },
  storm: {
    top: 0x232c38, mid: 0x46525e, bot: 0x6d7d88, fog: 0x55636e, fogNear: 220, fogFar: 2600,
    sun: 0xaebfcc, sunI: 0.8, hemiI: 0.4, amb: 0.3, sunPos: [1200, 2000, -800],
    darkness: 0.55, stars: 0.0, lamp: 1.6,
  },
};

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.atmoName = 'golden';
    this.atmo = ATMOSPHERES.golden;
    this.darkness = 0;

    const geo = new THREE.SphereGeometry(9000, 24, 16);
    this.uniforms = {
      topColor: { value: new THREE.Color(0x3a6db4) },
      midColor: { value: new THREE.Color(0xd9905f) },
      botColor: { value: new THREE.Color(0xffd9a0) },
      offset: { value: 400 },
      exponent: { value: 0.7 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor; uniform vec3 midColor; uniform vec3 botColor;
        uniform float offset; uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
          vec3 col = h > 0.12
            ? mix(midColor, topColor, pow(smoothstep(0.12, 0.75, h), exponent))
            : mix(botColor, midColor, smoothstep(-0.08, 0.12, h));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(geo, mat);
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    // Stars: one Points cloud on the dome, faded in by atmosphere.
    const rng = mulberry32(1337);
    const starCount = 900;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = rng() * Math.PI * 2, e = Math.asin(rng() * 0.92 + 0.06), r = 8600;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xdfe9ff, size: 7, sizeAttenuation: false, transparent: true,
      map: makeDotTexture(THREE, '225,235,255'),
      opacity: 0, fog: false, depthWrite: false,
    });
    this.stars = new THREE.Points(sg, this.starMat);
    scene.add(this.stars);

    // Moon: a pale disc sprite, visible at night/dusk.
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = moonCanvas.height = 128;
    const mc = moonCanvas.getContext('2d');
    const grad = mc.createRadialGradient(64, 64, 18, 64, 64, 62);
    grad.addColorStop(0, 'rgba(235,242,255,1)');
    grad.addColorStop(0.55, 'rgba(200,216,245,0.95)');
    grad.addColorStop(0.75, 'rgba(160,180,225,0.25)');
    grad.addColorStop(1, 'rgba(160,180,225,0)');
    mc.fillStyle = grad;
    mc.fillRect(0, 0, 128, 128);
    const moonTex = new THREE.CanvasTexture(moonCanvas);
    this.moonMat = new THREE.SpriteMaterial({ map: moonTex, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.moon = new THREE.Sprite(this.moonMat);
    this.moon.scale.set(1500, 1500, 1);
    scene.add(this.moon);

    // Lights: one directional (sun by day, moon by night) + hemisphere.
    this.sun = new THREE.DirectionalLight(0xffc98a, 2.6);
    this.sun.castShadow = false;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -260; this.sun.shadow.camera.right = 260;
    this.sun.shadow.camera.top = 260; this.sun.shadow.camera.bottom = -260;
    this.sun.shadow.camera.far = 2600;
    this.sun.shadow.bias = -0.0006;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd6ff, 0x3a4a3a, 0.75);
    scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(this.amb);

    scene.fog = new THREE.Fog(0xe8b07e, 900, 6500);
    this.apply('golden');
  }

  apply(name) {
    const a = ATMOSPHERES[name] || ATMOSPHERES.golden;
    this.atmoName = name;
    this.atmo = a;
    this.darkness = a.darkness;
    this.uniforms.topColor.value.setHex(a.top);
    this.uniforms.midColor.value.setHex(a.mid);
    this.uniforms.botColor.value.setHex(a.bot);
    this.scene.fog.color.setHex(a.fog);
    this.scene.fog.near = a.fogNear;
    this.scene.fog.far = a.fogFar;
    this.sun.color.setHex(a.sun);
    this.sun.intensity = a.sunI;
    this.sun.position.set(a.sunPos[0], a.sunPos[1], a.sunPos[2]);
    this.hemi.intensity = a.hemiI;
    this.amb.intensity = a.amb;
    this.starMat.opacity = a.stars * 0.95;
    this.moonMat.opacity = a.darkness > 0.4 ? 0.95 : 0.0;
    this.moon.position.set(3400, 3300, 2600);
  }

  // Shadow-casting light follows the aircraft so shadows stay crisp.
  update(camPos) {
    this.dome.position.copy(camPos);
    this.stars.position.copy(camPos);
    this.sun.position.set(
      camPos.x + this.atmo.sunPos[0] * 0.35,
      camPos.y + this.atmo.sunPos[1] * 0.35 + 500,
      camPos.z + this.atmo.sunPos[2] * 0.35,
    );
    this.sun.target.position.copy(camPos);
    this.moon.position.set(camPos.x + 3400, camPos.y + 3300, camPos.z + 2600);
  }

  setShadows(on) {
    this.sun.castShadow = on;
  }
}

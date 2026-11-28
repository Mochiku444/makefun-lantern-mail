// The LM-1 "Lantern": an original procedural seaplane built from
// Three.js primitives — parasol wing, twin floats, radial-style nose
// with a spinning prop, navigation lights, and a modelled cockpit
// whose canvas-drawn gauges glow as darkness falls. The group origin
// sits at the float bottoms, so flight.pos.y is the contact height.
import * as THREE from 'three';
import { clamp, yawForDir } from './util.js';

const PAINT = 0xe8b13c;      // warm lantern amber
const PAINT2 = 0x2e5f6e;     // deep sea teal accents
const CREAM = 0xf3ead8;

export class Aircraft {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    const paint = new THREE.MeshStandardMaterial({ color: PAINT, roughness: 0.5, metalness: 0.15 });
    const teal = new THREE.MeshStandardMaterial({ color: PAINT2, roughness: 0.55, metalness: 0.1 });
    const cream = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.6 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.4, metalness: 0.5 });

    const add = (mesh, x, y, z, shadow = true) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      this.group.add(mesh);
      return mesh;
    };

    // Fuselage: three boxes with an OPEN cockpit tub between the nose
    // deck and the rear deck — a solid box at the pilot's station would
    // swallow the instrument panel (it did; the gauges were bisected).
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 3.6), paint), 0, 1.95, -2.9);   // nose deck, top 2.8
    add(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 3.2), paint), 0, 1.6, 0.9);     // tub, top 2.3
    add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 2.2), paint), 0, 1.9, 3.6);     // rear deck, top 2.65
    const tailCone = add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.95, 4.4, 8), paint), 0, 2.2, 5.2);
    tailCone.rotation.x = Math.PI / 2 - 0.1;
    // Belly stripe.
    add(new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.5, 6.0), teal), 0, 1.25, 0.6, false);

    // Engine cowling + prop.
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 1.6, 12), teal), 0, 2.05, -5.4)
      .rotation.x = Math.PI / 2;
    this.prop = new THREE.Group();
    this.prop.position.set(0, 2.05, -6.35);
    const bladeGeo = new THREE.BoxGeometry(0.34, 3.9, 0.1);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.35 });
    const b1 = new THREE.Mesh(bladeGeo, bladeMat); this.prop.add(b1);
    const b2 = new THREE.Mesh(bladeGeo, bladeMat); b2.rotation.z = Math.PI / 2; this.prop.add(b2);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), darkMetal);
    this.prop.add(hub);
    // Faint prop disc that fades in with rpm.
    this.propDiscMat = new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.0, 24), this.propDiscMat);
    this.prop.add(disc);
    this.group.add(this.prop);

    // Parasol wing + struts. The wing sits forward over the nose deck
    // so that from the pilot's seat it bands the top of the frame
    // instead of ceiling it (measured from the cockpit screenshot).
    const wing = add(new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.32, 2.3), paint), 0, 4.05, -1.5);
    add(new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.36, 0.5), teal), 0, 4.05, -2.55, false);
    this.aileronL = add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.8), cream), -5.4, 4.02, -0.15, false);
    this.aileronR = add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.8), cream), 5.4, 4.02, -0.15, false);
    for (const sx of [-1.75, 1.75]) {
      const strut = add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.9, 6), paint), sx, 3.25, -1.5, false);
      strut.rotation.z = sx * 0.62;
    }

    // Tail feathers.
    add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 1.5), paint), 0, 2.75, 6.9);
    this.elevator = add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 0.8), cream), 0, 2.75, 7.85, false);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 1.6), teal), 0, 3.6, 6.9);
    this.rudder = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.9), cream), 0, 3.55, 7.8, false);

    // Twin floats + struts.
    const floatGeo = new THREE.BoxGeometry(0.85, 0.7, 8.6);
    for (const sx of [-1.75, 1.75]) {
      add(new THREE.Mesh(floatGeo, teal), sx, 0.35, -0.3);
      const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.6, 6), teal), sx, 0.35, -5.3);
      tip.rotation.x = -Math.PI / 2;
      for (const sz of [-2.2, 1.8]) {
        const s = add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 6), darkMetal), sx * 0.72, 1.05, sz, false);
        s.rotation.z = sx * 0.62;
      }
    }

    // Canopy (glass) + frame.
    const glassMat = new THREE.MeshPhongMaterial({ color: 0x9fd4e8, transparent: true, opacity: 0.34, shininess: 120 });
    this.canopy = add(new THREE.Mesh(new THREE.SphereGeometry(1.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassMat), 0, 2.55, 1.55, false);
    this.canopy.scale.set(0.82, 0.78, 1.5);

    // --- Cockpit: glareshield + instrument panel with live gauges ---
    this.gaugeCanvas = document.createElement('canvas');
    this.gaugeCanvas.width = 1024; this.gaugeCanvas.height = 400;
    this.gaugeCtx = this.gaugeCanvas.getContext('2d');
    this.gaugeTex = new THREE.CanvasTexture(this.gaugeCanvas);
    this.panelMat = new THREE.MeshBasicMaterial({ map: this.gaugeTex });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.88), this.panelMat);
    panel.position.set(0, 2.84, 0.15);
    panel.rotation.x = -0.16;
    this.group.add(panel);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.1, 0.6), new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.9 }));
    shield.position.set(0, 3.14, 0.3);
    shield.rotation.x = -0.16;
    this.group.add(shield);
    // Yoke.
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 18, Math.PI), darkMetal);
    yoke.position.set(0, 2.42, 0.75);
    yoke.rotation.x = 0.5;
    this.group.add(yoke);
    this.eyePos = new THREE.Vector3(0, 3.3, 1.75); // pilot eye, local

    // Navigation lights: port red, starboard green, tail white strobe.
    this.navMatL = new THREE.MeshStandardMaterial({ color: 0xff2a22, emissive: 0xff2a22, emissiveIntensity: 0.4 });
    this.navMatR = new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 0.4 });
    this.navMatT = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 });
    add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), this.navMatL), -7.7, 4.05, -1.5, false);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), this.navMatR), 7.7, 4.05, -1.5, false);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), this.navMatT), 0, 2.75, 8.3, false);

    // Landing light (spot) for night finals.
    this.spot = new THREE.SpotLight(0xffe6bb, 0, 420, 0.32, 0.5, 1.2);
    this.spot.position.set(0, 1.8, -5.6);
    this.spotTarget = new THREE.Object3D();
    this.spotTarget.position.set(0, -6, -120);
    this.group.add(this.spotTarget);
    this.spot.target = this.spotTarget;
    this.group.add(this.spot);

    scene.add(this.group);
    this.propAngle = 0;
    this.gaugeTimer = 0;
    this.strobeT = 0;
    this.drawGauges({ speed: 0, alt: 0, vs: 0, heading: 0, pitch: 0, roll: 0, throttle: 0, fuel: 1 });
  }

  setLampFactor(f, spotOn) {
    this.navMatL.emissiveIntensity = 0.3 + f * 0.8;
    this.navMatR.emissiveIntensity = 0.3 + f * 0.8;
    this.spot.intensity = spotOn ? 2600 * Math.min(1, f) : 0;
    const glow = 0.62 + 0.38 * Math.min(1, f * 0.55);
    this.panelMat.color.setScalar(glow);
  }

  update(dt, flight, controls) {
    const g = this.group;
    g.position.copy(flight.pos);
    // Model nose is -Z; yawForDir maps the flight heading (forward =
    // (sin h, -cos h)) onto it. Plain rotation.y = heading would point
    // the nose mirror-east of the velocity — the sideways-plane bug.
    g.rotation.y = yawForDir(Math.sin(flight.heading), -Math.cos(flight.heading));
    g.rotation.x = flight.pitch;
    g.rotation.z = -flight.roll;
    // Prop spin follows throttle + speed.
    const rpm = 2 + flight.throttle * 26 + flight.speed * 0.12;
    this.propAngle += dt * rpm;
    this.prop.rotation.z = this.propAngle;
    this.propDiscMat.opacity = clamp((flight.throttle - 0.25) * 0.22, 0, 0.16);
    // Control surfaces.
    this.elevator.rotation.x = -controls.pitch * 0.4;
    this.aileronL.rotation.x = controls.roll * 0.35;
    this.aileronR.rotation.x = -controls.roll * 0.35;
    this.rudder.rotation.y = -controls.yaw * 0.4;
    // Tail strobe: double-blink each second.
    this.strobeT = (this.strobeT + dt) % 1.1;
    this.navMatT.emissiveIntensity = (this.strobeT < 0.05 || (this.strobeT > 0.14 && this.strobeT < 0.19)) ? 3.2 : 0.15;
    // Gauges at ~12 Hz.
    this.gaugeTimer += dt;
    if (this.gaugeTimer > 0.083) {
      this.gaugeTimer = 0;
      this.drawGauges(flight);
    }
  }

  drawGauges(f) {
    const c = this.gaugeCtx, W = 1024, H = 400;
    c.fillStyle = '#14161a';
    c.fillRect(0, 0, W, H);
    const dial = (x, y, r, label, draw) => {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = '#1e2126'; c.fill();
      c.lineWidth = 5; c.strokeStyle = '#3d434c'; c.stroke();
      draw(x, y, r);
      c.fillStyle = '#aebfd0';
      c.font = `bold ${Math.round(r * 0.26)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillText(label, x, y + r * 0.62);
    };
    const needle = (x, y, r, ang, color = '#ffd98a') => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(ang) * r * 0.78, y + Math.sin(ang) * r * 0.78);
      c.lineWidth = 6; c.strokeStyle = color; c.stroke();
      c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fillStyle = '#0c0e11'; c.fill();
    };
    const ticks = (x, y, r, n, a0, a1) => {
      c.strokeStyle = '#8fa3b8'; c.lineWidth = 3;
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * (i / n);
        c.beginPath();
        c.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
        c.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
        c.stroke();
      }
    };
    const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25;
    // ASI (kt, 0-90)
    dial(110, 130, 82, 'AIRSPEED', (x, y, r) => {
      ticks(x, y, r, 9, A0, A1);
      needle(x, y, r, A0 + (A1 - A0) * clamp(f.speed * 1.944 / 90, 0, 1));
    });
    // Artificial horizon
    dial(300, 130, 82, 'ATTITUDE', (x, y, r) => {
      c.save();
      c.beginPath(); c.arc(x, y, r - 6, 0, Math.PI * 2); c.clip();
      c.translate(x, y); c.rotate(-(f.roll || 0));
      const py = clamp((f.pitch || 0) * 90, -34, 34);
      c.fillStyle = '#2d6da3'; c.fillRect(-r, -r + py, r * 2, r * 2);
      c.fillStyle = '#7a5b34'; c.fillRect(-r, py, r * 2, r * 2);
      c.fillStyle = '#fff'; c.fillRect(-r, py - 2, r * 2, 4);
      c.restore();
      c.strokeStyle = '#ffd98a'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(x - 30, y); c.lineTo(x - 8, y); c.moveTo(x + 8, y); c.lineTo(x + 30, y); c.stroke();
    });
    // ALT (ft, 0-3000)
    dial(490, 130, 82, 'ALTIMETER', (x, y, r) => {
      ticks(x, y, r, 10, A0, A1);
      needle(x, y, r, A0 + (A1 - A0) * clamp((f.pos ? f.pos.y * 3.281 : 0) / 3000, 0, 1));
    });
    // HDG
    dial(680, 130, 82, 'HEADING', (x, y, r) => {
      c.fillStyle = '#dfe9f5';
      c.font = `bold ${Math.round(r * 0.3)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      const hdg = ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
      c.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', x, y + 10);
      needle(x, y, r, -Math.PI / 2, '#8fd0ff'); // lubber line: readout is the heading
    });
    // VSI (fpm ±2000)
    dial(870, 130, 82, 'VERT SPEED', (x, y, r) => {
      ticks(x, y, r, 8, A0, A1);
      needle(x, y, r, A0 + (A1 - A0) * clamp(((f.verticalSpeed || 0) * 196.85 + 2000) / 4000, 0, 1), '#9fe8a9');
    });
    // Bottom row: throttle + fuel bars and a warm panel lamp strip.
    c.fillStyle = '#0c0e11'; c.fillRect(40, 268, 944, 104);
    const bar = (x, label, frac, color) => {
      c.fillStyle = '#aebfd0'; c.font = 'bold 26px system-ui, sans-serif'; c.textAlign = 'left';
      c.fillText(label, x, 306);
      c.fillStyle = '#262b31'; c.fillRect(x, 318, 400, 30);
      c.fillStyle = color; c.fillRect(x, 318, 400 * clamp(frac, 0, 1), 30);
    };
    bar(60, 'THROTTLE', f.throttle || 0, '#ffd98a');
    bar(560, 'FUEL', f.fuel == null ? 1 : f.fuel, (f.fuel != null && f.fuel < 0.22) ? '#ff7a6b' : '#9fe8a9');
    this.gaugeTex.needsUpdate = true;
  }
}

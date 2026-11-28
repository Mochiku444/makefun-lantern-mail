// DOM HUD: objective panel (mission, current instruction, progress,
// score), THR/FUEL/HULL bars, centre message flashes, and the off-
// course arrow that points at the next lantern. Canvas instruments
// live in hud-instruments.js; the ATC strip is atc.js.
import { clamp, wrapAngle } from './util.js';

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.objTitle = document.getElementById('obj-title');
    this.objText = document.getElementById('obj-text');
    this.objSub = document.getElementById('obj-sub');
    this.score = document.getElementById('hud-score');
    this.barThr = document.getElementById('bar-thr');
    this.barFuel = document.getElementById('bar-fuel');
    this.barHull = document.getElementById('bar-hull');
    this.fuelRow = document.getElementById('row-fuel');
    this.message = document.getElementById('message');
    this.arrow = document.getElementById('ring-arrow');
    this.vsEl = document.getElementById('hud-vs');
    this.msgUntil = 0;
  }

  show() { this.root.classList.remove('hidden'); }
  hide() { this.root.classList.add('hidden'); }

  flash(text, ms = 2100) {
    this.message.textContent = text;
    this.message.style.opacity = '1';
    this.msgUntil = performance.now() + ms;
  }

  update(flight, sortie, course, score, phase) {
    // Objective panel.
    this.objTitle.textContent = sortie ? sortie.name.toUpperCase() : '';
    let text = '';
    if (phase === 'brief') text = 'Throttle up — Shift to advance, Ctrl to retard';
    else if (course && !course.complete) {
      const nxt = course.next;
      text = nxt.def.kind === 'drop'
        ? (nxt.def.rescue ? 'LOW PASS — drop the rescue supplies at the flare' : `LOW PASS — drop: ${nxt.def.label}`)
        : `Fly the lanterns — ${course.index} of ${course.total} lit`;
    } else if (phase === 'fly') text = 'Course complete — return and land on the strip';
    this.objText.textContent = text;
    this.objSub.textContent = flight.engineOut ? 'ENGINE OUT — GLIDE' : (flight.onGround ? '' : '');
    this.score.textContent = String(score).padStart(6, '0');

    // Bars.
    this.barThr.style.width = `${flight.throttle * 100}%`;
    this.barFuel.style.width = `${flight.fuel * 100}%`;
    this.barHull.style.width = `${flight.hull * 100}%`;
    this.fuelRow.classList.toggle('warn', flight.fuel < 0.22);

    // Sink readout near the reticle on approach.
    const vs = flight.verticalSpeed * 196.85;
    this.vsEl.textContent = flight.onGround ? '' : `${vs > 0 ? '+' : ''}${Math.round(vs)} FPM`;

    // Message fade.
    if (performance.now() > this.msgUntil) this.message.style.opacity = '0';

    // Direction arrow to the next lantern (screen-space, heading-relative).
    if (course && !course.complete && !flight.onGround) {
      const nxt = course.next.def;
      const dx = nxt.x - flight.pos.x, dz = nxt.z - flight.pos.z;
      const bearing = Math.atan2(dx, -dz);
      const rel = wrapAngle(bearing - flight.heading);
      this.arrow.style.opacity = '1';
      this.arrow.style.transform = `translate(-50%, 0) rotate(${rel}rad)`;
    } else {
      this.arrow.style.opacity = '0';
    }
  }
}

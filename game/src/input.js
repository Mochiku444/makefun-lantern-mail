// Unified input: keyboard, mouse-drag stick, and touch (virtual stick
// + throttle slider + brake button, all targets ≥44px). Produces one
// controls object the flight model consumes: pitch/roll/yaw in
// [-1, 1], throttle in [0, 1], brake held. Menu keys are forwarded to
// main through onKey so screens and flight share one listener.
import { clamp } from './util.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.throttle = 0;
    this.brakeTouch = false;
    this.stick = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
    this.thrTouch = { active: false, id: null };
    this.onKey = null;
    this.onGesture = null;
    this.isTouch = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        if (this.onKey) this.onKey(e.code, true);
        if (this.onGesture) this.onGesture();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (this.onKey) this.onKey(e.code, false);
    });
    window.addEventListener('blur', () => this.keys.clear());

    // Mouse-drag stick on the canvas.
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      this.stick.active = true; this.stick.id = e.pointerId;
      this.stick.sx = e.clientX; this.stick.sy = e.clientY;
      this.stick.dx = 0; this.stick.dy = 0;
      if (this.onGesture) this.onGesture();
    });
    window.addEventListener('pointermove', (e) => {
      if (this.stick.active && e.pointerId === this.stick.id && e.pointerType !== 'touch') {
        this.stick.dx = clamp((e.clientX - this.stick.sx) / 90, -1, 1);
        this.stick.dy = clamp((e.clientY - this.stick.sy) / 90, -1, 1);
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerId === this.stick.id) { this.stick.active = false; this.stick.dx = 0; this.stick.dy = 0; }
    });

    // Touch stick zone (left half overlay element).
    const zone = document.getElementById('touch-stick');
    if (zone) {
      zone.addEventListener('pointerdown', (e) => {
        this.isTouch = true;
        this.stick.active = true; this.stick.id = e.pointerId;
        this.stick.sx = e.clientX; this.stick.sy = e.clientY;
        this.stick.dx = 0; this.stick.dy = 0;
        zone.setPointerCapture(e.pointerId);
        const knob = document.getElementById('stick-knob');
        if (knob) { knob.style.left = `${e.clientX}px`; knob.style.top = `${e.clientY}px`; knob.style.opacity = '1'; }
        if (this.onGesture) this.onGesture();
      });
      zone.addEventListener('pointermove', (e) => {
        if (!this.stick.active || e.pointerId !== this.stick.id) return;
        this.stick.dx = clamp((e.clientX - this.stick.sx) / 70, -1, 1);
        this.stick.dy = clamp((e.clientY - this.stick.sy) / 70, -1, 1);
        const knob = document.getElementById('stick-knob');
        if (knob) {
          knob.style.left = `${this.stick.sx + this.stick.dx * 52}px`;
          knob.style.top = `${this.stick.sy + this.stick.dy * 52}px`;
        }
      });
      const end = (e) => {
        if (e.pointerId !== this.stick.id) return;
        this.stick.active = false; this.stick.dx = 0; this.stick.dy = 0;
        const knob = document.getElementById('stick-knob');
        if (knob) knob.style.opacity = '0';
      };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
    }

    // Touch throttle slider.
    const thr = document.getElementById('touch-throttle');
    if (thr) {
      const setFromEvent = (e) => {
        const r = thr.getBoundingClientRect();
        this.throttle = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
        const fill = document.getElementById('thr-fill');
        if (fill) fill.style.height = `${this.throttle * 100}%`;
      };
      thr.addEventListener('pointerdown', (e) => {
        this.isTouch = true;
        this.thrTouch.active = true; this.thrTouch.id = e.pointerId;
        thr.setPointerCapture(e.pointerId);
        setFromEvent(e);
        if (this.onGesture) this.onGesture();
      });
      thr.addEventListener('pointermove', (e) => {
        if (this.thrTouch.active && e.pointerId === this.thrTouch.id) setFromEvent(e);
      });
      const end = (e) => { if (e.pointerId === this.thrTouch.id) this.thrTouch.active = false; };
      thr.addEventListener('pointerup', end);
      thr.addEventListener('pointercancel', end);
    }

    const brakeBtn = document.getElementById('btn-brake-touch');
    if (brakeBtn) {
      brakeBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); this.brakeTouch = true; });
      brakeBtn.addEventListener('pointerup', () => { this.brakeTouch = false; });
      brakeBtn.addEventListener('pointerleave', () => { this.brakeTouch = false; });
    }
  }

  setThrottle(v) {
    this.throttle = clamp(v, 0, 1);
    const fill = document.getElementById('thr-fill');
    if (fill) fill.style.height = `${this.throttle * 100}%`;
  }

  update(dt) {
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) this.setThrottle(this.throttle + dt * 0.55);
    if (this.keys.has('ControlLeft') || this.keys.has('ControlRight')) this.setThrottle(this.throttle - dt * 0.55);

    let pitch = 0, roll = 0, yaw = 0;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) pitch += 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) pitch -= 1;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) roll -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) roll += 1;
    if (this.keys.has('KeyQ')) yaw -= 1;
    if (this.keys.has('KeyE')) yaw += 1;
    if (this.stick.active) {
      roll += this.stick.dx;
      pitch += -this.stick.dy;
    }
    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      yaw: clamp(yaw, -1, 1),
      throttle: this.throttle,
      brake: this.keys.has('Space') || this.brakeTouch,
    };
  }
}

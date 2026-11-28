// Canvas flight instruments for the HUD: scrolling speed and altitude
// TAPES (not loose numbers — the top-band entries all use tapes), a
// compass strip, and a round heading-up radar with blips for the next
// lantern, the drop target, Lantern Rock, traffic and the home strip.
import { clamp, wrapAngle } from './util.js';

function tape(ctx, w, h, value, opts) {
  const { step, label, unit, color } = opts;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(8,14,22,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(160,200,230,0.35)';
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  const pxPerUnit = h / (step * 6);
  const midY = h / 2;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = opts.align === 'left' ? 'left' : 'right';
  const tx = opts.align === 'left' ? 8 : w - 8;
  const first = Math.floor((value - step * 3) / step) * step;
  for (let v = first; v <= value + step * 3.2; v += step) {
    if (v < 0) continue;
    const y = midY + (value - v) * pxPerUnit;
    if (y < -8 || y > h + 8) continue;
    ctx.fillStyle = 'rgba(210,230,245,0.9)';
    ctx.fillRect(opts.align === 'left' ? w - 14 : 0, y - 1, 14, 2);
    ctx.fillText(String(Math.round(v)), tx, y + 4);
  }
  // Current-value readout box.
  ctx.fillStyle = 'rgba(10,18,28,0.92)';
  const bw = 58, bh = 26;
  const bx = opts.align === 'left' ? 4 : w - bw - 4;
  ctx.fillRect(bx, midY - bh / 2, bw, bh);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(bx, midY - bh / 2, bw, bh);
  ctx.fillStyle = color;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), bx + bw / 2, midY + 6);
  ctx.fillStyle = 'rgba(190,215,235,0.85)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(`${label} ${unit}`, w / 2, 13);
}

export class Instruments {
  constructor(els) {
    this.spd = els.spd.getContext('2d');
    this.alt = els.alt.getContext('2d');
    this.hdg = els.hdg.getContext('2d');
    this.radar = els.radar.getContext('2d');
    this.spdEl = els.spd; this.altEl = els.alt; this.hdgEl = els.hdg; this.radarEl = els.radar;
    this.sweep = 0;
  }

  draw(flight, world, dt) {
    const kt = flight.speed * 1.944;
    const ft = Math.max(0, (flight.pos.y - 14)) * 3.281;
    tape(this.spd, this.spdEl.width, this.spdEl.height, kt, { step: 10, label: 'SPD', unit: 'KT', color: '#ffd98a', align: 'right' });
    tape(this.alt, this.altEl.width, this.altEl.height, ft, { step: 100, label: 'ALT', unit: 'FT', color: '#9fe8a9', align: 'left' });
    this.drawCompass(flight);
    this.drawRadar(flight, world, dt);
  }

  drawCompass(flight) {
    const ctx = this.hdg, w = this.hdgEl.width, h = this.hdgEl.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8,14,22,0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(160,200,230,0.35)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    const hdgDeg = ((flight.heading * 180 / Math.PI) % 360 + 360) % 360;
    const pxPerDeg = 2.4;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let d = -60; d <= 60; d += 5) {
      const deg = ((Math.round((hdgDeg + d) / 5) * 5) % 360 + 360) % 360;
      const x = w / 2 + (deg - hdgDeg + (Math.abs(deg - hdgDeg) > 180 ? (deg > hdgDeg ? -360 : 360) : 0)) * pxPerDeg;
      if (x < 6 || x > w - 6) continue;
      ctx.fillStyle = 'rgba(210,230,245,0.85)';
      ctx.fillRect(x - 0.5, h - 10, 1.5, deg % 15 === 0 ? 8 : 4);
      if (deg % 30 === 0) ctx.fillText(names[deg] || String(deg / 10).padStart(2, '0'), x, 15);
    }
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 6, h - 2); ctx.lineTo(w / 2 + 6, h - 2); ctx.lineTo(w / 2, h - 10);
    ctx.closePath(); ctx.fill();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(String(Math.round(hdgDeg)).padStart(3, '0') + '°', w / 2, h - 14);
  }

  drawRadar(flight, world, dt) {
    const ctx = this.radar, w = this.radarEl.width, h = this.radarEl.height;
    const cx = w / 2, cy = h / 2, R = w / 2 - 4;
    const RANGE = 3000;
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6,16,14,0.62)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,220,180,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120,220,180,0.18)'; ctx.stroke();
    // Sweep.
    this.sweep = (this.sweep + dt * 0.9) % (Math.PI * 2);
    const grad = ctx.createConicGradient ? null : null;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, this.sweep - 0.5, this.sweep);
    ctx.closePath();
    ctx.fillStyle = 'rgba(120,255,190,0.07)';
    ctx.fill();
    // Blips, heading-up: rotate world offsets by -heading.
    const sinH = Math.sin(flight.heading), cosH = Math.cos(flight.heading);
    const blip = (wx, wz, color, size = 3, ring = false) => {
      const dx = wx - flight.pos.x, dz = wz - flight.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > RANGE) return;
      // Heading-up: screen up = aircraft forward, right = starboard.
      const right = dx * cosH + dz * sinH;
      const fwd = dx * sinH - dz * cosH;
      const sx = cx + (right / RANGE) * R;
      const sy = cy - (fwd / RANGE) * R;
      ctx.beginPath(); ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.fill();
      if (ring) { ctx.beginPath(); ctx.arc(sx, sy, size + 3.5, 0, Math.PI * 2); ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.stroke(); }
    };
    if (world) {
      // Home strip as a short line.
      blip(0, 0, 'rgba(200,220,240,0.8)', 2.5);
      if (world.lighthouse) blip(world.lighthouse.x, world.lighthouse.z, '#ffe9b0', 3);
      if (world.boat) blip(world.boat.x, world.boat.z, '#9fd0ff', 2.5);
      if (world.plane) blip(world.plane.x, world.plane.z, '#9fd0ff', 2.5);
      if (world.rings) {
        world.rings.forEach((r, i) => {
          if (r.passed) return;
          const isNext = i === world.nextIndex;
          blip(r.def.x, r.def.z, r.def.kind === 'drop' ? '#53e0d4' : isNext ? '#ffb84d' : 'rgba(255,184,77,0.4)', isNext ? 4 : 2.5, isNext);
        });
      }
    }
    // Own ship: triangle pointing up.
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4.5, cy + 5); ctx.lineTo(cx - 4.5, cy + 5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
  }
}

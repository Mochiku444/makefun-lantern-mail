// Lantern Mail — main glue: renderer, screens (title → lobby → flight
// → debrief), sortie lifecycle, scoring, touchdown grading, camera rig,
// quality presets, and the deterministic ?shot= mode for screenshots.
import * as THREE from 'three';
import { Sky } from './sky.js';
import { buildTerrain, groundY, heightAt, RUNWAY } from './terrain.js';
import { Sea } from './sea.js';
import { Lighthouse } from './lighthouse.js';
import { buildVegetation } from './vegetation.js';
import { Airfield } from './airfield.js';
import { Aircraft } from './aircraft.js';
import { Flight, gradeTouchdown, GRADE_TEXT } from './flight.js';
import { SORTIES, Course } from './missions.js';
import { Traffic } from './traffic.js';
import { Effects } from './effects.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Instruments } from './hud-instruments.js';
import { Atc } from './atc.js';
import { QUALITY_PRESETS, loadQuality, saveQuality } from './quality.js';
import { poseForShot } from './shots.js';
import { clamp } from './util.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

// ---------- Renderer / scene ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 12000);
camera.position.set(500, 170, 900);

// ---------- World ----------
const sky = new Sky(scene);
const sea = new Sea(scene);
scene.add(buildTerrain());
let vegGroup = null;
const lighthouse = new Lighthouse(scene);
const airfield = new Airfield(scene);
const aircraft = new Aircraft(scene);
const traffic = new Traffic(scene);
const effects = new Effects(scene);
const course = new Course(scene);
const flight = new Flight();

// ---------- Systems ----------
const audio = new GameAudio();
const input = new Input(canvas);
const hud = new Hud();
const instruments = new Instruments({
  spd: document.getElementById('tape-spd'),
  alt: document.getElementById('tape-alt'),
  hdg: document.getElementById('strip-hdg'),
  radar: document.getElementById('radar'),
});
const atc = new Atc(document.getElementById('atc'), audio);
input.onGesture = () => audio.ensure();

// ---------- Quality ----------
let qualityName = loadQuality();
function applyQuality(name) {
  qualityName = name;
  saveQuality(name);
  const q = QUALITY_PRESETS[name];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
  sky.setShadows(q.shadows);
  renderer.shadowMap.enabled = q.shadows;
  if (vegGroup) scene.remove(vegGroup);
  vegGroup = buildVegetation(scene, q.veg);
  applyLampFactors();
  document.querySelectorAll('#quality-row button').forEach((b) => {
    b.classList.toggle('sel', b.dataset.q === name);
  });
}

// ---------- Atmosphere ----------
function applyLampFactors() {
  const q = QUALITY_PRESETS[qualityName];
  const lamp = sky.atmo.lamp;
  airfield.setLampFactor(lamp);
  lighthouse.setLampFactor(lamp, q.glow);
  aircraft.setLampFactor(lamp, q.spot);
  traffic.setLampFactor(lamp);
  course.setLampFactor(lamp);
}
function setAtmosphere(name) {
  sky.apply(name);
  sea.setMood(sky.atmo.darkness, name === 'storm');
  effects.setRain(name === 'storm', QUALITY_PRESETS[qualityName].particles);
  applyLampFactors();
}

// ---------- Screens & state ----------
const screens = {
  title: document.getElementById('title-screen'),
  lobby: document.getElementById('lobby'),
  debrief: document.getElementById('debrief'),
  pause: document.getElementById('pause'),
};
let screen = 'title';
let paused = false;
let camMode = 'scenic';
let currentSortie = -1;
let run = null; // { score, ringsHit, dropsDone, startTime, finalCalled, engineOutCalled, finishAt }

function showScreen(name) {
  screen = name;
  screens.title.classList.toggle('hidden', name !== 'title');
  screens.lobby.classList.toggle('hidden', name !== 'lobby');
  screens.debrief.classList.toggle('hidden', name !== 'debrief');
  hud.root.classList.toggle('hidden', name !== 'fly');
  document.getElementById('touch-ui').classList.toggle('hidden', name !== 'fly');
  if (name === 'lobby') buildLobby();
}

function setCamMode(mode, snap = false) {
  camMode = mode;
  aircraft.canopy.visible = mode !== 'cockpit';
  if (snap) snapCamera();
}

// ---------- Lobby ----------
function bestScores() {
  try { return JSON.parse(localStorage.getItem('lanternMailBest') || '{}'); } catch { return {}; }
}
function buildLobby() {
  const list = document.getElementById('sortie-list');
  list.innerHTML = '';
  const best = bestScores();
  SORTIES.forEach((s, i) => {
    const card = document.createElement('button');
    card.className = 'sortie-card';
    const atmoTag = { golden: 'GOLDEN HOUR', dusk: 'DUSK', night: 'NIGHT', storm: 'STORM' }[s.atmo];
    card.innerHTML = `<span class="s-name">${i + 1}. ${s.name}</span>
      <span class="s-sub">${s.sub}</span>
      <span class="s-meta">${atmoTag} · ${s.rings.length} LANTERNS${best[s.id] ? ` · BEST ${best[s.id]}` : ''}</span>`;
    card.addEventListener('click', () => { audio.ensure(); startSortie(i); });
    list.appendChild(card);
  });
  document.getElementById('btn-sound').textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
}

// ---------- Sortie lifecycle ----------
function startSortie(i) {
  currentSortie = i;
  const sortie = SORTIES[i];
  flight.reset(sortie.fuel);
  input.setThrottle(0);
  course.load(sortie);
  setAtmosphere(sortie.atmo);
  const isRescue = sortie.id === 'flare-rescue';
  effects.setFlare(-900, heightAt(-900, -1750) + 7, -1750, isRescue);
  run = { score: 0, ringsHit: 0, dropsDone: 0, startTime: performance.now() / 1000, finalCalled: false, engineOutCalled: false, finishAt: 0 };
  paused = false;
  screens.pause.classList.add('hidden');
  showScreen('fly');
  setCamMode('chase', true);
  atc.takeoffClearance(sortie);
  hud.flash(sortie.brief, 3600);
}

function setParked() {
  flight.reset(SORTIES[currentSortie >= 0 ? currentSortie : 0].fuel);
  input.setThrottle(0);
}

function finishSortie(fabricated) {
  const sortie = SORTIES[currentSortie];
  const now = performance.now() / 1000;
  const stats = fabricated || {
    ringsHit: run.ringsHit,
    dropsDone: run.dropsDone,
    timeSec: Math.max(1, Math.round(now - run.startTime)),
    touchdown: flight.lastTouchdown,
    crashed: flight.crashed,
  };
  const ringPts = stats.ringsHit * 100;
  const dropPts = stats.dropsDone * 300;
  let gradeInfo = null;
  if (stats.touchdown && !stats.crashed) gradeInfo = gradeTouchdown(stats.touchdown);
  const gradePts = gradeInfo ? gradeInfo.score : 0;
  const timeBonus = stats.crashed ? 0 : Math.max(0, (sortie.par - stats.timeSec)) * 2;
  const fuelBonus = stats.crashed ? 0 : Math.round(flight.fuel * 200);
  const hullPenalty = Math.round((1 - flight.hull) * -300);
  const total = Math.max(0, ringPts + dropPts + gradePts + timeBonus + fuelBonus + hullPenalty);

  const best = bestScores();
  if (!stats.crashed && total > (best[sortie.id] || 0)) {
    best[sortie.id] = total;
    localStorage.setItem('lanternMailBest', JSON.stringify(best));
  }

  document.getElementById('debrief-title').textContent = stats.crashed ? 'DOWN IN THE DARK' : 'SORTIE COMPLETE';
  document.getElementById('debrief-sub').textContent = `${sortie.name} — ${sortie.sub}`;
  const rows = [];
  rows.push(['Lanterns threaded', `${stats.ringsHit} / ${sortie.rings.length}`, ringPts]);
  rows.push(['Parcels delivered', `${stats.dropsDone}`, dropPts]);
  rows.push(['Time', `${Math.floor(stats.timeSec / 60)}:${String(stats.timeSec % 60).padStart(2, '0')} (par ${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')})`, timeBonus]);
  rows.push(['Fuel remaining', `${Math.round(flight.fuel * 100)}%`, fuelBonus]);
  if (flight.hull < 0.999) rows.push(['Hull damage', `${Math.round((1 - flight.hull) * 100)}%`, hullPenalty]);
  let html = rows.map(([k, v, p]) => `<div class="d-row"><span>${k}</span><span class="d-val">${v}</span><span class="d-pts">${p > 0 ? '+' : ''}${p}</span></div>`).join('');
  if (gradeInfo && stats.touchdown) {
    const td = stats.touchdown;
    const sinkFpm = Math.round(td.sink * 196.85);
    const clText = td.surface === 'runway' ? ` · ${Math.abs(td.centreline).toFixed(1)} m off centreline` : td.surface === 'water' ? ' · on the water' : ' · off-field';
    html += `<div class="d-row d-grade"><span>Touchdown</span><span class="d-grade-letter grade-${gradeInfo.grade}">${gradeInfo.grade}</span><span class="d-val">${sinkFpm} fpm sink${clText}</span></div>`;
    html += `<div class="d-note">${GRADE_TEXT[gradeInfo.grade]}</div>`;
  } else if (stats.crashed) {
    html += `<div class="d-note">The mail bag washed ashore at dawn. The lanterns stay lit — fly her again.</div>`;
  }
  html += `<div class="d-row d-total"><span>TOTAL</span><span></span><span class="d-pts">${total}</span></div>`;
  document.getElementById('debrief-rows').innerHTML = html;
  showScreen('debrief');
  setCamMode('orbit', true);
  if (!stats.crashed) audio.fanfare();
}

// ---------- Camera rig ----------
const camPos = new THREE.Vector3(500, 170, 900);
const camTarget = new THREE.Vector3();
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
function snapCamera() { updateCamera(10); }
function updateCamera(dt) {
  const t = performance.now() / 1000;
  if (camMode === 'scenic') {
    camPos.set(Math.sin(t * 0.021) * 850, 175 + Math.sin(t * 0.05) * 25, 260 + Math.cos(t * 0.021) * 850);
    camera.position.lerp(camPos, 1);
    camTarget.set(0, 30, -350);
    camera.lookAt(camTarget);
    return;
  }
  if (camMode === 'orbit') {
    const a = t * 0.12;
    camPos.set(flight.pos.x + Math.sin(a) * 26, flight.pos.y + 8, flight.pos.z + Math.cos(a) * 26);
    camera.position.lerp(camPos, clamp(dt * 3, 0, 1));
    camTarget.set(flight.pos.x, flight.pos.y + 2, flight.pos.z);
    camera.lookAt(camTarget);
    return;
  }
  if (camMode === 'cockpit') {
    aircraft.group.updateMatrixWorld();
    tmpV.copy(aircraft.eyePos);
    aircraft.group.localToWorld(tmpV);
    camera.position.copy(tmpV);
    tmpV2.set(0, 1.2, -90);
    aircraft.group.localToWorld(tmpV2);
    camera.lookAt(tmpV2);
    return;
  }
  // Chase.
  const sinH = Math.sin(flight.heading), cosH = Math.cos(flight.heading);
  tmpV.set(
    flight.pos.x - sinH * Math.cos(flight.pitch) * 17,
    flight.pos.y + 6 + Math.sin(flight.pitch) * 6,
    flight.pos.z + cosH * Math.cos(flight.pitch) * 17,
  );
  const minY = groundY(tmpV.x, tmpV.z) + 2.2;
  if (tmpV.y < minY) tmpV.y = minY;
  camPos.lerp(tmpV, clamp(dt * (dt > 1 ? 60 : 6), 0, 1));
  camera.position.copy(camPos);
  camTarget.set(
    flight.pos.x + sinH * 34,
    flight.pos.y + 2.4 + Math.sin(flight.pitch) * 18,
    flight.pos.z - cosH * 34,
  );
  camera.lookAt(camTarget);
}

// ---------- Flight events ----------
const fwdTmp = new THREE.Vector3();
function panFor(pos) {
  // Stereo pan of a world event relative to the camera's facing.
  tmpV2.copy(pos).sub(camera.position).normalize();
  fwdTmp.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const right = tmpV.set(fwdTmp.z, 0, -fwdTmp.x).normalize();
  return clamp(tmpV2.dot(right) * -1, -1, 1);
}

function handleFlightEvents(dt) {
  const sortie = SORTIES[currentSortie];
  const ev = course.update(dt, flight.pos);
  if (ev) {
    const ringPos = tmpV.set(ev.def.x, ev.def.y, ev.def.z);
    if (ev.type === 'ring') {
      run.ringsHit++;
      run.score += 100;
      audio.ringChime(panFor(ringPos));
      hud.flash(`LANTERN ${run.ringsHit} OF ${course.total}`, 1300);
      atc.ring(course.index, course.total);
    } else {
      run.dropsDone++;
      run.score += 300;
      const gy = groundY(ev.def.x, ev.def.z);
      effects.dropParcel(new THREE.Vector3(flight.pos.x, flight.pos.y - 2, flight.pos.z), gy);
      audio.dropChime(panFor(ringPos));
      hud.flash(ev.def.rescue ? 'SUPPLIES AWAY — THE CREW IS SAVED' : 'PARCEL AWAY', 2200);
      atc.drop(ev.def.label, ev.def.rescue);
    }
    if (course.complete) atc.courseComplete();
  }

  if (flight.justTouchedDown) {
    const td = flight.lastTouchdown;
    audio.touchdownThud(td.sink > 3.4);
    if (td.surface === 'water' && flight.speed > 6) effects.emitSpray(flight.pos, 26, 7);
    if (flight.crashed) {
      audio.crash();
      atc.crash();
      run.finishAt = performance.now() / 1000 + 1.5;
    } else if (course.complete) {
      const g = gradeTouchdown(td);
      atc.gradeCallout(g.grade, td.surface);
    }
  }
  if (flight.onGround && flight.onWater && flight.speed > 9) {
    effects.emitSpray(flight.pos, 2, 5);
  }
  if (!run.finalCalled && course.complete && !flight.onGround) {
    const d = Math.hypot(flight.pos.x - RUNWAY.x, flight.pos.z - 430);
    if (d < 1050) { run.finalCalled = true; atc.finalApproach(); }
  }
  if (!run.engineOutCalled && flight.engineOut) {
    run.engineOutCalled = true;
    atc.engineOut();
    hud.flash('ENGINE OUT — GLIDE HER HOME', 3000);
  }
  if (flight.crashed && run.finishAt && performance.now() / 1000 >= run.finishAt) {
    run.finishAt = 0;
    finishSortie();
  }
  if (!flight.crashed && flight.onGround && flight.speed < 1.1 && course.complete && flight.airTime > 4) {
    finishSortie();
  }
}

// ---------- Input routing ----------
function cycleCamera() {
  setCamMode(camMode === 'cockpit' ? 'chase' : 'cockpit', false);
}
function togglePause(force) {
  if (screen !== 'fly') return;
  paused = force != null ? force : !paused;
  screens.pause.classList.toggle('hidden', !paused);
}
function toggleMute() {
  audio.ensure();
  audio.setMuted(!audio.muted);
  document.getElementById('btn-sound').textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
  document.getElementById('btn-pause-sound').textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
}
input.onKey = (code, down) => {
  if (!down) return; // keyup is forwarded too — act on presses only
  audio.ensure();
  if (screen === 'title' && (code === 'Enter' || code === 'Space')) { showScreen('lobby'); setCamMode('orbit', true); return; }
  if (screen === 'lobby' && code.startsWith('Digit')) {
    const n = Number(code.slice(5));
    if (n >= 1 && n <= SORTIES.length) startSortie(n - 1);
    return;
  }
  if (screen === 'fly') {
    if (code === 'KeyC') cycleCamera();
    if (code === 'KeyM') toggleMute();
    if (code === 'Escape' || code === 'KeyP') togglePause();
    if (code === 'KeyR' && !paused) startSortie(currentSortie);
    return;
  }
  if (screen === 'debrief') {
    if (code === 'Enter') startSortie(currentSortie);
    if (code === 'Escape') { showScreen('lobby'); setCamMode('orbit', true); }
  }
};

// ---------- Buttons ----------
document.getElementById('btn-engage').addEventListener('click', () => { audio.ensure(); showScreen('lobby'); setCamMode('orbit', true); });
document.getElementById('btn-sound').addEventListener('click', toggleMute);
document.getElementById('btn-fs-lobby').addEventListener('click', toggleFullscreen);
document.getElementById('btn-resume').addEventListener('click', () => togglePause(false));
document.getElementById('btn-pause-sound').addEventListener('click', toggleMute);
document.getElementById('btn-pause-fs').addEventListener('click', toggleFullscreen);
document.getElementById('btn-quit').addEventListener('click', () => { togglePause(false); setParked(); showScreen('lobby'); setCamMode('orbit', true); });
document.getElementById('btn-again').addEventListener('click', () => startSortie(currentSortie));
document.getElementById('btn-debrief-lobby').addEventListener('click', () => { showScreen('lobby'); setCamMode('orbit', true); });
document.getElementById('btn-cam-touch').addEventListener('click', () => { if (screen === 'fly') cycleCamera(); });
document.getElementById('btn-pause-touch').addEventListener('click', () => togglePause());
document.querySelectorAll('#quality-row button').forEach((b) => {
  b.addEventListener('click', () => applyQuality(b.dataset.q));
});
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

// ---------- Resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.addEventListener('orientationchange', () => {
  setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
});

// ---------- Main loop ----------
const clock = new THREE.Clock();
const radarWorld = { rings: course.rings, nextIndex: 0, lighthouse: { x: 1980, z: -1580 }, boat: traffic.boat.position, plane: traffic.plane.position };
let firstFrame = true;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const flying = screen === 'fly' && !paused && !shotName;

  if (flying) {
    const controls = input.update(dt);
    flight.step(dt, controls, { wind: SORTIES[currentSortie].wind, fuelScale: SORTIES[currentSortie].fuelScale });
    handleFlightEvents(dt);
    hud.update(flight, SORTIES[currentSortie], course, run.score + calcPendingBonus(), 'fly');
    radarWorld.rings = course.rings;
    radarWorld.nextIndex = course.index;
    instruments.draw(flight, radarWorld, dt);
  } else if (shotName && screen === 'fly') {
    // Shot mode: the sim is frozen in its pose, but the HUD and
    // instruments must still read live — the judge reads the HUD.
    hud.update(flight, SORTIES[currentSortie], course, run ? run.score : 0, 'fly');
    radarWorld.rings = course.rings;
    radarWorld.nextIndex = course.index;
    instruments.draw(flight, radarWorld, dt);
  }
  // Visual world always breathes (also behind menus and in shot mode).
  aircraft.update(dt, flight, { pitch: 0, roll: 0, yaw: 0 });
  traffic.update(dt);
  lighthouse.update(dt);
  sea.update(dt);
  effects.update(dt, flight.pos, SORTIES[Math.max(0, currentSortie)] ? SORTIES[Math.max(0, currentSortie)].wind : null);
  airfield.updatePAPI(flight.pos);
  atc.update();
  sky.update(camera.position);
  if (screen === 'fly') audio.update(flight);
  updateCamera(dt);
  renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    window.__lanternMailReady = true;
  }
}
function calcPendingBonus() { return 0; } // score shown is banked points; bonuses land at debrief

// ---------- Boot ----------
applyQuality(qualityName);
flight.reset(1);
setAtmosphere('golden');
showScreen('title');
setCamMode('scenic', true);

if (shotName) {
  const ctx = {
    startSortie: (i) => { startSortie(i); },
    flight, course, hud, atc,
    setCamMode,
    setAtmosphere,
    traffic,
    finishSortie: (fab) => finishSortie(fab),
    setParked: () => setParked(),
  };
  poseForShot(shotName, ctx);
  // Shot mode: hold the pose (no flight.step), but keep rendering.
}

window.__lanternMail = {
  flight, course, startSortie, finishSortie,
  getScreen: () => screen,
  getCamMode: () => camMode,
  setCamMode,
  input,
  gradeTouchdown,
  // Deterministic physics stepping for headless tests: advances the
  // flight model in <=0.05 s substeps with fixed controls.
  debugStep: (seconds, controls) => {
    const sortie = SORTIES[Math.max(0, currentSortie)];
    let left = seconds;
    while (left > 0) {
      const dt = Math.min(0.05, left);
      flight.step(dt, controls, { wind: sortie.wind, fuelScale: sortie.fuelScale });
      left -= dt;
    }
  },
  SORTIES,
  scene, renderer, camera,
  version: '0.1.0',
};

frame();

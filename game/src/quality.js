// Graphics presets (Rama's Universal Craft Rule): Low / Medium / High,
// switchable in the lobby settings only — never mid-flight. Auto-default
// is Medium on mobile / small viewports, High on desktop. Hitboxes and
// gameplay are identical across presets; only pixels change.
export const QUALITY_PRESETS = {
  low: { label: 'LOW', pr: 1, shadows: false, glow: false, particles: 0.3, veg: 0.45, spot: false },
  med: { label: 'MEDIUM', pr: 1.5, shadows: false, glow: true, particles: 0.6, veg: 0.75, spot: true },
  high: { label: 'HIGH', pr: 2, shadows: true, glow: true, particles: 1, veg: 1, spot: true },
};

export function autoQuality() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 620;
  return coarse || small ? 'med' : 'high';
}

export function loadQuality() {
  const saved = localStorage.getItem('lanternMailQuality');
  return QUALITY_PRESETS[saved] ? saved : autoQuality();
}

export function saveQuality(name) {
  localStorage.setItem('lanternMailQuality', name);
}

// The ATC radio strip: one contextual line under the screen, spoken
// by "Lantern Tower". Lines are queued with a minimum dwell so a burst
// of events (ring + drop + clearance) reads as a calm radio exchange,
// never a flicker. Every call also clicks the radio and is mirrored to
// the HUD message line by main when it matters.
export class Atc {
  constructor(el, audio) {
    this.el = el;
    this.audio = audio;
    this.queue = [];
    this.current = '';
    this.until = 0;
    this.set('Lantern Tower is listening on 118.7', 4);
  }

  set(text, dwell = 3.4) {
    this.current = text;
    this.el.textContent = text;
    this.until = performance.now() / 1000 + dwell;
    if (this.audio) this.audio.radioClick();
  }

  say(text, dwell = 3.4) {
    if (performance.now() / 1000 < this.until && this.queue.length > 2) this.queue.shift();
    this.queue.push({ text, dwell });
  }

  update() {
    const now = performance.now() / 1000;
    if (now >= this.until && this.queue.length) {
      const next = this.queue.shift();
      this.set(next.text, next.dwell);
    }
  }

  // --- Contextual line banks ---
  takeoffClearance(sortie) {
    this.set(`Lantern Tower — Mail One, wind calm, cleared for takeoff. ${sortie.name} run is yours.`, 4.2);
  }
  airborne(sortie) {
    this.say(sortie.atmo === 'night'
      ? 'Tower — Mail One, follow the lanterns. Lantern Rock is lit and turning.'
      : 'Tower — Mail One, good climb. The lanterns will guide you home.', 3.6);
  }
  ring(n, total) {
    this.say(`Tower — lantern ${n} of ${total}. Steady as she goes.`, 2.4);
  }
  drop(label, rescue) {
    this.set(rescue
      ? 'Tower — supplies away! The crew on Flare Rock is waving. Bring her home, Mail One.'
      : `Tower — ${label} away, clean drop. The village sends its thanks.`, 4);
  }
  courseComplete() {
    this.say('Tower — course complete. Lantern strip is lit, cleared to land.', 3.8);
  }
  finalApproach() {
    this.say('Tower — Mail One, you are on final. Mind the sink rate, the grade is watching.', 3.6);
  }
  gradeCallout(grade, surface) {
    const where = surface === 'water' ? 'on the water' : surface === 'runway' ? 'on the strip' : 'off-field';
    this.set(`Tower — touchdown ${where}, grade ${grade}. ${grade === 'S' ? 'Silk, Mail One. Silk.' : grade === 'A' ? 'Tidy work.' : grade === 'B' ? 'Firm — check the floats.' : 'The tower winced, but you are down.'}`, 4.4);
  }
  engineOut() {
    this.set('Tower — Mail One, we hear the engine cough. Glide her home, the water is kind tonight.', 4.4);
  }
  crash() {
    this.set('Tower — Mail One! …The boat is on its way. The lanterns stay lit for you.', 5);
  }
}

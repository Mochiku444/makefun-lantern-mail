// Deterministic screenshot poses (?shot=<name>&seed=1). Each pose
// starts the right sortie, sets course progress so the HUD agrees with
// the moment, teleports the plane into a composed scene and lets main
// freeze the simulation — the frame captured is a live render of the
// exact game, composed like the top-band entries compose theirs:
// cover = chase view, aircraft large, target at the nose, one named
// landmark in frame; the fourth shot is a SYSTEM shot (the debrief).
export function poseForShot(name, ctx) {
  const { startSortie, flight, course, setCamMode, setAtmosphere, traffic, finishSortie, setParked, hud, atc } = ctx;
  // The sortie brief flash is for players, not for the dossier: the
  // objective panel already carries the story in a shot.
  const clearFlash = () => { if (hud) { hud.message.textContent = ''; hud.msgUntil = 0; hud.message.style.opacity = '0'; } };

  const setFlight = (pos, heading, pitch, roll, speed, throttle, vs) => {
    flight.pos.x = pos[0]; flight.pos.y = pos[1]; flight.pos.z = pos[2];
    flight.heading = heading;
    flight.pitch = pitch;
    flight.roll = roll;
    flight.speed = speed;
    flight.throttle = throttle;
    flight.verticalSpeed = vs != null ? vs : Math.sin(pitch) * speed;
    flight.onGround = speed === 0;
    flight.fuel = 0.82;
  };

  switch (name) {
    case 'cover': {
      // Golden climb-out on the Night Mail course, lined up on the
      // Lantern Rock lantern: ring dead ahead of the nose, the great
      // lighthouse turning beyond it, sea and islands below.
      startSortie(2);
      setAtmosphere('golden');
      course.index = 3;
      course.rings.forEach((r, i) => { r.passed = i < 3; });
      course.refreshMaterials();
      setFlight([1490, 116, -1085], 0.83, 0.05, 0.14, 34, 0.92);
      traffic.poseForShot();
      setCamMode('chase', true);
      clearFlash();
      if (atc) atc.set('Lantern Tower — Mail One, the Rock is lit and turning. Lantern four dead ahead.', 60);
      break;
    }
    case 'cockpit-night': {
      // From the pilot's seat on a night final: gauges glowing, PAPI
      // and the lit strip running out ahead past the nose.
      startSortie(2);
      course.index = course.rings.length;
      course.rings.forEach((r) => { r.passed = true; });
      course.refreshMaterials();
      setFlight([7, 42, 980], 0, -0.035, 0.01, 25, 0.34, -1.7);
      setCamMode('cockpit', true);
      clearFlash();
      if (atc) atc.set('Lantern Tower — Mail One, cleared to land. The PAPI is yours — mind the sink rate.', 60);
      break;
    }
    case 'storm': {
      // Inside the squall: rain streaking, grey murk, the next amber
      // lantern dead ahead and the sea heaving below.
      startSortie(4);
      course.index = 1;
      course.rings.forEach((r, i) => { r.passed = i < 1; });
      course.refreshMaterials();
      setFlight([655, 68, -985], 0.87, 0.02, 0.22, 36, 0.95);
      traffic.poseForShot();
      setCamMode('chase', true);
      clearFlash();
      if (atc) atc.set('Lantern Tower — Mail One, squall on the nose. Drop at Gull Rock when the lantern finds you.', 60);
      break;
    }
    case 'debrief': {
      // The game's own debrief after a dusk run: parked on the strip,
      // parcel delivered, and the Touchdown grade row front and centre.
      startSortie(1);
      setParked();
      finishSortie({
        ringsHit: 5, dropsDone: 1, timeSec: 164,
        touchdown: { sink: 0.9, centreline: 2.1, surface: 'runway' },
      });
      break;
    }
    default: {
      startSortie(0);
      setCamMode('chase', true);
    }
  }
}

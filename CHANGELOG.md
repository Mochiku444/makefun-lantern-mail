# Changelog — Lantern Mail

All notable changes to this project are recorded here, newest first.
While building, entries live under **Unreleased**; they get a date when shipped.

## Unreleased

### 2026-11-28 — Final version
- Storm and debrief screenshots re-shot on the final airframe (forward
  parasol wing) so the whole dossier matches the shipped geometry.
- GitHub Pages verified live: https://mochiku444.github.io/lantern-mail/
  serves the game (index + module scripts, HTTP 200).
- Final verification state: headless playtest 21/21 assertions, 0 page
  errors; layouts checked at 360×800, 1920×1080 and 800×300.

### 2026-11-28 — Project start
- Project scaffolded from scratch: modular `src/` (single-job file names),
  vendored Three.js r160 for fully offline play, importmap entry.
- World: procedural volcanic archipelago — home island with a lit runway,
  caldera island, scattered islets, and Lantern Rock, a lighthouse headland
  with a rotating beam. Sea, sky dome with golden/dusk/night/storm
  atmospheres, instanced vegetation, airfield with PAPI + edge lights.
- Aircraft: original procedural seaplane ("LM-1 Lantern") with floats,
  spinning prop, navigation lights, and a modelled cockpit panel whose
  canvas-drawn gauges glow at night.
- Flight model: arcade physics with throttle-tied fuel burn, stall sink,
  water + runway touchdowns, and S/A/B/C touchdown grading (sink rate +
  runway centreline offset) recorded in live play and shown on the debrief.
- Campaign: 6 data-driven sorties (golden → dusk → night → caldera night →
  storm squall → flare rescue finale) with ordered rings, parcel drops,
  a rescue supply drop, AI traffic (a boat and a circuit plane).
- HUD: speed/altitude tapes, compass strip, round radar, objective panel,
  THR/FUEL/HULL bars, contextual ATC radio strip.
- Audio: fully procedural Web Audio — dual-layer engine crossfaded by
  speed, wind, chimes, directional panning, mute toggle.
- Craft rules: Low/Medium/High graphics presets in the lobby settings only,
  dt clamped at 0.05 s, pooled particles, 100dvh + safe-area layout,
  keyboard/mouse + touch controls.
- Deterministic `?shot=` poses (cover, cockpit-night, storm, debrief) for
  the maker's screenshots.

### 2026-11-28 — Screenshot QA loop (mock-judge fixes)
- Fixed a mirror-yaw bug: the aircraft (and traffic plane/boat) pointed
  mirror-east of their velocity — the cover shot showed the plane flying
  sideways. Orientation now goes through `yawForDir()` in `util.js`.
- Shot mode now updates the HUD and instruments every frame, so the
  dossier frames carry live tapes, compass, radar, bars and the correct
  objective text instead of empty defaults.
- Cockpit rebuilt for the night-final shot: fuselage split into nose
  deck / open tub / rear deck so the panel is no longer bisected;
  panel and eye point re-measured; parasol wing moved forward so it
  bands the frame top instead of ceiling it; final brought closer.
- Stars, rain and spray use a soft round sprite texture (bare points
  rendered as square confetti).
- Each shot pose sets a matching ATC line; the centre brief flash is
  suppressed in shots. Compass labels fixed (03/06/12, not 1.5/7.5).
- Layout passes at 360×800 portrait, 1920×1080 and 800×300 short
  landscape: touch controls reflowed (portrait throttle column moved
  left of the radar; short-landscape cluster moved to the corners) so
  no HUD element is covered or clipped.
- Headless playtest: full UI flow, deterministic physics (takeoff,
  climb, banked turn, fuel burn), runway touchdown graded A, course
  event through the real loop, debrief — 0 page errors.

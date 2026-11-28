[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Mochiku444/makefun-lantern-mail/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Mochiku444/makefun-lantern-mail/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Entered in the make.fun bounty **Make the best flight game**: https://make.fun/bounty/best-flight-game-20261126-0057

# LANTERN MAIL

**Night mail over a volcanic archipelago.** You fly the LM-1 "Lantern", a
twin-float seaplane, on a six-sortie mail campaign that sinks from golden
hour into full night: thread the glowing lanterns, drop parcels on low
passes, thread a rain squall, and finish with a flare-lit rescue. Every
landing is graded — sink rate and centreline decide whether the tower
calls it silk or winces.

**Play it:** open `index.html` (or the GitHub Pages build) — no build
step, no network needed. Three.js r160 is vendored in `vendor/`.

## The game

- **Six data-driven sorties** — First Lantern (golden) → Dusk Post →
  Night Mail → Caldera Run → Squall Line (storm, crosswind) → Flare
  Rescue (night finale). Missions are rows in `src/missions.js`:
  atmosphere, wind, fuel and a ring course per sortie.
- **Touchdown grading S/A/B/C** — recorded at the touchdown instant in
  live play (sink rate + runway centreline offset, or sink alone on
  water), called out by ATC on the radio strip and printed on the
  debrief next to your score.
- **A night-first world** — Lantern Rock lighthouse with a rotating
  beam, a lit runway with working PAPI lights, runway-edge and village
  lamps that come up as darkness falls, a moon, stars, and a cockpit
  whose gauges glow. No other entry in our research ran a pure night
  theme; this game is built around it.
- **Systems that make decisions** — fuel burns with throttle (a heavy
  hand shortens the sortie), hull damage on hard arrivals, stall sink,
  water landings with spray, AI traffic (a mail boat and a circuit
  plane) sharing the sky and sea.
- **Presentation** — speed/altitude *tapes*, compass strip, round
  radar, objective panel, THR/FUEL/HULL bars, and a contextual ATC
  radio line under the screen (takeoff clearance, drop confirmations,
  landing clearance, grade callouts).

## Controls

| Input | Action |
|---|---|
| W / S or ↑ / ↓ | Pitch |
| A / D or ← / → | Bank |
| Q / E | Rudder (ground steering) |
| Shift / Ctrl | Throttle up / down |
| Space | Brake |
| C | Camera (chase / cockpit) |
| P or Esc | Pause |
| M | Mute |
| Touch | Left stick to fly, right slider for throttle, BRAKE / CAM / pause buttons |

Graphics presets (LOW / MEDIUM / HIGH) live in the hangar settings on
the sortie board — never mid-flight. They change pixels only, never
gameplay: pixel-ratio caps 1 / 1.5 / 2, shadows and lamp glow on the
higher tiers, particle and vegetation density scaled.

## Structure

```
index.html          screens: title, sortie board, HUD, pause, debrief
style.css           100dvh + safe-area layout, touch UI, short-landscape mode
src/
  main.js           glue: screens, sortie lifecycle, scoring, cameras
  missions.js       the campaign as data + the ring/drop course
  flight.js         flight model + touchdown grading
  aircraft.js       the LM-1 seaplane + live cockpit gauges
  terrain.js        analytic archipelago heightfield (one source of truth)
  sea.js  sky.js    animated sea; atmospheres golden/dusk/night/storm
  lighthouse.js     Lantern Rock and its rotating beam
  airfield.js       runway, PAPI, hangar, tower, village, dock
  vegetation.js     instanced palms and pines
  traffic.js        mail boat + circuit plane
  effects.js        pooled rain, spray, flare, parcel drops
  hud.js            objective panel, bars, messages, next-lantern arrow
  hud-instruments.js  canvas tapes, compass strip, radar
  atc.js            the Lantern Tower radio strip
  audio.js          procedural Web Audio (engine layers, wind, chimes)
  input.js          keyboard + mouse-drag + touch
  quality.js        Low/Medium/High presets
  shots.js          deterministic ?shot= poses for the screenshots
  util.js           seeded RNG, yaw maths, sprite textures
vendor/three.module.min.js   Three.js r160 (MIT), vendored for offline play
screenshots/        the four dossier shots (cover, cockpit-night, storm, debrief)
```

## Build log

1. **Research first.** Studied the top band of a flight-game competition
   (see `MOCK_JUDGE.md` for how their criteria shaped this game): tape
   HUDs, ATC lines, named landmarks, data-driven content, mock-judged
   screenshots — and the gaps nobody worked: a pure night theme,
   precision landing as the headline, peaceful traffic.
2. **World & aircraft.** Analytic heightfield archipelago (home island,
   Kala Caldera, Lantern Rock), procedural seaplane with an open cockpit
   tub and canvas gauges.
3. **Systems.** Flight model with throttle-tied fuel burn and touchdown
   grading; six sorties as data; ATC radio; procedural audio; traffic.
4. **Screenshot QA loop.** Deterministic `?shot=` poses; the first pass
   caught a mirror-yaw bug (the plane flew sideways in the cover), an
   unlit HUD in shot mode, square rain, and a cockpit panel bisected by
   the fuselage. All fixed and re-shot — details in `MOCK_JUDGE.md`.
5. **Verification.** Headless Puppeteer playtest (UI flow, physics,
   grading, course events, debrief): 0 page errors. Layout checked at
   360×800 portrait, 1920×1080 desktop and 800×300 short landscape.

## Notes

- Everything is procedural and original — models, textures, audio and
  names. See `SOURCES.md`.
- Progress (best score per sortie), graphics preset and mute persist in
  `localStorage`.
- Changes are recorded in `CHANGELOG.md`.

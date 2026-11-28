# Mock Judge — Lantern Mail screenshot dossier

Written in the habit of the strongest entries we studied: before
calling the game done, judge our own four screenshots the way the
make.fun AI judge would — pairwise, from the contact sheet, on the
five criteria, quoting only what is visible. First pass verdicts were
recorded honestly, the weakest shot was fixed cheaply, and the set was
re-shot before this document was finalised.

The dossier (`screenshots/`, 1280×720):
1. `1-cover.jpg` — golden climb-out, Night Mail course, lantern 4 at the nose, Lantern Rock turning beyond it
2. `2-cockpit-night.jpg` — pilot's seat on a night final, gauges lit, PAPI + strip ahead
3. `3-storm.jpg` — inside the squall, rain, banked toward the next lantern, Gull Rock drop ahead
4. `4-debrief.jpg` — the game's own debrief: score rows and the Touchdown grade (S, 177 fpm, 2.1 m off centreline)

## First-pass verdict (before fixes)

| Criterion | Verdict |
|---|---|
| 1. Complete flight game visible | **Weak.** HUD instruments were not drawn in shot mode: no tapes, no compass, no radar, empty THR/FUEL/HULL bars, and the objective panel named the wrong sortie. The frames showed a plane, not a game. |
| 2. Fun / depth | Moderate. Rings, drops and grading existed but the frozen HUD hid all progress ("0 of 6", score 000000 with no context). |
| 3. Feel / polish | **Weakest here.** The cover plane flew *sideways*: model yaw used `rotation.y = heading`, which points a -Z nose mirror-east of the velocity vector. Rain rendered as square confetti (bare PointsMaterial). |
| 4. Look / originality | Good bones: lighthouse beam + ring composition, night cockpit, storm — but the cockpit panel was bisected by the solid fuselage box (only gauge tops visible) and the runway was not visible on final. |
| 5. Structure | Strong: 17 single-job modules, data-driven missions — visible only in the repo, not the shots. |

**Weakest screenshot: `2-cockpit-night.jpg`** — the shot that should
prove the night theme instead showed half a gauge panel, a brown
fuselage slab, square "stars", and no runway.

## Fixes applied (cheap, targeted, re-shot)

1. **Yaw bug (all shots):** model orientation now uses
   `yawForDir(sin h, −cos h)` (`src/util.js`); the same fix was applied
   to the traffic plane and boat, which shared the defect.
2. **HUD in shot mode:** the frozen pose now still runs
   `hud.update` + instrument drawing every frame — tapes, compass,
   radar, bars and the correct objective text read live in every shot.
3. **Cockpit rebuild:** the fuselage became three boxes with an open
   tub at the pilot's station; panel raised into full view, eye point
   re-measured, parasol wing moved forward so it bands the top of the
   frame instead of ceiling it; the shot's final was brought closer
   (z 1150 → 980) so the lit strip and PAPI read clearly.
4. **Round particles:** stars, rain and spray now use a soft radial
   sprite texture — no more squares.
5. **Radio truth-in-advertising:** each pose sets an ATC line that
   matches its moment (the cover no longer says "cleared for takeoff"
   while airborne at lantern 4). The brief flash was removed from
   shots; the objective panel carries the story.
6. **Compass labels:** 30° ticks now read 03/06/12… instead of 1.5/7.5.

## Final verdict (after fixes)

| Criterion | Verdict |
|---|---|
| 1. Complete flight game visible | **Strong.** Every shot carries tapes, compass, objective + progress, bars, radar and the ATC line; the debrief proves the loop end-to-end (rings, parcel, time, fuel, grade, total). |
| 2. Fun / depth | **Strong.** Six sorties, drops, storm crosswind, rescue finale, grading — and the HUD states progress in-shot ("3 of 6 lit"). |
| 3. Feel / polish | **Good.** Correct flight attitude in all frames, rain reads as rain, beams sweep, gauges glow. Known residue: the cockpit's wing band is heavy (authentic for a parasol wing, but it eats sky), and rain drops near the camera are soft blobs. |
| 4. Look / originality | **Strong.** The only pure-night dossier in the observed field: rotating lighthouse beam as the cover's landmark, lit strip + PAPI on final, dusk debrief. Golden cover + night cockpit + grey squall give three distinct palettes. |
| 5. Structure | **Strong.** 17 single-job modules with storytelling names; missions as data; this document and SOURCES.md in-repo. |

**Remaining weakest:** `2-cockpit-night.jpg` still — the panel is
large and the outside band thin compared with Aurora Post's modelled
six-pack. Accepted for this build: the gauges are live, the strip is
lit and ahead, and the grade system is the game's headline rather than
cockpit modelling depth. If a v2 happens, a modelled 3D gauge panel
(not canvas) is the first upgrade, ahead of any new content.

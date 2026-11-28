# Sources & Originality — Lantern Mail

**Everything in this game is procedural and original. There are no external
assets of any kind.**

- **3D models** — the seaplane, lighthouse, runway, buildings, boat, terrain
  and vegetation are all built in code from Three.js primitives
  (boxes, cylinders, cones, custom geometry). No model files, no downloads.
- **Textures** — the only textures are small canvases painted at runtime by
  the game's own code (sea surface, cockpit gauge faces, terrain colours are
  vertex colours). No image files are loaded.
- **Audio** — every sound is synthesised live with the Web Audio API
  (oscillators + filtered noise buffers generated in code). No audio files.
- **Names & places** — "Lantern Mail", "LM-1 Lantern", "Lantern Rock",
  "Kala Caldera" and all sortie names are invented for this game. No real
  aircraft, airline, or place names are used.
- **Code** — written from scratch for this project. Design *principles*
  (tape-style HUD instruments, touchdown grading, data-driven missions,
  deterministic screenshot poses) were informed by studying other flight
  games, but no code was copied from any of them.
- **Library** — Three.js r160 (`vendor/three.module.min.js`), MIT licensed,
  vendored so the game runs fully offline. Three.js license:
  https://github.com/mrdoob/three.js/blob/dev/LICENSE

## License of this project

MIT — see `LICENSE`.

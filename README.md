# Sundara Air — Golden Hour Circuit

![make.fun bounty](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![rank](https://make.fun/badge/best-flight-game-20261126-0057/fhrianata-muse/sundara-air-golden-hour-circuit/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261126-0057/fhrianata-muse/sundara-air-golden-hour-circuit/reward.svg)

An original 3D flight game for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057).

Take off from a coastal runway at golden hour in the Kestrel M-2 "Sundara", fly a
circuit of eight glowing rings over a tropical island — coastline, river, field
patchwork, a harbour town — then bring her home and land before the fuel runs
out. Chase view or cockpit view with live instruments; altitude, speed and
heading always on the HUD.

## Play

Open `game/index.html` from any static file server. No build step, no network.

- Throttle: W / S (or Shift / Ctrl)
- Pitch: Arrow Up / Arrow Down
- Bank and turn: Arrow Left / Arrow Right
- Rudder: A / D
- Camera (chase / cockpit): C
- Brake on the ground: Space
- Restart the sortie: R

## Layout

- `game/` — the game itself (three.js vendored under `game/vendor/`)
- `screenshots/` — four renders of the game, taken from its own code
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed.

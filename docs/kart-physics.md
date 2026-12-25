# Super Circuit import

The two racing desks use the same simulation, renderer and RPG save.
The earlier standalone cartridge save is left untouched in browser storage.
Times from that save do not enter the RPG leaderboards.

## Rebuild and check

Run these commands at the project root with the supplied US ZIP (AMKE,
CRC32 ed316e37). The texture importer requires Pillow and NumPy. The
handling importer only needs Python's standard library.

```sh
python tools/import-super-circuit.py
python tools/import-kart-physics.py
node tests/kart-test.js --gp
node tests/browser/kart.js
```

The browser test needs Playwright and Chromium. The two generated JS
files contain numeric tables, coordinates and run-length encoded tile
attributes. Only the texture importer writes PNGs.

## US file offsets

| Source | Use |
| --- | --- |
| 0xe7464 and 0x331844 | Grand Prix map order, checked against both copies |
| 0x258000 | Map directory with relative offsets to each course |
| Map +64 and +136 | Tile map and tile attributes, one surface per 8×8 pixels |
| Map +140 through +152 | Object, coin, item box and starting grid lists |
| Map +204 | Gates and CPU lines. The first line stays on one branch through forks |
| 0xebf58, 0xebf78, 0xec078, 0xec0d8, 0xec7c0 | Driver speed, throttle bands, surface limits, steering and class adjustments |
| 0xebea8 through 0xebf48 | Brake, combined input, coasting and excess speed deceleration |
| 0xebe28, 0xec1d8, 0xec71c, 0xe645c | Skid response, steering drag, low-speed yaw and signed sine table |
| 0x43c7c and 0xece1c through 0xed058 | Leader gap dispatch and weighted item lists |

## Port coverage

`game/kart-motion.js` translates the ordinary driving branches into
JavaScript, with routine offsets beside the calculations. Each step uses
280896 GBA cycles at 16777216 Hz. Speed is 16.16 fixed point. Steering
accumulates in 16-bit turns. Releasing the throttle, braking and changing
direction use separate table entries. The player's x/y position comes
from velocity and heading. The guide measures progress and steers the CPU
drivers.

`game/kart.js` connects these routines to RPG inputs and collision events.
Jump duration, skid transitions, boost activation, contact response,
recovery, opponent tactics, item targeting and hazard behavior are RPG
adaptations. The roulette uses estimated gate differences and the RPG's
random source. Object coordinates come from the course lists. The renderer
groups object types by course theme and draws simplified sprites. Some
original course events and individual object behaviors are missing. No
frame-by-frame equivalence to cartridge gameplay has been established.

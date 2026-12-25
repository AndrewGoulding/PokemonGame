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
for driver in 0 1 2 3 4 5 6 7 8; do
  node tests/kart-test.js --gp --driver=$driver || exit 1
done
node tests/browser/kart.js
node tests/browser/kart-drivers.js
node tests/browser/kart-riders.js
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
| Map +204 | Gates and three CPU lines per course |
| 0x32ad0, 0x32c44, 0x3dca4, 0xe7fec | Course, rank and lap route plans |
| 0x3c0e8 | Starting coins by grid position |
| 0x39904, 0x39aa4, 0x3a1f2, 0x3a27e, 0x3a58c | Hop, ramp launch and gravity |
| 0x3a2cc, 0x3886e, 0xec38f | Boost pads and Lightning speed limits |
| 0x43de8, 0x44248, 0x43e48, 0x43ec0, 0x43f58, 0xed0a8 | CPU item selection and nine item tables |
| 0x44384, 0x440c4, 0xeda04, 0xecdf0 | Item roulette timing |
| 0x59938–0x59dea | Lakeside Park boulder drops and rebounds |
| 0xebf58, 0xebf78, 0xec078, 0xec0d8, 0xec7c0 | Driver speed, throttle bands, surface limits, steering and class adjustments |
| 0xebea8 through 0xebf48 | Brake, combined input, coasting and excess speed deceleration |
| 0xebe28, 0xec1d8, 0xec71c, 0xe645c | Skid response, steering drag, low-speed yaw and signed sine table |
| 0x43c7c and 0xece1c through 0xed058 | Leader gap dispatch and weighted item lists |
| 0x43840, 0x44028, 0x44194, 0x3d6ac | Item random number generator, weighted draw, course capacity and slot costs |
| 0x4860c, 0x486b8, 0x3aabe, 0x397ca | Star, Boo, mushroom and skid boost timers |
| 0x53dc4, 0x53de8, 0xf1054–0xf128b | Per-course object dispatch, actor families and variants |
| 0x540a0, 0x55e5c, 0x5619c, 0x57be0, 0x58530 | Thwomp, lava, crab, Rainbow Road and mouse movement |

## Port coverage

`game/kart-motion.js` translates the ordinary driving branches into
JavaScript, with routine offsets beside the calculations. Each step uses
280896 GBA cycles at 16777216 Hz. Speed is 16.16 fixed point. Steering
accumulates in 16-bit turns. Releasing the throttle, braking and changing
direction use separate table entries. The player's x/y position comes
from velocity and heading. The guide measures progress and steers the CPU
drivers.

`game/kart.js` connects these routines to RPG inputs and collision events.
Each of the eight drivers uses its own handling row. My Racer uses
Mario’s row for every player appearance. It has no separate cartridge
entry. All nine selections share the item and course logic.

The player item draw uses a race-local 32-bit seed, the cartridge multiplier
and increment, and a 15-bit result modulo the total weight. First place
uses an extra draw. Lower positions use the difference in guide gate
indices across laps. The capacity check counts held and deployed shells
and bananas. A fixed seed can be passed as the fifth argument to
`Kart.start` for repeatable tests.

CPU drivers select a racing line at the start and reassess it at lap
boundaries using their position. They use terrain, coins, boosts and
ramps. Their item draws use course, engine class, racing line, driver
and position. The CPU waits 31 frames for an item. The player can stop
the roulette after three icon changes.

The importer resolves each of the 389 placed objects through the US
course dispatch table. Tests check coordinates, gate, packed actor code
and all 40 item budgets directly against the ZIP. The packed IDs are
authoritative. The descriptive names and simplified artwork are
interpretations. The 20 Extra courses have empty placed-object lists
and still use their terrain data.

### Remaining differences

The browser uses its own guide for gate crossings and CPU navigation.
CPU cornering speed, item tactics, skid activation, impact response, recovery, item release,
projectile targeting and the timing of random calls still differ from
the cartridge. Several actors use static contact behavior, including
desert plants. Special Thwomp variants
share the standard vertical cycle. Floating Boos use deterministic
starting phases. Collision height and width are simplified. The test
suite checks selected motion and timer values and complete races. It
does not establish frame-by-frame equivalence.

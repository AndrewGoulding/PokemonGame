# Super Circuit import

The two racing desks use the same simulation, renderer and RPG save.
The earlier standalone cartridge save is left untouched in browser storage.
Times from that save do not enter the RPG leaderboards.

## Choosing a cup

Grand Prix, Time Trial and Records share the cup selector. All five Super
Circuit cups and all five SNES Extra cups are available immediately.
Up and Down cycle through the cups. Left and Right switch series, including
the bonus Crown Cup. A confirms and B backs out. In Time Trial, choose
one of the four courses next. B returns to the same cup.

The importer packs the menu lettering, badges, track names, background
and GBA previews into `assets/kart/cups.png` and its offline wrapper.
SNES tracks use their racing lines for previews. The picker loads no race
textures. The ten cups keep their existing numbered score and win keys,
and Crown still uses the original unnumbered keys.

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
node tests/kart-test.js --cpu
node tests/kart-race-test.js
node tests/kart-items-test.js
node tests/kart-trace-test.js --browser
node tests/kart-surface-test.js --browser
node tests/browser/kart-cups.js
node tests/browser/kart.js
node tests/browser/kart-drivers.js
node tests/browser/kart-riders.js
```

The browser test needs Playwright and Chromium. The two generated JS
files contain numeric tables, coordinates and run-length encoded tile
attributes. Only the texture importer writes PNGs.

The nine driver runs cover 360 Time Trials and 1,080 Grand Prix races.
The separate `--cpu` sweep parks the trainer on the grid and requires all
seven opponents to finish each of the 120 course and class combinations
within 16,000 frames. This catches a stalled opponent even if the player
would normally cross the line first. The automated player brakes earlier
on ice and has a 32,000-frame budget for Snow Land and both Vanilla Lakes.
The player budget on other tracks remains 16,000 frames.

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
| 0x3bb4c, 0x3bd68, 0xec300, 0xec7b0 | CPU turn, throttle, waypoint target speed and excess speed braking |
| 0x41a10–0x41ffe, 0xecca8–0xecce6 | Rank, spacing and catch-up decisions |
| 0x3b5bc, 0xec780, 0xec788 | Axis-dependent wall damping |
| 0x393e0, 0x3896a, 0xec248 | Rebound slip recovery and acceleration by slip angle |
| 0x3c3b0, 0x3e424, 0xec6dc, 0xec8b4 | Driver mass classes and player coin adjustment |
| 0x3f0e8, 0x3f450, 0x3fa30 | Kart separation, height eligibility and solid object rebound |
| 0x53fd8–0x54094, 0x54888–0x55ada | Moving Thwomp start states, routes and timing |
| 0x570b8, 0x57228, 0x5748c | Yoshi Desert plant trigger and Cheep-Cheep Island jump |
| 0x57836, 0x5792c, 0x57994 | Rainbow Road contact window |
| 0x58878, 0x59398, 0x5982c, 0x59ebc | Snow Land, Castle 3 and 4 movement and Broken Pier phases |
| 0x59938–0x59dea | Lakeside Park boulder drops and rebounds |
| 0xebf58, 0xebf78, 0xec078, 0xec0d8, 0xec7c0 | Driver speed, throttle bands, surface limits, steering and class adjustments |
| 0xebea8 through 0xebf48 | Brake, combined input, coasting and excess speed deceleration |
| 0xec1e8, 0xec268 | Ground traction rows and off-road hop speed thresholds |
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
from velocity and heading. Both player and CPU karts measure progress
from their position in the checkpoint map.

`game/kart.js` connects these routines to RPG inputs and collision events.
Each of the eight drivers uses its own handling row. The trainer uses
Mario’s row for every player appearance. It has no separate cartridge
entry. All nine selections share the item and course logic.

The player item draw uses a race-local 32-bit seed, the cartridge multiplier
and increment, and a 15-bit result modulo the total weight. First place
uses an extra draw. Lower positions use the difference in guide gate
indices across laps. The capacity check counts held and deployed shells
and bananas. A fixed seed can be passed as the fifth argument to
`Kart.start` for repeatable tests.

CPU drivers start on line zero and reassess their line at lap
boundaries using their position. They aim at the next waypoint using
tile coordinates and truncate the signed differences before turning.
Each tick commits the incoming velocity vector and turns toward the
previous target. Pace updates are staggered across eight frames.
Each engine class has a 328-byte CPU profile with 16 acceleration bands per driver, five pace rows per driver
and five steering rows. The low two bits of the route waypoint select
a speed within the row. Rank, gaps between karts in gates, rival order
and power-ups affect the pace row. A finished CPU keeps its finish frame
for cup scoring. Item draws use course, engine class, racing line, driver
and position. The CPU waits 31 frames for an item. The player can stop
the roulette after three icon changes.

Contacts are resolved once per pair, including pairs of CPU karts.
The response projects velocities onto a contact normal limited by
the heavier kart's travel direction. It accounts for mass, separation
speed and a per-axis cap. CPU pairs take the contact direction from the
cached pixel coordinates, hold the rebound for eight ticks and brake
according to the remaining angle (0x3be92). Wall rebounds
damp the two axes separately. Solid objects have a minimum outward
speed. Star hits can send several kinds of actors off the track.

The importer resolves each of the 389 placed objects through the US
course dispatch table. Tests check coordinates, gate, packed actor code
and all 40 item budgets directly against the ZIP. The packed IDs are
authoritative. The descriptive names and simplified artwork are
interpretations. The 20 Extra courses have empty placed-object lists
and still use their terrain data.

### Grand Prix recovery and scoring

The eight driver grids come from AMKE 0xedc34 with a stride of 32 bytes.
The trainer uses Mario’s grid. The cup uses the selection sort and
priority bonuses from 0x42de0. The player's point lead over the best
opponent selects the difficulty row, with boundaries at 3 and 9 points.
The lead limit also depends on engine class, lap and checkpoint gap.

At 0x4a774 the game inserts racers into the existing order by signed lap
and checkpoint. The player updates first, followed by opponents from the
rear of the grid. A tie keeps the existing order. The HUD, item logic and
rival pace use this order. Cup scoring uses finish ticks and then the
checkpoint order for unfinished racers. Same-tick finishes keep grid order.

At 0x42ae4 each rival gets a clock slot at a class-dependent interval
of 256, 128 or 64 ticks. Adjacent racers, priority and the first and last
half-lap restrictions affect activation. The shared cooldown skips every
eighth tick. Shells and bananas can trail behind a rival while its next
roulette runs. The held item occupies a projectile slot. The second
inventory slot starts the 48-tick release timer. The comparison covers
the initial decision separately from the later release.

The rival recovery checks cover terrain attributes 20 through 28 in hex.
Rivals descend after a gap, swim across 22 and jump out, get a short
pickup on 24 and 26, and hop on 28. Player pickups use separate timings.
A blocked landing searches for nearby road. Drivers slide along barriers
and get a tow after 60 consecutive blocked frames. Those safeguards are
native choices. Star contact state 10 lasts 71 ticks for the player and
135 for a rival in the stationary grid probes.

Regenerate the reference with
`python3 -B tools/capture-kart-rivals.py /path/to/mgba_libretro.so`.
Run `node tests/kart-race-test.js` to compare all 24 grids, 24 Star hits,
24 item decisions and 442 terrain frames. The probes use a fresh US ZIP,
temporary terrain attributes and controlled RAM states. Terrain rows
check longitudinal position, height and action state on a straight.
The browser route enters through World 1 and returns through the kart node.

### Items, crash animation and corner contacts

Hold Up (or W) to trail a shell or banana as a shield. Release to fire
a shell or drop a banana. Hold Down on release for a backward shell.
Hold C on release to lob a banana. The extra modifier leaves Up available
for item use. A short tap arms and releases on consecutive simulation ticks.

Run the following from the project root to refresh the numeric comparisons.

```sh
python3 -B tools/capture-kart-items.py /path/to/mgba_libretro.so
node tests/kart-items-test.js
```

The capture uses the supplied AMKE cartridge and mGBA 0.10.5. It puts Mario
on Peach Circuit at 50cc, injects one inventory item, then presses and
releases L. The six runs cover green shells in both directions, initial
red acceleration, dropped red and Spiny shells, and the airborne banana.
The returning shell test moves Mario into a live green shell and records
position, display heading, status and coins for 72 frames. Each repeated
contact restores the same incoming shell against the updated kart.
A second hit at seven ticks restarts the spin. Corner runs assign a spare
map tile the wall attribute and vary the two adjacent tiles independently.

The driver atlas uses 25 camera angles per driver from the bank at
0x345800. The final row holds the projectile poses indexed at 0xedab4
and the banana at 0x7ac44. Both PNG and offline wrapper come from
`tools/import-super-circuit.py`.

### Remaining differences

Continuous verification covers the opening of Peach Circuit. Later cup
grids, traffic and tie handling need multi-race recordings. The trainer
has no direct cartridge reference. The corner and item probes cover controlled
approaches. Long-range shell routing, trap target selection, item lifetime,
multi-item defenses, CPU spin duration at different headings, moving
impacts near barriers and off-road recovery still need broader comparisons.
The trainer uses its own 3D model with the same rotation timing. Broken Pier uses
a separate seeded stream for starting phases. Skid activation and the
order of random draws can differ. Race completion tests check that
drivers finish and do not establish frame-by-frame equivalence.

### How to verify and close the remaining gaps

1. **Measure the first frame that differs.** Record the supplied US game
   and the browser with the same course, driver, class, starting state
   and frame-indexed inputs. Extend the Peach Circuit comparisons below
   to more tracks. Add checkpoint, boost and hit
   timers to the recorded fields. Compare
   in the same units and at the same point in the update cycle. Save the
   shortest input sequence that reproduces each mismatch as a regression
   test. Check rendering at 30, 60 and 120 Hz against the same simulation.
2. **Extend handling comparisons.** Cover the Special and Extra cups
   and test coin pickups during surface transitions and charged turns.
3. **Extend checkpoint and rescue captures.** Record Special and Extra
   Cup grids, more shortcut approaches, airborne checkpoint exclusions
   and collisions immediately after rescue. Compare recovery inputs for
   more drivers, engine classes and hazards.
4. **Extend CPU comparisons.** Follow later overtakes and chained
   collisions. Check spin duration, invulnerability, terrain, recovery,
   rival priorities and starting grids with different player drivers.
5. **Replay Grand Prix interactions.** Trace random draws, item capacity,
   roulette timing, targeting, CPU item decisions and hazard phases in
   update order. Include Broken Pier, where phases use a separate seed
   copy. Compare finish frames, standings and the next grid across a cup.

Keep the 40-course completion and CPU sweeps as regression checks. For
each comparison, record the reference input, first differing frame and
remaining differences. Keep the trainer appearance, controls and RPG
rewards separate from physics comparisons.

### Peach Circuit reference tests

Run the included samples with Node alone or add a Chromium replay.

```sh
node tests/kart-trace-test.js
CHROMIUM=/usr/bin/chromium node tests/kart-trace-test.js --browser
```

Both commands require exact agreement with every recorded field and
report the first mismatch. The Node test is also part of `npm test`.
The Chromium replay uses the same game scripts and frame inputs.
The separate `tests/browser/kart.js` test drives the menus and race UI.

To regenerate the original movement, start and drift fixtures, run this from the
repository root with the supplied ZIP and an mGBA 0.10.5 libretro core.
The capture uses the state layout and boot timing of the Debian amd64
0.10.5+dfsg-1 build. Only numeric samples are retained. The browser game
does not require an emulator.

```sh
python3 tools/capture-kart-trace.py /path/to/mgba_libretro.so
```

The UI calls `Kart.countdown` for 180 simulation frames before the first
`Kart.tick`. The race clock, item timers and CPU motion wait for that tick.
From rest, holding A for the last 15–30 grid frames gives 24 frames of
dash acceleration. Holding for 47 or more overheats the engine. Lifting
off reduces revs, including during recovery. The recovery rate depends on
engine class.

`tests/fixtures/kart-starts.json` covers Mario at Peach Circuit in Time
Trial and all three GP classes. Each sequence records signed frame counts
before and after GO. Positive means hold A and negative means release it.
The grid is padded with idle frames at the beginning. Tests compare final
grid revs, every change in acceleration from frame zero and final velocity.
The GP rocket comparison ends after 23 frames because realm opponents can
make contact on frame 24. Trial recordings cover the full boost and exit.

Each of seven Mario Time Trials begins at rest after the starting signal
and lasts 120 frames. The tests compare position, velocity, acceleration,
steering, heading, slip, height and vertical speed. Position and height
use 16.16 texture pixels. Velocity and acceleration use the kart's 16.16
units. Vertical speed uses 1/256 pixel per frame. One revolution is 65,536
heading units. The realm's hop button corresponds to R on the cartridge.

| Run | Input after the initial acceleration | What the recording checks |
| --- | --- | --- |
| Straight | Hold gas throughout | Forward movement begins on frame 3 |
| Brake | Coast on frame 61, brake on 76, coast on 106 | Delayed acceleration and deceleration |
| Turn | Steer right on frames 61–90 | Heading changes on 62 and natural slip begins on 77 |
| Left | Steer left on frames 86–105 | Opposite steering, slip and release |
| Hop | Tap hop on frame 61 | Vertical speed starts on 62, landing on 79 |
| Drift | Hold hop and right on frames 61–90 | Steering while airborne, slide buildup and release |
| Wall | Steer right on frames 41–85 | Wall contact on 118 and the first two rebound frames |

Time Trials use the midpoint of grid markers 137 and 138. On Peach Circuit
this is (888, 612) in texture pixels. The 150cc table reproduces Mario's
initial acceleration of 6. The simulation consumes the previous velocity
vector before integrating acceleration. Heading follows the previous
steering input, and the travel vector also carries forward slip. Ordinary
turns can break traction without the player pressing hop.

### Drift and mini-turbo recordings

`tests/fixtures/kart-drifts.json` adds 13 Mario runs on Peach Circuit.
The GP runs wait 165 frames after GO to let opponents clear the grid,
then reverse steering twice in each engine class. Time Trials cover
hopping from rest, low-speed entry, steering after releasing hop,
an under-speed drift, charge timing, straightening and boost interruption.
Each frame includes the nine movement fields above plus the turn counter
(+0x9c), charge flag (+0xb4 bit 6) and remaining mini-turbo timer (+0xcc
in mode 12). Offsets are relative to the player kart.

- The counter advances while holding hop and steering in either direction.
  Two updates per grounded frame and one during the hop explain why the
  counter differs from elapsed frames. See AMKE 0x39bb6 and 0x38462.
- The recorded rocket-start turn reaches 120 counts after 69 frames of
  steering. Releasing one frame earlier misses the boost. Speed must
  reach the kart limit minus 128, including when the skid ends.
- Centering the steering unwinds slip. Holding hop on pavement reduces
  slip by 480 units per frame, releasing it by 96. When less than one
  step remains, the charged kart can boost on the ground (0x396fa–0x397ce).
- In `fullTurbo`, the meter turns gold on frame 95. The boost begins on
  frame 113 and normal throttle resumes on frame 161. The 48-frame timer
  decrements immediately. Acceleration retains its fractional part and
  gains an integer component of 3 (0x385d8–0x38626).

### CPU motion and contact

Rebuild the Peach Circuit reference with mGBA 0.10.5 and the supplied ZIP.

```sh
python3 -B tools/capture-kart-cpu.py /path/to/mgba_libretro.so
python3 -B tools/capture-kart-pickups.py /path/to/mgba_libretro.so
node tests/kart-trace-test.js --browser
```

Mario waits on the grid for 361 frames in each engine class. The test
compares all seven opponents by driver, x/y position, travel angle and
speed on all 361 ticks at 50cc, 100cc and 150cc. Before the checkpoint
ordering change, the first mismatches were ticks 100, 241 and 105. The earlier 40-frame
velocity check remains.

The pickup capture records starting rival priorities in all three classes.
It also probes 26 positions and heights on Peach Circuit at 50cc.
Coins occupy one 8-pixel tile, excluding its right and bottom edges,
and can be collected up to 4 pixels high. Boxes use a 20-pixel square
centered on the tile origin, including its edges, up to 10 pixels high.
Counting contact as frame 1, the first successful manual stop is frame
22. The player roulette completes automatically on frame 158 and the
CPU roulette on frame 32.

On the same course, a box taken by a CPU is unavailable to the player
49 and 50 frames later and available 51 and 52 frames later. A CPU
crossing a coin leaves it available to the player. After a player pickup,
all seven CPU balances reflect the increase two frames later. The same
coin cannot be collected again after 10, 601 or 720 frames in the probe.
The realm keeps collected coins off the course for the race. Later laps,
item targeting and CPU item use still need separate comparisons.

Across the full recordings, the replay checks 3,274 distinct steering
inputs using the observed position, heading, pace and racing line. It
also restores the incoming states of both karts at each of 15 impacts
and compares their displacement vectors. These isolated checks let
later turns and collisions be tested when the simulated race order
changes. Later traffic beyond the recordings remains unverified.

Separate headless tests exercise ramp launches, boosted and low-speed
rebounds, airborne contact, Star hits and CPU collisions. These checks
complement the short recordings. They do not establish exact behavior
for other tracks, drivers, course objects, the entire rebound or
real-time input delivery.


### Handling on original courses

Run `CHROMIUM=/usr/bin/chromium node tests/kart-trace-test.js --browser`
to replay 58 Mario runs (9,488 frames) in Node and Chromium. Regenerate
with `python3 -B tools/capture-kart-handling.py /path/to/mgba_libretro.so`.
The capture uses the original course layouts and game code.

- 16 Time Trial runs cover the first four cups, including changes of
  surface during a drift. The starting approaches vary to avoid contact.
- 12 runs on Peach Circuit, Mario Circuit, Luigi Circuit and Snow Land
  compare braking, holding both pedals and releasing and reapplying gas
  while countersteering during a hop.
- 30 Peach Circuit GP runs set only the initial coin balance to 0, 4, 5,
  20, 21, 36, 37, 64, 65 or 99 at 50cc, 100cc and 150cc.

Each row records x, y, velocity, acceleration, steering, heading, slip,
height, vertical velocity, drift counter, charge flag, turbo timer and
coins. A separate replay delivers timestamped key changes from the Peach
Circuit hop and brake run at simulated 30, 60 and 120 Hz redraw rates.
It checks every simulation step and does not measure hardware latency.

### Collisions, wall rebounds and hazards

Regenerate the numeric fixture with mGBA 0.10.5 from the project root.

```sh
python3 -B tools/capture-kart-contact.py /path/to/mgba_libretro.so
CHROMIUM=/usr/bin/chromium node tests/kart-trace-test.js --browser
```

The 70 runs compare 3,774 frames in Node and Chromium. Each row contains
the nine movement fields from the Peach Circuit tests and the player's
coin balance. The four stationary crusher traces additionally compare
height and the frames when the kart becomes locked and free again.

| Runs | Scenario | What the replay checks |
| ---: | --- | --- |
| 5 | Mario in Time Trial from the grid | The original 190-frame drift routes on Bowser Castle 1, 2 and 3, Ribbon Road and Yoshi Desert |
| 10 | Bowser Castle 1 wall | Straight and oblique hits, slow and fast approaches, four- and five-pixel height probes, coasting and a mushroom boost |
| 27 | Trees, cactus, desert rock and Ribbon Road block | Contact edges, height, recoil from rest and three moving rock impacts |
| 10 | Stationary crushers | Four drop cycles and six approach speeds against the side of a grounded crusher |
| 9 | Yoshi Desert plants | All seven launch headings and two off-center entries through landing |
| 9 | Peach Circuit 50cc GP | Player response to a nearby rival, coin loss, diagonal contacts and misses just outside the horizontal and vertical limits |

The five grid runs use the original menu and buttons throughout. Hold
gas for 60 frames, then hold gas and drift while steering left for 12,
right for 22, left for 12, right for 23 and neutral for 20. Finish with
41 frames of gas. These runs reproduce the previous wall discrepancies
and the narrow miss at the desert rock. The other runs seed positions
and, where needed, approach velocity or height in emulator memory.
The height probes isolate clearance at a fixed elevation. The cartridge
code and course maps are unchanged.

Wall impact preserves steering while the travel vector reflects and
damps. Slip relative to the kart's nose determines the drag during
recovery. The player can clear obstacles at five pixels of height.
Kart contact checks both axes within five pixels. Solid objects use
their eight-pixel tile bounds. The desert plants pull the player for
34 ticks and launch along the assigned waypoint heading. Stationary
crushers cycle every 240 frames and lock the player for 127 frames
on a direct strike.

The GP probes start with a stationary pair. They check the player only.
Moving pack collisions, other drivers and classes, moving crusher patrols,
item-based attacks and the other hazard families need separate captures.

### Player checkpoints, shortcuts and rescue

The importer expands each course's rectangles and triangles into 16-pixel
checkpoint cells. AMKE 0x328d4 reads these cells. A value of 127 keeps
the last checkpoint. Bit 7 marks the two regions around the finish.
The signed lap counter starts at -1 on the grid. The first forward
crossing starts lap one, reverse crossings subtract one and reaching
three ends the race. The smoothed guide supplies intermediate
distance for rendering and the automated test driver. Distance from the guide no longer
triggers a rescue.

AMKE 0x39828 selects the first racing line's target for the active
checkpoint. The final checkpoint uses the preceding target. The kart
faces the next waypoint for the landing cell using the angle table at
0xde3fc. Gap and water recoveries have separate delays and heights.
Landing costs up to two coins. Timing the throttle during descent can
give a dash or cause a burnout. The realm's manual reset and embedded
wall fallback still use the older safe-position history.

The renderer uses the same simulation ticks during pickup. On the GP
Peach Circuit probes, gap tiles 0x20 and 0x28 hide the kart at tick 17.
Water (0x22) and lava (0x24) show three splash frames, then reveal the
kart at ticks 178 and 65 respectively. Tile 0x26 stays visible. The
carrier's screen height follows the descent. After release the carrier
leaves and the penalty coins rise independently of the driver's controls.
The rescue sheet uses AMKE OBJ tiles 0x140, 0x150, 0x1d0 and 0x1f5
and their related frames. The lava splash uses a warm palette adapted
from the water splash. The taller viewport keeps the existing kart baseline.

Regenerate with `python3 -B tools/capture-kart-progress.py /path/to/mgba_libretro.so`.
Run `CHROMIUM=/usr/bin/chromium node tests/kart-trace-test.js --browser`
to replay the following comparisons.

- Node checks 262,144 cells against mGBA memory on the first 16 courses.
  All 40 courses have a separate forward, reverse and forward tick test.
- Node and Chromium compare 79 isolated finish-line probes using seeded
  positions and displacements, including probes beyond the line edges.
- The 2,741 recorded frames cover a Mario Circuit grass cut, successful
  and missed Boo Lake jumps, the Boo Lake drift above, nine GP rescues
  and six throttle timings after the drift. The cut and jump tests seed
  an approach vector. The drift starts on the actual Time Trial grid.
- The GP cases use one controlled Peach Circuit tile, starting position
  and balance for each run. Five unused tile attributes are assigned in
  memory. The ZIP and the game code remain unchanged. Rescue rows check
  position, heading, height, checkpoint, signed lap, coins and rescue
  status. Restart rows check position, velocity and acceleration.

### Driver and surface comparisons

Run `node tests/kart-surface-test.js --browser` to compare both Node
and Chromium with 62,664 numeric frames from mGBA. The Node replay is
also part of `npm test`. To regenerate the fixtures with the same core
as the other recordings, run the following from the project root.

```sh
for engine in 0 1 2; do
  python3 -B tools/capture-kart-surfaces.py /path/to/mgba_libretro.so "$engine" || exit 1
done
```

The recorder selects each of the eight drivers through the GP menus at
50cc, 100cc and 150cc. It lets the pack leave for 165 frames. To compare
surfaces under identical conditions, it assigns unused Peach Circuit
tile IDs to surface codes in an in-memory copy of the map attributes.
It restores the same snapshot for each run and fills a straight strip
in the emulated course map. The ZIP, game code and handling tables stay
unchanged. Only compressed numeric samples enter the fixtures.

Each driver and class has a 95-frame approach, a turn and countersteer
on all 16 ground codes (0x40 through 0x5e in steps of two), and a drift
with two steering reversals on each. The ROM selects the traction profile
by surface and driver. Peach and Toad use one row lower on nonzero
profiles. A fast hop on one of the six speed-limited surfaces can cost
64 speed units, with a different threshold for each surface.

Single-frame contacts cover codes 0x00, 0x10, 0x12, 0x14, 0x16, 0x18,
0x1c and 0x1e, then return to pavement. These exercise both ramp angles,
a small bump, immediate boost-pad acceleration and speed-dependent
loss of steering. A separate pad-assisted drift checks charge and
release in all 24 driver and class combinations. A 120-frame Mario
150cc recording follows a spin through recovery.

Each JSON value is a base64-encoded zlib stream of little-endian
31-byte records. Each record contains the nine movement fields from
the Time Trial tests followed by the turn counter and charge flag.
The replay reports the first differing driver, class, input sequence,
frame and field. This isolates driving physics. Real course geometry,
walls, falls, race traffic and CPU behavior need separate checks.

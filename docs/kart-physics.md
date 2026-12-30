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
would normally cross the line first.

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
| 0x3c3b0, 0x3e424, 0xec6dc, 0xec8b4 | Driver mass classes and player coin adjustment |
| 0x3f0e8, 0x3f450, 0x3fa30 | Kart separation, height eligibility and solid object rebound |
| 0x53fd8–0x54094, 0x54888–0x55ada | Moving Thwomp start states, routes and timing |
| 0x570b8, 0x57228, 0x5748c | Yoshi Desert plant trigger and Cheep-Cheep Island jump |
| 0x57836, 0x5792c, 0x57994 | Rainbow Road contact window |
| 0x58878, 0x59398, 0x5982c, 0x59ebc | Snow Land, Castle 3 and 4 movement and Broken Pier phases |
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
Each of the eight drivers uses its own handling row. The trainer uses
Mario’s row for every player appearance. It has no separate cartridge
entry. All nine selections share the item and course logic.

The player item draw uses a race-local 32-bit seed, the cartridge multiplier
and increment, and a 15-bit result modulo the total weight. First place
uses an extra draw. Lower positions use the difference in guide gate
indices across laps. The capacity check counts held and deployed shells
and bananas. A fixed seed can be passed as the fifth argument to
`Kart.start` for repeatable tests.

CPU drivers select a racing line at the start and reassess it at lap
boundaries using their position. Each engine class has a 328-byte CPU
profile with 16 acceleration bands per driver, five pace rows per driver
and five steering rows. The low two bits of the route waypoint select
a speed within the row. Rank, gaps between karts in gates, rival order
and power-ups affect the pace row. A finished CPU keeps its finish frame
for cup scoring. Item draws use course, engine class, racing line, driver
and position. The CPU waits 31 frames for an item. The player can stop
the roulette after three icon changes.

Contacts are resolved once per pair, including pairs of CPU karts.
The response uses the velocities projected onto the line between
the karts, mass, separation speed and a per-axis cap. Wall rebounds
damp the two axes separately. Solid objects have a minimum outward
speed. Star hits can send several kinds of actors off the track.

The importer resolves each of the 389 placed objects through the US
course dispatch table. Tests check coordinates, gate, packed actor code
and all 40 item budgets directly against the ZIP. The packed IDs are
authoritative. The descriptive names and simplified artwork are
interpretations. The 20 Extra courses have empty placed-object lists
and still use their terrain data.

### Remaining differences

The browser measures gate crossings on smoothed guides. The CPU steers
toward a point ahead on its line and uses a small position correction.
It can cut through terrain on tight bends. Cup scores and initial grid
order approximate rival priority. Leader pace uses the player's place
as a proxy for race difficulty. CPU item tactics and recovery still
differ from the cartridge.

The browser approximates contact geometry, lateral recoil, low-speed
and boosted wall impacts, spinouts and some actor damage responses.
Star knockouts share an animation. Broken Pier uses a separate seeded
stream for starting phases. Skid activation, projectile targeting and
the order of random draws can also differ. Static ROM comparisons
verify selected tables and calculations. Race completion tests do
not establish frame-by-frame equivalence.

### How to verify and close the remaining gaps

1. **Measure the first frame that differs.** Record the supplied US game
   and the browser with the same course, driver, class, starting state
   and frame-indexed inputs. Start with a 100cc Peach Circuit time trial
   using Mario. Log buttons, velocity, heading, steering, slip, height,
   position, surface, checkpoint, boost and hit timers each frame. Compare
   in the same units and at the same point in the update cycle. Save the
   shortest input sequence that reproduces each mismatch as a regression
   test. Check rendering at 30, 60 and 120 Hz against the same simulation.
2. **Match starts and handling.** In `ui/kart.js`, the three-second
   countdown runs outside the physics loop. Test early, timed and late
   throttle for a normal start, boost or penalty. In `drive` and
   `KartMotion`, compare coasting, braking, simultaneous gas and brake,
   hop landing, countersteering and mini-turbo release. Check the current
   448 speed threshold and 75% charge cutoff against recorded turns.
   Repeat on ice, dirt, boost pads and ramps across all engine classes.
3. **Measure actual track progress.** Replace nearest-guide progress in
   `course.locate` and `drive` with verified checkpoint crossings and
   finish-line direction checks. Test the Mario Circuit crossover, reverse
   crossings, shortcuts and missed ramps. Compare respawn point, heading,
   coin loss and delay before replacing the 36-unit guide-distance reset.
4. **Resolve contact before tuning opponents.** Compare head-on, glancing,
   airborne and boosted collisions in `collide`, `objects` and `rebound`.
   Match contact bounds, recoil, spin duration and invulnerability.
   Then test CPU turns against observed positions. Currently `tick`
   advances CPU distance separately from position and pulls karts toward
   the guide by up to 0.18 units per frame. Check terrain, recovery and
   checkpoint behavior before tuning rival priority, pace and starting grids.
5. **Replay Grand Prix interactions.** Trace random draws, item capacity,
   roulette timing, targeting, CPU item decisions and hazard phases in
   update order. Include Broken Pier, where phases use a separate seed
   copy. Compare finish frames, standings and the next grid across a cup.

Keep the 40-course completion and CPU sweeps as regression checks. For
each comparison, record the reference input, first differing frame and
remaining differences. Keep the trainer appearance, controls and RPG
rewards separate from physics comparisons.

### First reference run on Peach Circuit

Use the checked-in numeric samples to compare Mario in Time Trial with
the supplied US game. The first command needs only Node. The second
also runs the same input sequence in Chromium using Playwright.

```sh
node tests/kart-trace-test.js
CHROMIUM=/usr/bin/chromium node tests/kart-trace-test.js --browser
```

By default the test checks the reference data, replay determinism and
optionally browser agreement. It reports the first difference for each
field as `field@frame ROM/JS`. Add `--strict` to fail on any difference
from the cartridge. Strict mode currently fails.

To regenerate `tests/fixtures/kart-peach-trial.json`, run this from the
repository root with the supplied ZIP and an mGBA 0.10.5 libretro core.
The capture uses the state layout and boot timing of the Debian amd64
0.10.5+dfsg-1 build. It reads numeric fields only. The game itself has
no emulator dependency.

```sh
python3 tools/capture-kart-trace.py /path/to/mgba_libretro.so
```

The three 120-frame runs begin at rest after the start signal. Each
holds gas for 60 frames. One continues straight, one adds right for 30
frames then releases it, and one coasts for 15 frames, brakes for 30 and
coasts for 15. Frame zero precedes the first input. Positions use 16.16
texture pixels, velocity and acceleration use the kart's 16.16 units,
and headings use 65,536 units per revolution.

| Check | US game | Browser before physics changes |
| --- | --- | --- |
| Initial position in texture pixels | (888, 612) | (868, 620) |
| First throttle acceleration | 6 | 4 |
| First nonzero velocity | Frame 2 | Frame 1 |
| First forward displacement | Frame 3 | Frame 1 |
| First right turn in heading | Frame 62 | Frame 61 |
| Slip on frame 77 of the turn | −128 | 0 |

The diagnostic replay marked `-aligned` sets the initial coordinates
to the reference and uses engine index 2 instead of the current index 1.
It matches the acceleration samples for the straight and braking runs,
and through frame 100 of the turn. This isolates a table difference.
It does not establish the correct class for every Time Trial setting.

The recorded velocity equals the previous velocity plus the previous
acceleration on all 360 frames. The straight and brake runs also move
by the previous whole speed, and the turn uses the previous steering
value for yaw. The browser currently applies new values immediately.
Next, test the update order and grid independently before tuning skid
thresholds. The right turn develops slip without a hop input.

These samples cover one driver and one track after the countdown.
They do not test starting boosts, real-time input delivery at different
refresh rates, drift buttons, jumps, collisions, opponents or items.
Surface, height, checkpoints and effect timers still need reference fields.

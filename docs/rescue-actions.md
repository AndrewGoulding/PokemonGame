# Dungeon controls and action timing

Open **Start → Actions** to choose a move, register it, face a direction, attack, wait or switch to an eligible teammate. The gold arrow shows the current direction. The actor artwork uses the existing four-direction sheets.

| Input | Dungeon action |
| --- | --- |
| Arrow keys or WASD | Move in eight directions. Hold two perpendicular directions to move diagonally. |
| Hold R with directions | Wait for a diagonal input. |
| Hold C with directions | Turn without spending a turn. |
| Z or A button | Attack ahead, speak to an adjacent teammate or check the tile for a trap. |
| L + Z or V | Use this leader's set move or linked group. |
| X + Z or period | Wait while the leader has Belly remaining. |
| Hold X while moving | Run while the leader has Belly remaining. |
| Rescue Bag | Select a projectile or Blast Seed to use it in the direction shown. |

Wild enemies occupy their tiles during combat. The leader can move away, attack or choose another action on the next input. Movement, attacks and waiting share the team and enemy turn scheduler. Leader changes require the campaign's team formation unlock and the dungeon's switch flag. The camera moves to the new leader's tile. HP, effects and held items stay with the individual.

## Checks against the supplied B24E ROM

Run `python tools/trace-rescue-actions.py /path/to/B24E.gba` with Python Unicorn. Run `node tests/rescue-actions-test.js` for the corresponding runtime checks.

- The native input decoder at `0x0805DFCC` was executed for all 16 direction masks. The table at `0x08109D30` supplies the switch permission byte at offset 8 of each 16-byte dungeon record. Eighteen of the 98 entries allow switching.
- The five speed rows at `0x080F6860` cover 24 fractional turns. The prior scheduler first diverged in the second phase of turn zero, when the double-speed actor was missing. The test compares every phase of the six-turn cycle. Wind counts leader actions independently of completed cycles.
- At seeds 1, 43, 98765 and 123456789, single-target Tackle knockouts with no remaining actors match the neutral, unarmored hit RNG fixtures in `tests/rescue-rom-trace-test.js`. The test compares draw limits and final RNG state. This isolates one action from later AI decisions.
- The gameplay tests cover corner blocking, ranged targeting, occupied tiles, projectile use, PP, EXP, waiting, recovery of a selected move on reload, and leader changes. The Chromium input test is `tests/browser/rescue-actions.js`.

## Remaining differences

The comparisons cover the input decoder, schedule, switch flags and selected combat draws. They do not establish an identical multi-turn cartridge replay for every party, status, move and enemy. Scripted boss groups still use the existing goal encounter flow. Full move, item, trap and fixed-room effects are tracked under step 5. The project uses its own menu layout, keyboard shortcuts and camera transitions.

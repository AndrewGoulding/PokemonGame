# Dungeon controls and action timing

Open **Start → Actions** to choose a move, register it, face a direction, attack, wait or switch to an eligible teammate. The gold arrow shows the current direction. Dungeon actors use the eight-direction AX animations where available.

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

## Dungeon sprites and move playback

Run `node tools/build-rescue-sprites.js /path/to/B24E.gba` with the US/Australian Red Rescue Team ROM from the project root. The compiler checks the revision, reads the monster and effect archives and writes the individual atlas scripts in `assets/world/rescue/actors`. The browser loads these on demand. It does not need the ROM.

The renderer uses AX direction order, variable frame durations, per-pose offsets, and launch and impact flags. The move table at 0x080BDBC4 and species overrides at 0x080C183C select the attack animation. Object effects use 0x080B9CC4 and the EFO archives. The field camera maps 16 logical pixels to 24 screen pixels per cell. Sprites are drawn at their native resolution after that transform. Movement history stays off the save file.

- `node tests/rescue-sprites-test.js` checks the generated frame references, atlas dimensions, effect links and dungeon species.
- `node tests/browser/rescue-sprites.js` exercises browser decoding, directional poses and move effects.
- `node tests/browser/rescue-turn.js` checks follower motion history, damage and EXP ordering.
- `node tests/browser/rescue.js` and `node tests/browser/rescue-dungeons.js` exercise Tiny Woods and Thunderwave Cave with scripted positioning near encounters and exits.

Run `node tools/build-rescue-presentation.js /path/to/B24E.gba` to rebuild the display tables, HUD tiles, status graphics, pose anchors and eight EFB backgrounds. The same ROM revision is required. The browser loads the anchors in groups of 32 species and decodes each background on first use.

- The move table references five backgrounds across 17 moves. Slot zero runs before the attack and slot one starts at launch. The weather table at 0x080F67EC selects backgrounds for sand, rain, hail and snow plus a sun object effect.
- The two AX position sets for status icons follow each pose. The overhead symbols rotate every 61 frames and the ice overlay plays separately. The atlas includes all 29 status entries. Only conditions produced by the simulation appear during normal play.
- The HUD uses the dungeon floor, level and HP tiles with a 96-pixel maximum gauge. The quiz choice selects the palette on new saves. Older saves use the default palette. Belly appears when low or during weather.
- Story actors use the ground pose table at 0x08117F64 and the seven reaction tracks in FX1. The director still depends on the cues extracted for each scene.
- `node tests/browser/rescue-presentation.js` checks move and weather backgrounds, icon visibility, reaction tracks, HP scaling, reduced motion and staged Psychic playback in Tiny Woods.

The browser extends the 160-line effects into the 192-line viewport. Canvas blending, the minimap, message boxes, projectile paths, faint fades and some scene timing still differ from the cartridge. The automated checks do not compare every scene frame or play every floor.

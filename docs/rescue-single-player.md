# Step 7 · Single-player rewards and starter progression

The original audit specified six numbered steps. This follow-up covers unresolved single-player checks. Password exchange and multiplayer are out of scope.

## What to try

- After Sky Tower, enter Pokémon Square from outside the Post Office. Story events take priority. On the first eligible entry of the day, Munchlax has a 1-in-256 chance to appear. A visit lasts that day and starts a four-day cooldown. Older saves keep existing appointments.
- Either encounter is equally likely. Give hungry Munchlax food for a Munch Belt. Cancelling the picker leaves the encounter available. If Munchlax drops an Apple, return it for a Munch Belt or keep it. A full Toolbox sends the reward to storage. If both are full, make space and speak to Munchlax again that day.
- Check high-difficulty jobs for Weavile Fig and Mime Jr. Fig. Both are ordinary job prizes in the imported reward tables. Look outside the rescue base and in **Start → Others → Records → Base decorations**. Earlier saves with `figure234` and `figure235` now display their prizes. A second job already promising an owned figure pays 1,000 Poké, subject to the carry limit.
- Pick Chikorita and enter Tiny Woods on a new save. At the playable starting level of 5, its 23 base HP plus 7 growth HP give 30 HP. Existing starter levels and balance are unchanged.

## Cartridge evidence

The supplied USA/Australia Red Rescue Team dump has SHA-256 `ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68`. All addresses below are file offsets.

| B24E data | Verification |
| --- | --- |
| 0x1064, 0x8CE74 | The quiz creates the hero and partner at level 1. Both default and custom names use the same joining routine. |
| 0x431BA–0x431D8, 0x980A4 | Fresh dungeon setup reads and sets a one-time flag and checks dungeon 0 (Tiny Woods). Resuming an expedition skips this step. |
| 0x43FD0–0x44112 | For levels 2 to 5, the routine scans occupied team slots, assigns cumulative EXP, adds HP and combat stats, and puts new moves in free slots. Then 0x6890C copies the team into the dungeon. The browser computes these starting values directly. |
| Directory starting at 0x300558 | Follow SIRO pointers and decompress AT4PX blocks for lvmp001 through lvmp421. Compare cumulative EXP and five stat increments for all 100 levels of each of 419 gameplay profiles. Munchlax and Decoy lack profiles. |
| 0xF2624, 0xF2704, 0xF278E | Check group assignments for 56 questions, all 140 scoring vectors, the alien follow-up menu value and all 26 nature and gender outcomes. |
| 0x108E58, 0x30CC28 | Regenerate the job reward distributions and check that ordinary job generation offers both figure IDs. Difficulty sets 10–15 include the two figures. |
| 0x1B9EC, 0x1B9F4 | Read the award and duplicate statue messages, including the replacement amount. |
| 0x13B228–0x13B568, 0x13C850–0x13CB50 | Read the feeding and Apple dialogue through script pointers. Both scripts reference reward ID 43 at 0x13B540 and 0x13C998. |

The ROM establishes dialogue, choices, data and reward IDs. The positioning of the figures, simplified scene staging and full-storage retry are project choices. The browser uses market days and its own random draws. Full scenario parity, opening level initialization, quiz tie-breaking, animations and an unassisted campaign playthrough remain unverified.

## Results

All 33 headless Rescue scripts and 12 Chromium scripts passed. The headless sweep checked 66 routes and 1,491 playable floors. All 1,764 B24E layout records matched the stored trace digest at seed 1. Regenerating the records and mission tables produced the same checked-in data.

The visitor browser test uses a prepared legacy save. It feeds Munchlax, advances the day, reloads, returns the Apple and checks the base. The headless tests cover keeping the Apple, storage limits, legacy saves, ordinary mission generation, duplicate figures and repeat claims. The story test uses controlled progression and the browser tests use some teleports.

## Recheck

Set `ROM` to the unpacked B24E file. Keep it outside Git. The Chromium tests use the local soundtrack described in [the data checklist](rescue-data-checklist.md).

```sh
node tools/check-rescue-progression.js "$ROM"
node tools/check-rescue-rom.js "$ROM"
node tools/audit-rescue-rom.js "$ROM"
python3 tools/build-rescue-records.py "$ROM"
node tools/build-rescue-missions.js "$ROM"
git diff --exit-code -- data/rescue-records.js data/rescue-missions.js
for test in tests/rescue*test.js; do RESCUE_FULL_TRACE=1 node "$test" || exit 1; done
for test in tests/browser/rescue*.js; do CHROMIUM=/usr/bin/chromium node "$test" || exit 1; done
```

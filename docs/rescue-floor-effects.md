# Step 5 · Dungeon effects and floor integration

**Status — partial.** The B24E floor generator now handles all 1,491 playable floors in the reference run. The weather selection code matches the tested cartridge inputs. Full turn-by-turn equivalence across moves, items, traps and encounters remains open.

## Playable changes

- New Makuhita Dojo runs use dungeon record 52 with three consecutive floor records per course. A saved Dojo run started under the older generator retains its layout.
- The 21 Dojo finals, Team Meanies and the Mankey group use the fixed-room entity tiles. Party members can move, take damage, target allies and faint independently. The exit requires every original spawn to be defeated. The project adds a reachable exit tile beside the original encounter where the cartridge has no stairs.
- All 17 non-floorwide fixed-room records now map to a prize. The 11 added rooms contain Fly, Waterfall, Surf, Wide Slash, Vacuum-Cut, Friend Bow, Cut, Strength, Flash, Rock Smash and Wish Stone. Waterfall, Surf, Fly and Friend Bow no longer appear automatically at the stairs. The project still records HMs and Wish Stone as story possessions. Duplicate prizes use the Link Cable rule.
- Floor weather, timed weather changes, Cloud Nine, Air Lock, weather abilities, Weather Band, snow speed, Weather Ball, weather healing and residual damage share the dungeon turn loop. Save and reload preserve the selected weather and counters. Ability suppression can hide an active weather change.
- Move handling includes the cartridge accuracy and evasion tables, called moves, move copying, position changes, ability changes, sealing, status timers, fixed damage, periodic damage and fractional team healing. The game tracks the original TM for newly used machines so Recycle can restore it. Older saves lack the original TM identity.
- The bag routes additional consumables, equipment and orbs through gameplay. Examples include Sitrus Berry, Life Seed, Ginseng, vitamins, Switcher, Warp, Trapbust, Rollcall, Drought and Fill-In. Mobile equipment, placed traps, drained terrain and sticky held items survive reload.
- Trap activation checks the visibility before revealing the tile. Grimy Trap rolls per eligible food slot. Sticky Trap checks the affected member's equipment and the leader's bag when appropriate. Seal and PP Zero select eligible moves. Monster Houses draw 8–11 arrivals near the entrant, subject to available tiles and team capacity. The audit checks that both spawn weight columns agree for all 839 tables.

## Evidence and reproduction

Use the USA/Australia B24E ROM locally. The two tools verify its SHA-256 before reading it. The repository does not need a new copy.

```sh
python3 tools/trace-rescue-weather.py /path/to/B24E.gba
node tools/audit-rescue-rom.js /path/to/B24E.gba
node tests/rescue-floor-effects-test.js
node tests/rescue-dungeons-test.js
node tests/rescue-evolution-test.js
```

| Check | Result and limit |
|---|---|
| Weather selection | The Python script uses Unicorn to execute 0807E5AC up to the call at 0807E5C6 for nine inputs and 64 RNG seeds. The game matches all 576 pairs of weather ID and resulting RNG state. This stops before abilities and turn processing. |
| ROM reads | The script reports countdowns at 080F4F32, damage and healing constants at 080F4F70 onward, the healing tables at 080F500A, accuracy and evasion at 080F50F4, and equipment boosts at 0810AC60. All 419 checked species have regeneration byte 100. |
| Move lookup | Camouflage uses 080F561C. Metronome uses 105 entries at 080F59C8. Nature Power uses 75 entries at 080F5D10. The audit's neutral support probe now reports zero hits on the old generic fallback. It does not exercise targeting or prove that every handler succeeds. |
| Floor coverage | At preseed 1, 1,491 floors use the B24E layout module and 118 have a nonzero weather field. The dungeon tests cover 66 routes, reachability, roster checks, save reconstruction and battle progression. This is a game-side traversal, not 1,491 emulator comparisons. |

The corresponding pmd-red source at revision `b75098a56b72cf6f9cfb5f544269ab2557170501` informed control flow in weather, dungeon damage, turn effects, move and orb actions, trap handling and fixed rooms. The [original exception list](rescue-audit-exceptions.csv) remains a historical baseline.

## What still needs comparison

1. Compare full actions in the emulator with the same party, positions and seed. Include linked or copied moves, Sleep Talk reactions, Mirror Move, forced movement during contact battles, multi-target attacks and recoil. The damage formula still uses floating-point math. The game still shares one main ailment slot across several cartridge status families.
2. Verify every held-item trigger and projectile collision. Pass Scarf redirection, Bounce Band, Curve Band, Joy Ribbon, targeting glasses, enemy-held items and special orb failure branches still need full-turn comparisons. The audit checks all 413 Ginseng limits. A usable bag entry does not establish a matching passive effect.
3. Compare trap spawn selection, item conversion, explosion footprints, pitfall exceptions, shop theft, Monster House activation and conflicting weather abilities. Check RNG states after each actor and after changing floors. The turn loop and fixed encounters still use project-specific control and presentation.
4. Compare final story scripts and rewards against the cartridge, including single-boss contact battles and exits. The new group tests verify team combat and the exit condition, without validating cutscene timing.

No additional assets are required to continue ROM analysis. Optional emulator saves immediately before a complex trap, group encounter or weather override would speed up replay. Record the emulator version and the next input with each save state.

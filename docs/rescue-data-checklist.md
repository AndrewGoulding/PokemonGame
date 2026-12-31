# Red Rescue Team data checklist after checking the B24E cartridge image

## Friend Area and Kecleon findings

Run `node tools/build-rescue-square.js /path/to/B24E.gba` to regenerate the selector and stock data and [area coordinate CSV](rescue-area-pins.csv). The ROM stays outside the repository. The [pret/pmd-red decompilation](https://github.com/pret/pmd-red/tree/b75098a56b72cf6f9cfb5f544269ab2557170501) helped identify functions and structures. Offsets below are file offsets unless prefixed with the GBA address range.

### Friend Areas

The first set at `0xD3570` has 32-byte records. Each contains a name pointer, two pixel coordinates, eight area IDs padded with 63, and eight directional links. The first 27 regions cover IDs 1–57 exactly once. The next entry is a team location with ID 0. The game uses those shared regional coordinates and shows the region name while scrolling through owned areas. The alphabetical selection controls are retained. The separate 64-entry dungeon table is unchanged.

### Theft and reinforcements

The earlier research note misidentified the flag. The write at `0x731B6` is unrelated to the byte read by the spawn routine. At `0x7F33C`, the game reads the dungeon pointer from `0x0203B418` and sets bytes at offsets `0x66E` and `0x66F`. The first write is at `0x7F348`. The spawn check at `0x71B48` reads the first flag and the 16-bit counter at offset `0x662`. The call at `0x449B8` is gated by normal movement speed.

The thresholds at `0xF4DAA` and `0xF4DAC` are 36 and 5. Theft preserves the existing counter, so the first reinforcement can be due on the next normal turn. Further attempts occur every five normal turns, subject to space and the 16 wild slots. The shopkeeper becomes hostile immediately. Additional spawns prefer vacant room tiles more than five tiles from the leader on at least one axis, then other vacant room tiles, then corridors. The B24E tile selector at `0x83660` draws new starting coordinates for every pass, wraps in column order and selects uniformly from the eligible list. Traps, floor items, unsold merchandise and live actors block all three passes. Twelve synthetic floors and seeds in `tests/rescue-guards-test.js` reproduce the returned tile and final RNG state from the original Thumb routine in Unicorn.

The game saves the ordinary counter and resets it on floor changes. Older saves infer the initial counter from elapsed turns. Zero density pauses the counter. Meteor Cave uses the mirage floor range and Deoxys presence as proxies for the engine flag. Illuminate advances the next attempt. The ordinary limit is 10 foes, or 4 on floors with a Monster House. The independent limit of 16 wild body slots includes the current battle opponent and reserves space for a resident merchant.

### Terrain and trap checks

The US explosion handler at `0x7DF38` checks for living Damp users across the floor and effective rain before applying a blast. The footprint tables referenced at `0x7E18C` cover 9 and 25 tiles. The damage data referenced at `0x7E19C` sets enemy damage to 40 and 80. Team members lose half their current HP rounded down. Fire halves damage again, with a minimum of one. The wall check at `0x7E080` protects terrain marked with bit 0x10. Tests cover both radii, destroyed items, dug walls after a reload, Pokémon Trap conversion, pitfall damage and weather conflicts.

Run `node tests/rescue-terrain-test.js` for the targeted regressions and `node tests/browser/rescue-terrain.js` for prepared gameplay. Set `TERRAIN_OUT` to choose the screenshot folder.

All 1,767 floor references at `0x4C2A9C` resolve species 380 to level 90. At `0x35E678`, the profile has size 1, zero sleep chance, 50 HP and 15 in each combat stat. The AT4PX growth block at `0x35265C` adds 145 HP, 81 Attack, 78 Special Attack, 62 Defense and 56 Special Defense through level 90. Wild Kecleon receive one extra speed stage during theft in addition to ordinary modifiers.

### Hostile movement and dungeon randomness

The B24E routines at `0x8408C` through `0x84140` keep two states. The first generates odd 24-bit floor seeds from the expedition preseed. The second advances once per dungeon draw using a 32-bit multiply by `0x5D588B65` and an increment of one. The high 16 bits supply each draw. New expeditions use a locally generated preseed. The generator advances through checkpoint transitions even when the displayed depth restarts.

Floor layout, loot, encounters, combat, AI, trap activation rolls, warp destinations, recruitment and reinforcement placement use the live stream. Rebuilding a saved floor uses a temporary generator and restores the live state. Existing saves retain their current layout and import the previous guard seed if available. The next floor uses the new generator. Town shops, the personality quiz and Friend Area idle animation remain separate.

Kecleon uses the room boundary plus one tile for sight, checks both paths at distance two in corridors, follows up to four previous positions and remembers a room exit. On a blocked approach it tries +45° and then −45°. At corridor junctions it avoids reversing. Natural exits are inferred from terrain and ordered by column as in `0x4EB48`. Spawn initialization chooses an objective before the sleep check.

Run `node tests/rescue-rng-test.js` to replay vectors from the B24E ROM. The 1,176 direction and RNG comparisons use the Thumb routines at `0x7B920` and `0x7B2D8` with synthetic room IDs, movement masks, junctions and action recording. The tests cover ordinary pursuit, roaming, random movement and the ten-draw retry at a single exit. They do not emulate a complete dungeon. Multi-actor movement, special statuses and scripted spawns can still change which calls occur. A full playthrough with the same initial seed can therefore diverge.

### Native B24E layouts and combat traces

The checked-in `data/rescue-floor-core.js` supplies 55 plain JavaScript functions and packed lookup tables. The browser needs neither a ROM nor build tools. Its layout path has no CPU, instruction decoder, program counter or bytecode dispatcher. The historical `romLayout` save flag still selects these layouts. Keep the module installed. The earlier procedural path is retained for old saves and produces different floors.

To rebuild, use Python 3.10+ with `capstone==5.0.9` and Node. Set `ROM` to the supplied B24E file outside the repository.

```sh
node tools/build-rescue-floor-core.js "$ROM"
python3 tools/compile-rescue-layout.py "$ROM" --check
node tools/audit-rescue-rom.js "$ROM"
node tests/rescue-rom-trace-test.js
node tests/rescue-dungeons-test.js
node tests/browser/rescue-layout.js
```

The build checks the dump hash and statically follows the reachable routines from file offset 0x4AFAC. It recovers natural loops, converts forward branches to JavaScript blocks, resolves literal references and switches, and rebases fixed-room pointers. Only the build needs Capstone. Change the compiler or the hand-written services in `game/rescue-layout.js` rather than editing generated functions. Tile records are 24 bytes each. The generator reuses a scratch buffer and returns a copy so later calls cannot change the previous result. The upper section holds the tables, including 1,764 records of 28 bytes at the end.

The ROM audit compares each input row to 0x4A9F74 in the supplied dump. The trace test checks 55 individual cases and always runs the full 1,764-row seed-1 output comparison against the existing reference digest. This includes ordered draw limits and incoming states, final RNG state, tile bytes, starting position, stairs and shopkeeper. The dungeon tests separately cover the 1,491 playable floors, including conversion to live actors and objects. The Chromium layout test repeats the digest in the browser, then waits one turn and checks the map, position and RNG through a save and reload. Pass a mid-floor save path as its optional argument to test a prior expedition where waiting is safe. These checks do not exhaust all random seeds or campaign branches.

Combat fixtures exercise the two accuracy checks around damage calculation, including the power, critical and variance draws. The reference cases use neutral stages and optional armor. Additional tests check draw counts for fixed damage, support and multi-hit moves. Special move effects, ability interactions and full turn sequences still need comparison.

### Enemy setup and attack selection

The B24E builder also writes `data/rescue-spawns.js`. The tables retain species, levels and cumulative thresholds, including entries with zero spawn probability. The game picks moves for each row after the Deoxys form draw and before terrain generation. The first four learned moves fill slots in order. Every later move consumes one draw with bound four and replaces that slot. Wild monsters share the resulting moves for that species and level on the floor. Each monster tracks PP independently, including repeated copies of a move.

New floors store the `enemyRng` flag. Older saves retain the layout of their current floor and switch on the next floor. Reloading a new floor reconstructs the move cache from its seed while preserving the live RNG state.

Run `node tests/rescue-enemy-test.js` to compare ordered draw bounds, incoming RNG states and final states with B24E Thumb execution under Unicorn.

- `0x72AC8` matched all four slots across 839 tables with initial state 1 per table.
- `0x6B6C4` and `0x6B7F8` matched 40 scans with synthetic spawn flags, successful allocation and no movement draws. The fixtures check the species, position and initial sleep result of each spawn.
- `0x7BB94` matched 1,416 cases with one move, one adjacent opponent, full HP, neutral stats and wild Status Checker and PP Checker. There are also 120 cases with varying move slots and zero to two adjacent targets. The fixtures supply external actor, visibility and movement checks. They test selection through the action decision, before damage resolution.
- The selector includes a regular attack in the initial lottery. Its weight depends on the number of enabled slots. The first cumulative weight greater than or equal to the ticket wins. Choosing an eligible move consumes a target draw even with a single direction. The selector can fall back to a regular attack if the move cannot target anyone.

These checks isolate individual routines. Full-turn comparisons still need to cover multiple party positions at spawn, scripted encounters, item use, special statuses, blocked lines of sight and rooms with mixed terrain.

### Pokémon Square

`0x98CC8` chooses a tier at main scenarios 11, 15 and 18. The campaign maps these to the fugitive sequence, clearing Mt. Freeze and the postgame. The routines at `0x91980` and `0x91BB4` fill eight general slots and four specialty slots. The set IDs at `0x1097E8` and `0x1097F8` select distributions 16–23 through the pointer table at `0x108E58`. Each slot draws category and item rolls from 0 through 9998. The first nonzero cumulative weight greater than or equal to the roll wins. Projectile quantities use a separate roll. Stock sorts by item order then decreasing bundle size.

The game saves a shop seed, tier and sold-slot mask. Ending an expedition refreshes both inventories. The shop uses an independent seed because the project does not reproduce all other calls to the original shared RNG. In a Thumb emulator, 50 input seeds per tier matched all 12 item and quantity pairs in order for all 200 comparisons. Seed 1 fixtures are in `tests/rescue-square-test.js`.

## Other remaining work

1. **Floor generation and shops.** Weather, fixed-room events, enemy initialization and the contents of dungeon shops still need end-to-end verification. For traps, remaining gaps include forced movement, ally equipment, status durations and Grimy Trap quantities.

## ROM research pack

Run `node tools/build-rescue-research.js DIRECTORY` on the extracted research pack. The importer checks the supplied floor counts against all 1,767 records, validates the 56 song header positions and checks species 380 against the learnsets. No audio is included.

### Music playback

Extract `Rescue-Team-Music.zip` in the project root so `assets/audio/rescue/1.ogg` is present. The pack also contains an M3U8 playlist and a track index. The audio is excluded from Git. Run `node tools/check-rescue-rom.js /path/to/B24E.gba` to check the original tables and `node tests/browser/rescue-audio.js` to test local playback.

The pack contains 77 named BGM sequences from the uploaded cartridge rendered with agbplay (a6032f1) at 48 kHz, encoded to Opus. Loop points use observed sequence jumps. Long tracks stream and restart at the measured loop start, which can introduce a short gap. The rendering can differ from GBA hardware mixing.

The floor ID lookup at `0xF5668` resolves 0 to 114 and 53, 73 and 74 to 125. All 57 Friend Area scripts supply a BGM command (opcode 68). Dungeon cue priority follows boss, theft (18), Monster House (128), shop (17) and normal floor. The game's boss list and current room determine event timing. Map choices for the camp and pond are thematic. Additional cutscene and ending music is available in the pack.

## Verified imports

Extract the four verified ZIPs into one folder and run `node tools/build-rescue-verified.js DIRECTORY`. The importer validates 64 dungeon identities and 1,767 floor records, including records outside playable routes. The game has 1,491 playable floors including Dojo routes outside the 64-record export. Dungeon selection uses the supplied pins. Friend Area selection uses independent coordinates in `data/rescue-friends.js`.

Run `node tools/build-rescue-loot.js PATH/TO/corrected_item_tables_178.json` after the verified import. The corrected export resolves all item table gaps. The importer checks the reported 252-slot cursor totals, cumulative and delta weights, item categories and all floor references. The tables cover 151 floor lists, 15 shop lists, four Monster House lists and eight buried lists. The game rolls a category and then an item using the supplied thresholds. ID 105 awards Poké. The amount remains 25 per pickup pending the original amount formula.

Saved floors keep their existing distributions until the next floor. This includes the earlier 170-table reconstruction for version 1 saves. New generated floors use the corrected tables. All 202 referenced IDs are supported for pickups and persistence. Items without an effect handler can be inspected in the bag and sold where the item has a sale price. The 148 trap tables are unchanged.

## What the follow-ups supplied

Extract all four archives into one directory and run `node tools/build-rescue-followups.js DIRECTORY`. It validates the 64 dungeon restrictions, 57 area records and 64 map points against earlier exports. It also imports the 424 speaker assignments, 22 special recruitment records and 20 trap and tile descriptions.

The species file contains custom speaker groups. The player and partner take their current roles. Other starter candidates use the partner voice. The game keeps the earlier species type chart because the newer labels disagree with it, for example Gardevoir is labeled Bug. For recruitment rates, the event table selected duplicate Rayquaza and alternate Deoxys records. The base species IDs 412 and 414 both have a raw rate of −100 and remain in use.

Gardevoir joins at level 5 after Murky Cave. Magnemite joins at level 7 when Wigglytuff opens the Power Plant after Mt. Steel. Older saves retain earlier recruits. The west path still opens through Wigglytuff. Marill uses ordinary recruitment at a base rate of −19%. Older saves retain Marill and active rescue requests. Spinda remains a guest during the Clear Wing story. Deep-water entry checks the roster for a Water type so a third team member does not prevent recruiting Lugia.

## Dungeon implementation and assumptions

New expeditions and floor changes use the new parameters. Existing saves retain the original generator for their current floor. Meteor Cave, scripted objectives and fixed encounters retain special handling. The grid uses room density, connectivity, extra hallways and terrain presence. Structure templates, water placement, density conversion, fixed rooms and climate remain approximate. Darkness affects enemy visibility. Raw tileset and weather values are preserved.

- The source has 561 floors with positive shop odds and 886 with positive Monster House odds. The game rolls these chances on eligible floors with available rooms. It uses four shop items and 8–15 ambush enemies when space allows.
- **START → Swing** checks the tile ahead. Goggle Specs show traps. Trap Seer reveals a hidden trap safely. Allies can trigger traps, and visible traps affect their routes. Wild Pokémon can use Wonder Tiles. The leader's visible Trap Avoider chance remains provisionally 80%. Dropped gear persists across saves. Damp suppresses blasts in the room.
- Use **Buy now** or **Carry unpaid** and settle the bill before leaving. See the theft and reinforcement findings above.
- The HUD uses floor, shop, theft and Monster House state. Floors with active bosses select the boss cue. See Music playback above.

## Scripted recruits, resident dialogue and map markers

Run `node tools/build-rescue-scripted.js ITEM_6_DIRECTORY` to rebuild the tables. The 19 records cover 20 roles or species because Latias and Latios share one record. Existing saved levels take priority. Boss encounter levels and the EXP awarded for defeating them stay separate from the level a recruit joins at.

| Event | Starting level |
| --- | ---: |
| New player and partner | 5 |
| Magnemite at Wigglytuff’s shop | 7 |
| Absol after Frosty Forest | 20 |
| Smeargle after Howling Forest, Gardevoir after Murky Cave | 5 |
| Kyogre | 25 |
| Latias after Pitfall Valley | 28 |
| Latios after Pitfall Valley, Lugia | 30 |
| Deoxys | 35 |
| Groudon | 37 |
| Mew, Mewtwo, Jirachi | 40 |
| Zapdos, Rayquaza, Celebi | 45 |
| Ho-Oh | 50 |
| Moltres | 52 |
| Articuno | 53 |

For new story recruits, the ROM records at 0x116760 (Smeargle), 0x116794 (Latios), 0x1167BC (Latias) and 0x11681C (Gardevoir) supersede the archived defaults. The ROM audit checks each level, ordered moves, HP, combat stats and cumulative EXP. The game writes level and moves when the invitation is accepted. Existing saves retain the previous defaults where no explicit level was saved.

Latias and Latios join together after the rescue. Earlier saves keep Latios if already recruited. Smeargle's bulletin request no longer counts as a completed rescue.

All 64 coordinates match the existing map. All 57 area names, capacities, prices and background dimensions also match. The shop treats unlock type 1 as postgame, including Turtleshell Pond. Wild Plains, Mist-Rise Forest and Power Plant retain their story grants. The regional pins are verified against B24E.

Friend Area greetings use the cartridge’s mood observations. The extra join and leader confirmations, summary quips and Gummi remarks use original lines grouped by speaker. In dungeons the SIRO tables indexed at 0x3B0B90 supply the healthy, half-HP, low-HP and level-up lines. Partner slots with conversion placeholders fall back to ordinary species dialogue.

## Gulpin’s Link Shop

In Pokémon Square, choose **Proceed**, select a team member, then choose **Moves**, **Summary**, **Check IQ** or **Remember**. TMs and HMs are available through the Rescue Bag.

- **Link** joins the chosen sequence to the next one. A successful link incurs a single 150 Poké charge on departure, even if you edit several team members or delink everything before leaving. Delinking, forgetting and remembering by themselves are free.
- **Set** assigns the leader’s shortcut or enables a teammate’s move. **Deselect** reverses it. Select (Shift) toggles the setting. These choices carry into ordinary dungeons. Level-reset challenges use temporary moves.
- Press R (or S) followed by Up or Down to move a sequence. R followed by A (Z) links to the next sequence or separates a completed link. Start (M) displays move details.
- **Forget** removes the selected sequence after confirmation. **Remember** offers eligible level-up moves and asks which sequence to replace if four slots are full. Inspect the sequence using Info before deciding. Canceling the replacement leaves the current moves intact.

The B24E table at `0xD8888` supplies 25 messages per mode, including sleepy dialogue. The four-slot prompt is at `0xDC164`. The stage builder reads Gulpin’s first portrait from `kao341`. Windows, summary details and button labels are adapted to the browser. The original sound effects and exact frame timing are not reproduced. The camp map does not add a Gulpin counter.

## IQ skills and Gummis

Run `node tools/build-rescue-iq.js ITEM_5_DIRECTORY B24E.gba` to rebuild descriptions and tables. Use `-` for the directory to retain the checked-in descriptions while refreshing the cartridge tables. The 23 IQ unlock thresholds come from 0x0810A390 and the mutually exclusive groups come from 0x081076E4. Item records at 0x0830CC28 supply self, ally and enemy targeting flags at offsets 20 through 22.

Use **START → Team** in a dungeon, or choose **Check IQ** at Gulpin's shop or **IQ skills** with a resident. Select **Give Gummi** at a resident's home to feed them without adding them to the team. IQ caps at 999. Favorite, weak, neutral, resistant and immune matchups give 7, 4, 3, 2 and 1 point per type.

In a Friend Area the combined score before the IQ cap determines the reaction. The thresholds are 3, 5 and 9. Feeding normally raises one randomly selected combat stat by one. A score of at least 9 gives a 1-in-16 chance to raise all four instead. Capped stats stay at 255. These checks come from B24E 0x08091688–0x08091756 and the masks at 0x081097E0. The native game uses its saved town random stream.

### Dungeon feeding and skills

The IQ and Belly tables at 0x0810A580 and 0x0810A808 use one row per type. Both type rows contribute. A Grass Gummi gives Bulbasaur 9 IQ and restores up to 80 Belly as leader. In a dungeon, a Pokémon with a free held slot and Item Catcher can catch a thrown Gummi before it is eaten.

New members start with Item Catcher, Course Checker and Item Master enabled. Self-Curer unlocks at 70 IQ and shares a group with Energy Saver and Nonsleeper. Selecting one turns the others off. Super Mobile requires 990 IQ. Existing saved skill lists are checked against the current unlock requirements and group conflicts on load. Level-reset dungeons use temporary IQ and stat records.

### Remaining checks

The 12-star display still uses the learnset export. Exact AI priority ties and the timing of some status effects still need comparison.

## Item 4 coverage and limits

Run `node tools/build-rescue-items.js ITEM_4_DIRECTORY` to rebuild the item data. The importer verifies prices, categories and descriptions for all 240 item IDs and checks the 64 dungeon restriction records against the earlier tables. It preserves the sprite IDs, action types, effect groups and raw dungeon restriction bytes. Use numeric item IDs for behavior. The exported category labels put Link Box (232) under used TMs.

The Square now uses the eight B24E distributions described above. Selling an item pays the supplied sell price.

Worked examples with starting and ending inventory, HP, Belly and status would help verify individual effects.

Blast Seed deals 45 damage, Chesto Berry grants five turns of sleeplessness and Quick Orb uses the existing six-turn speed timer. These are provisional. Trawl directly collects available pickups within bag limits. Cleanse clears Sticky Trap effects. Reviver Seeds turn into Plain Seeds. The held-only revival test checks the Plain Seed remains equipped after reload.

## AI, targeting and turn order

Item 3 supplied 12 tactic records, including one unused slot, 53 targeting profiles covering 412 active move IDs, and terrain permissions for 424 species records. All targeting triples agree with the earlier battle tables. The importer is `node tools/build-rescue-ai.js ITEM_3_DIRECTORY`.

In a dungeon, use **START → Team** to choose a teammate, set a tactic or toggle moves. Walking and combat use leader, party and wild spawn order. Slow actors skip alternate rounds. Faster actors receive extra actions before the normal slot. Hunger and status timers advance at the end of a full round. The save tracks roaming enemies by original spawn tile, along with their current position, HP, PP and effects.

The supplied decision flow describes the runtime without the full routines. The encounter menu still focuses on one adjacent foe. Other actors can move and participate. Room and line targeting use generated floor geometry. Tactic unlock levels, exact tie breaks, low-HP thresholds, special targeting flags, weather expiry and enemy respawn timing still need confirmation. The generator now supports water, walls, magma and chasms.

For closer parity, please include short turn traces with starting positions, terrain, speeds, tactics, visible targets, available moves, PP, chosen action and final positions. Particularly useful cases include equal-distance targets, a speed change mid-round, darkness, a blocked shot, a decoy and a teammate delivering the final hit.

## What the effects archive settled

The importer checks move IDs, powers, PP, both accuracy fields and critical rates against the earlier battle tables. The latest type labels are shifted by one. For example, Tackle is labeled Fire. The importer uses the numeric ID and the earlier type table, where ID 1 is Normal. The two additional status names are Sped up attacks and Can locate stairs.

The game uses the supplied strike counts, interception flags, type split and damage modifiers. It checks both accuracy fields, rolls successive hits independently, and tracks effects such as delayed sleep, trapping and Perish Song.

## 1. Damage and turn resolution

- [Step 9](rescue-actions.md#step-9-dungeon-turns) checks the B24E quadratic base damage, attack and defense stage tables and Belly costs. Verify the rounding of each later modifier with differing abilities, equipment and weather.
- Additional in-game traces with the attacker and defender species, forms, levels, current HP, stats and stages, move ID, abilities, equipment, weather, screens, status, rolls and final HP. Useful examples include a regular attack, dual-type resistance, a screened hit, a miss, a linked move, a knockout with a Reviver Seed and a poison knockout.
- For exact effect behavior, execution rules or recorded turn traces for individual moves, abilities and statuses. The archive gives inferred hook categories. It does not include the actual handler code, duration distributions or activation odds. Useful examples include a blocked or reflected move, an interrupted charge, Shield Dust, a variable strike count and a status ending across floor transitions.
- Special targeting exceptions, knockback, switching, position changes, dungeon-specific moveset overrides and PP costs when a target becomes ineligible.

The runtime still uses floating-point multipliers for several post-base effects. Individual ability triggers, timers and multi-hit exceptions need further comparisons.

## 2. Items, hunger and IQ

- Item handlers keyed by item ID, including exact HP and Belly restoration, projectile damage and range, held-item modifiers, Orb scope and duration, throwing and consumption rules. Please confirm the category ID definitions where labels conflict with item names.
- The Friend Bow room, key requirements and acquisition script, along with the other HM and locked-room conditions.
- Initial and maximum Belly, drain and regeneration modifiers, fractional counters and revival behavior. The current default is 100 Belly. The normal 10-turn drain, 6-turn recovery and 1 HP per empty turn use Step 7. Slower drain, food amounts and revival refill still need verification.

## 3. Remaining recruit and Friend Area data

- For the Friend Area selector, include camera bounds, scrolling speed, timing and easing if applicable. The 57 area properties do not need to be resent.
- For each recruit event, include the trigger flags, EXP, moves, PP, starting IQ, equipment and protection rules. The game uses the level's EXP minimum and normal learnset when the event has no override. Recruits whose level changes on joining receive the new level's moves and full PP.
- Exceptions for forms and rules for choosing a Gummi reaction. No dialogue text is needed.
- Original entrance, exit and station scripts. The collision-derived points required a reachable entrance at Rub-a-Dub River and 19 fallback resident positions in the full-capacity test. Include initial facing, footprint and collision exceptions if known. Diagonal sprite frames and timing would allow eight-direction facing to match the movement vectors.


## Dungeon item checks

The original 211-entry inventory now has 223 entries. The 29 records outside the original catalog break down as follows. The static audit reads the price, resale value, category and move of all 240 records at B24E file offset `0x30CC28`.

| IDs | Treatment |
|---|---|
| 119–122, 224–231 | Twelve usable or story items already restored, comprising the Regi parts, Music Box and eight HMs. |
| 0, 105 | Empty slot and money respectively. Poké uses a separate balance. |
| 36 | Alert Specs has a held-item effect. No ordinary acquisition route was established in this audit. |
| 50–52 | Ring D through Ring F are placeholder records. |
| 194, 210, 216, 220, 233 | Observer Orb, Reviver Orb, Possess Orb, Toss Orb and Switch Box are outside the regular drop catalog. Their descriptions alone do not establish availability. |
| 234–235 | Weavile and Mime Jr. event figures. |
| 236–239 | Synthesis records, including the second Beatup Orb record and G Machines 6–8. |

Warp Scarf checks each active holder at the end of its action. B24E `0x740E0` increments a counter before indexing the table at `0xF5594`. The first six chances are 6%, 12%, 30%, 50%, 70% and 90%. The seventh threshold exceeds every possible roll. A successful check resets the counter. The browser uses its existing destination picker and keeps the leader and primary foe in place during locked contact battles. Exact destination RNG and all forced movement interactions remain unverified.

`tests/rescue-gear-test.js` checks movement and loss counters, held and sticky Reviver Seeds, Joy Ribbon EXP, Pass Scarf redirection, unpaid warps and the same Orb paths from a slot, a holder and the floor. A failed target check leaves the selected Orb intact. The browser's shop basket reserves space until payment or theft. This differs from carrying individually tagged unpaid items. The loss test checks all 20 draws and the next town RNG state against the loop at `0x1248`. These comparisons use static ROM data and JavaScript gameplay.

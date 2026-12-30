# Red Rescue Team completion audit

> See the [current prioritized parity audit](rescue-parity-audit.md) for the 0923c7af baseline. The backlog below is historical.

**Opening interview** — The six portal messages, 56 questions including the alien follow-up, 13 personality descriptions and starter reveal use B24E dialogue and pauses. The animated map uses the two layers of GS223 and 63 S01 palettes. Reduced motion keeps the background still. The project retains its optional starter override and party previews. The soundtrack cue uses the existing local audio pack when installed.

**Opening names** — The quiz now asks for the partner’s nickname. The hero answers the partner’s question during the awakening scene. Both names use the Rescue Team keyboard and the B24E confirmation dialogue, ten-character limit and 60-pixel width check. The hero’s name defaults to the trainer’s name and stays local to the rescue team. Older saves keep their existing names. The team naming prompt follows the first rescue.

Use the D-pad to select a key, A to type, B to delete, L/R to move within the name, and Start followed by A to submit. Selecting OVR switches to insert mode. Team and later recruit naming retain the previous keyboard.

Run `node tools/build-rescue-stage-maps.js B24E.gba` to regenerate the opening assets. The importer reads GS223 at 0x26DFF8, the keyboard graph at 0xDB0F8, the kanji_a font and the happy portrait of each starter. The browser renders its own window borders, cursor and fades at 240×192. Timing and animation are approximate. Run `node tests/browser/rescue-quiz.js` to check the opening through a save reload in Tiny Woods.

**Step 9 update** — [Dungeon turns and browser routes](rescue-actions.md#step-9-dungeon-turns) covers B24E damage, Belly drain, movement, exploration and keyboard playthroughs.

**Step 8 update** — [Story and postgame audit](rescue-story-audit.md) covers extracted scenes, dungeon encounters, escort quests, first-clear rewards and the remaining differences.

**Step 7 update** — [Single-player rewards and starter progression](rescue-single-player.md) covers both Munchlax encounters, job figures, growth and quiz verification. Passwords and multiplayer are excluded by request.

**Step 6 update** — See [Scenes, records and rewards](rescue-records.md) for the ROM tables, player controls, verification and remaining differences.

**Step 5 update** — See [Dungeon effects and floor integration](rescue-floor-effects.md) for the new behavior, ROM comparison results and outstanding verification.

**Step 4 update** — See [Dungeon controls and action timing](rescue-actions.md) for keyboard controls, on-map actions, B24E checks and remaining differences.

**Step 3 update** — See [Inventory, storage and dungeon failure](rescue-inventory.md) for the bag, bank, entry restrictions, loss rules and ROM comparisons.

**Step 2 update** — See [Luminous Cave and the postgame team](rescue-evolution.md) for evolution rules, party controls, verification and remaining differences.

**Step 1 update** — See [Rescue jobs](rescue-missions.md) for the new mission system, cartridge comparisons and remaining differences. The audit below describes the earlier revision.

**Game revision** `9911656f` · **Reference** USA/Australia B24E, 32 MiB · **Scope** Mystery Dungeon within PokémonGame

**Verdict — playable campaign, substantial work left for cartridge parity.** You can form a team, explore, recruit, remodel the base, reach Rayquaza and unlock major postgame expeditions. The strongest evidence is for the underlying tables and individual dungeon routines. The biggest differences a player will feel are how turns work, what jobs are available, what happens to items, and which goals remain after the credits. A single percentage would give a 99-floor dungeon more weight than the entire evolution system.

## What I would build next

| Order | Work | How to tell it is done |
|---|---|---|
| 1 | Jobs, rescue points, rank, mail and rewards | Accept multiple jobs including escort and delivery. Complete two on one outing, handle failure and cancellations, receive each reward once, promote through Lucario Rank and reload at every boundary. |
| 2 | Postgame team management and Luminous Cave | Enter alone after the correct event. Check level, IQ, item and habitat requirements. Evolve, retain progression, move to the new area, dismiss the original pair and change leaders where allowed. |
| 3 | Inventory, storage and failure | Deposit different item types, retrieve selected quantities, use Keys and equipment, test a failed trip with banked funds, carried money, held items and temporary recruits. Verify each consequence against B24E. |
| 4 | Dungeon controls and actions | Move diagonally, turn in place, wait, use a set move from a distance, switch leaders and resolve team and enemy actions on the map. Compare the first divergent turn in identical seeded situations. |
| 5 | Complete effects and floor integration | Work through the [move and item list](rescue-audit-exceptions.csv). Compare HP, PP, status, position, inventory and RNG before and after each action. Cover Dojo courses, natural weather, locked rooms, boss parties, traps, shops and ambushes. |
| 6 | Scenes, completion records and presentation | Play from a clean save through the ending and postgame without injected flags. Check scripts, rewards, animation timing, music, news, statues and Adventure Log milestones. |
| 7 | Single-player rewards and starter progression | Verify ordinary job figures, duplicate payouts, Munchlax choices, quiz scores and level growth against B24E. |

## Finished within the tested scope

| Scope | What passed | Limit of the claim |
|---|---|---|
| Cartridge data | Matched all 64 dungeon pins, 1,767 decoded floor records, 148 trap distributions, 178 item distributions and 839 wild tables to ROM bytes. | Checks cover the fields listed below. A table can be correct even if the game never calls it. |
| Moves and items | Matched 413 move records and 240 item records on the selected fields. All move records get a Rescue Team type category, 291 Physical and 122 Special. | Includes regular attack, placeholders and special actions. These are not 413 distinct learnable attacks. Status actions still bypass damage. |
| Pokémon | Five base stats matched for all 419 rows with a profile among IDs 0–421. Growth, EXP, move learning, links, PP and IQ tests passed. | Rows are internal IDs including forms. ID 0, Munchlax and Decoy had no matching battle profile. Growth tables were tested in the project, not re-extracted in full. |
| Layout and RNG | Rebuilt floor module and spawn files byte-for-byte. All 1,764 layout records matched the stored reference digest at seed 1. Another 55 layout vectors passed. | The runner substitutes some callbacks. Layout tests stop before the full live turn and do not cover every seed. |
| Enemy initialization and AI | 839 preload tables, 40 spawn scans, 1,416 single-move and 120 variable selections, and 1,176 movement comparisons passed. | Stored B24E traces use controlled targeting, movement and actor assumptions. No complete expedition was replayed in two engines. |
| Team base and town | Tested west bridge, bedroom save and reload, construction, all 16 remodeled exteriors, Square, Whiscash Pond, Dojo and Post Office travel. | The locations and tested transitions work. Individual services and scenes vary below. |
| Friend Areas | 57 maps and their 27 shared geographic pins. Rebuilt Square data and area CSV exactly. Tested movement, resident invitations, duplicates, party limits, saved progress and boss eligibility. | All areas are represented. At full capacity 19 of 413 resident slots needed safe substitute positions. |
| Music | 77 local tracks, matching floor and Friend Area cue lookups, song header checks and selected browser playback including shop, theft, Monster House and long tracks. | Camp and pond use chosen cues. Boss cues are simplified. Full cutscene, sound-effect and loop timing are unverified. Local audio is excluded from Git. |

## What is playable but incomplete

### Campaign and postgame

- **Opening.** 56 quiz prompts in the pool, eight sampled questions with a conditional follow-up, 16 hero options and partner filtering. The realm permits choosing another hero and retaking the quiz. I found no equivalent hero, partner and team naming sequence in the Rescue flow.
- **Main story.** Fourteen main destinations, the optional paths, fugitive camp, Ninetales, base construction, Team ACT, Groudon and Rayquaza are represented. Many scenes are short text summaries. The base remodel uses a floor event and a flag for two Chestnuts. The ending is summarized. Dialogue, original day sequencing, actor paths, dreams, farewell, credits and reunion need scene comparisons.
- **Postgame.** The Stormy Sea, Buried Relic and Music Box, Latios and Latias, Spinda and the beasts, Ho-Oh, Mewtwo, the birds, Lugia, Meteor Cave, Medicham, Gengar, Gardevoir, Smeargle and Celebi all have content or gates. Opening every destination is a weaker check than completing every quest and reward. For example Jirachi currently offers 10,000 Poké, three Joy Seeds or declining. B24E presents five wish categories at `0x1057CC–0x10580C`.
- **Team formation.** Duplicates have individual records. Capacity, body size, adjacent leader finishes, the Friend Bow, story restrictions, boss revisits and retaining recruits are modeled. The default roster still includes the hero and partner even after another leader is chosen. In the project Magnemite is already considered a member after Thunderwave Cave, before the later Wigglytuff story event. Check gift timing, exceptions and party freedom against real saves.
- **Map and residents.** The selector centers a list selection on the correct shared pin. The ROM also has directional navigation. Resident logic supports eight headings but draws four facings. Choke-point prevention can override placements. Original entry, camera, movement and dialogue timing remain unverified.

### Town, missions and progression

- **Ordinary requests are the biggest campaign shortcut.** One saved request, only cleared zones 0–2, always floor 2, resolved at the goal. Rewards normally give 500 Poké or 100 plus an area. Counters after four story milestones advance the campaign. There are special scripted requests. This does not reproduce a persistent, varied job list, searching for clients on the map, escort AI, finding or delivering items, difficulty scaling or promotions. See `game/rescue-story.js` and `ui/rescue.js` functions `board` and `finishJob`.
- **Mail.** The mailbox has story notices. Pelipper offers four direct dungeon invitations. I found no full news archive, incoming job rotation, Wonder Mail password exchange or original friend rescue workflow. Blue-only species are explicitly excluded from normal encounter pools in `tools/build-rescue-dungeons.py`. A complete collection via unlocks or evolution has not been demonstrated.
- **Services.** Kecleon has two inventories and four tiers, Persian handles money, Wigglytuff sells areas, and Gulpin offers links and move management. The market has its own seed and uses campaign flags to approximate scenario boundaries. The [Square counters](rescue-inventory.md) support item and bulk sales, multi-item storage and partial bank transfers. Makuhita offers 17 type mazes and four team courses. Existing saves retain previously purchased guard bonuses.
- **Inventory and failure.** 84 IDs in `RescueItems.additional` display a description when selected in the ordinary bag. Examples include Sitrus Berry, Ginseng, Key, Warp Orb and evolution stones. Some have separate paths, particularly the Friend Bow and story Chestnuts. This count does not mean 84 wholly absent items. Combat and exhaustion messages halve carried money. The ROM tutorial at `0xEF3D9–0xEF490` describes losing all carried money and several items. Check special cases for rescue, escape, defeat and timeouts separately.
- **Saving.** The project supports normal saves, bed saves, active-run replay, checkpoints and older save migration. Its regular Save and Leave menu differs from cartridge quicksave, suspension, give-up and awaiting rescue. No cartridge save compatibility is implied.

### Dungeons and battles

- **Playable floor coverage.** At preseed 1 the game generated 1,491 playable floors across 66 entrances and 72 zone records including continuations. 1,428 used the B24E layout module. All 21 Dojo courses used the earlier generator for their 63 floors, 42 grid and 21 boss layouts. Course IDs 75–95 do not directly index the 64-entry parameter array. The importer splits data from record 52. The 1,767 raw references include internal, alternate and unused records. Subtracting 1,491 from that total would miscount missing floors.
- **Turn controls.** Standard encounters, [six solo campaign bosses](rescue-actions.md#campaign-boss-rooms) and [13 postgame bosses](rescue-actions.md#postgame-boss-rooms) use the grid for movement and attacks. Sinister Woods advances after the last Team Meanies knockout. Other group encounters still use a separate exit.
- **Combat.** [Step 9](rescue-actions.md#step-9-dungeon-turns) replaces the earlier log estimate with B24E base damage and stage tables. The current neutral actor audit reports zero unsupported status fallbacks. All 77 ability and 82 status records need behavioral coverage before claiming parity. Timers, immunity, forced movement, special damage, ally equipment and linked actions need full-round comparisons.
- **Environment.** 118 playable floors have a nonzero weather field. I found weather from moves, Orbs and abilities, but no clear initialization of combat weather from that field. Confirm the meaning of each value, especially random weather. The interface grants the Friend Bow at the Mt. Faraway 30F goal. Key use, locked chambers, fixed rewards and multi-actor boss scripts need separate checks.
- **Kecleon and RNG.** Theft, hostile stats, placement, movement and basic reinforcement timing have strong isolated coverage. The normal-turn counter before theft and Meteor Cave suppression use approximations. New expeditions start with local randomness. Matching the first draw does not guarantee that every later action, spawn, ability, shop event or floor consumes the same draws.
- **Art and animation.** [Dungeon sprite playback](rescue-actions.md#dungeon-sprites-and-move-playback) uses 423 ROM actor sets and 139 object effect sets. Later-generation visitors can still use follower sheets. Fixed-room themes 73 and 74 use substitute terrain on two floors. The dungeon HUD, eight full-screen backgrounds, 29 status graphics, ground pose table and seven reaction tracks have browser rendering coverage. Frame-by-frame comparisons of scene timing and blending remain open.

## Features I could not find in the playable Rescue flow

ROM locations below are file offsets. Text establishes the presence of a feature or menu. It does not establish every trigger or formula.

| Missing or substantially absent | Evidence in B24E |
|---|---|
| Luminous Cave and evolution with solo, level, habitat, IQ and item conditions | `0xDCA18–0xDD11D` |
| Rescue points and the seven ranks from Normal through Lucario | `0xE0686`, `0x10B468–0x10B4BC` |
| Full Job List, escort and delivery systems | `0xDBF20`, `0xE01C4`, `0xE01F0`, `0xE1F80` |
| Friend Rescue, SOS, A-OK and Thank-You Mail, password exchange and revival | `0xDD9B4–0xDE8CD`, `0xE0CA8–0xE1461` |
| Adventure Log counters, completion milestones and collection records | `0xE2020`, `0x10B0CC–0x10B428` |
| Munchlax encounter, full news and base trophy progression | `0x13B59C–0x13B77A`, `0xEC088`, `0xEC1C4`, `0xDBB38`, `0xEBD72` |

## Verification and limitations

I used the supplied B24E dump with SHA-256 `ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68`. I treated the uploaded notes as references. The ROM itself stays outside Git.

- **27 of 27 headless Rescue scripts passed.** The story test supplies resources, fixes the random stream, makes eligible recruitment rolls succeed and advances via goal events. It proves that gates can open in the project. It cannot prove balance or a clean playthrough.
- **7 of 8 unmodified Chromium scripts passed.** Audio, base, camp, dungeon selection, Friend Areas, town locations and Tiny Woods passed. Browser tests use prepared saves and some teleports.
- **Quiz discrepancy.** The Chikorita selection and save reload succeeded. At Tiny Woods, `tests/browser/rescue-quiz.js:26` expected the 23 HP base value and received 30. A separate browser diagnostic confirmed level 5, 30 current HP and 30 calculated max HP on entry. This points to an outdated expectation in the test. The supplied scripted-level notes list level 5 but explicitly do not disassemble the opening event. Check the first playable frame in the original before changing balance or treating the assertion as authoritative.
- **What was compared.** The checker follows the map parameter pointers at `0x4CB834` and checks 21 fields and seven references per row, trap weights, item distributions and wild species, levels and thresholds. It checks base HP and four stats at `0x357B98`, move fields at `0x3679A0` including type, power, PP, accuracy, critical rate, targeting and selected flags, and item prices, category and linked move at `0x30CC28`. This is a data comparison, not execution of every handler.
- **What was sampled.** The new checker instruments the explicit status fallback in memory. It uses two neutral actors and calls the support routine directly. The [113-row CSV](rescue-audit-exceptions.csv) is a review list of move and item IDs. Other effects may also be incomplete. The layout and AI reference tests use stored emulator results. I did not perform a frame-by-frame emulator playthrough.

### Repeat the audit

From the repository root with Node, Playwright and Chromium installed, set `ROM` to a local unpacked copy of B24E. The audio browser test also needs the local soundtrack.

```sh
node tools/check-rescue-rom.js "$ROM"
node tools/audit-rescue-rom.js "$ROM"
RESCUE_FULL_TRACE=1 node tests/rescue-rom-trace-test.js
for test in tests/rescue*test.js; do node "$test" || echo "FAILED $test"; done
for test in tests/browser/rescue*.js; do CHROMIUM=/usr/bin/chromium node "$test" || echo "FAILED $test"; done
```

### What would help from the owner

**Nothing else is required to start.** The ROM, gameplay tables, original graphics and animation packs, Friend Area references and local music are present. Keep those files. The highest-value optional references are emulator battery saves before the first bulletin job, a rank promotion, the first postgame evolution and a Jirachi wish. A save before a chamber requiring a Key or a difficult Kecleon theft would also help. Include the emulator and version for save states. Existing recordings showing input and outcomes are useful. There is no need to create these from scratch.

One design decision matters later. The realm currently offers quiz overrides and normal in-dungeon saves. Decide whether to retain those conveniences in the default experience or separate them from a cartridge-faithful mode. This audit leaves gameplay unchanged.

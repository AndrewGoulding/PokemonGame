# Red Rescue Team single-player completion audit

**Baseline** [PokémonGame 0923c7af](https://github.com/AndrewGoulding/PokemonGame/tree/0923c7af), main. **Reference** supplied 32 MiB USA/Australia B24E game, SHA-256 `ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68`. The unpacked image and the GBA member in the supplied ZIP matched. File offsets below are hexadecimal. No multiplayer, Friend Rescue exchange or password entry is required.

**Verdict.** The main campaign and major postgame chains exist and passed the controlled progression test. I found no confirmed main-story hard stop. A clean continuous completion run is still needed. The earlier 90–95% estimate has no measured denominator and should be retired. In particular, a floor matching a stored digest says little about a later turn, a story trigger or a save.

**Follow-up.** Items 01 and 05–21 are complete. The uninterrupted campaign and broader save reliability checks remain open.

This document supersedes the backlog in [the historical audit](rescue-completion-audit.md) and [the old exception list](rescue-audit-exceptions.csv). Their findings describe earlier revisions. No gameplay or save changes were made in this audit.

## Campaign playthrough log

- [x] Start with an empty Rescue slot at the Hub. Take the quiz, rescue Caterpie on Tiny Woods 3F, name the team and open the first letter.
- [x] Retry Thunderwave Cave after defeat, rescue Magnemite on B5F, then visit Pokémon Square and finish the Pelipper Post Office board tutorial. Mudkip and Charmander reached the board with both tours recorded.
- [x] Check the Tiny Woods defeat separately. A Totodile team fainted on 2F, spoke to Butterfree again and rescued Caterpie on the retry.
- [x] Accept and activate both Tiny Woods jobs at the board. Rescue Nincada on 2F and Pidgey on 3F in one trip. Check that both jobs count, speak to Dugtrio in the yard, and enter Mt. Steel using keyboard controls.
- [x] Follow the same team's progression from Dugtrio to the first postgame morning through the game engine. Check the summit reload, credits save, reunion and one-time morning.
- [ ] Verify every intervening town walk and staged scene in one continuous keyboard run.

Run `CHROMIUM=/usr/bin/chromium node tests/browser/rescue-campaign.js` for the opening through the board. The driver reads the floor for navigation and uses keyboard inputs. It writes screenshots and serialized test saves under `RESCUE_OUT` (default `/tmp/rescue-campaign`). On defeat it stops after saving. Pass the resulting `defeat-0.json` or `defeat-1.json` path as the first argument to play the retry. The recorded run used checkpoint reloads, including a return to the cave entrance and a subsequent reload after defeat. No dungeon floors or story flags were granted.

### Continuation from the board

Run `node tests/browser/rescue-steel.js path/to/office.json` with the same Chromium settings for the board, yard and Mt. Steel. This route expects two rescue jobs at the top of the board for Tiny Woods 2F and 3F. It leaves other boards unchanged. Pass the resulting `defeat-2.json` to retry from base. The first browser attempt ended on 3F. A separate run from the earned 9F checkpoint (seed 1421468142) beat Skarmory with Water Gun and returned to base in Chromium. The objective now points to Dugtrio in the yard and separates the three jobs before Gengar from the two before Caterpie.

The [engine run](rescue-campaign-run.csv) starts at the earned Dugtrio checkpoint with Mudkip and Charmander at level 6. It follows the same floor planner as the browser, validates movement with RescueActions.step, resolves turns with Rescue.step and RescueScreen.event, takes generated board jobs and keeps losses and earned EXP. It calls town interactions directly and uses text mode for scenes. It does not validate town navigation, animation or input timing. No levels, items, recruits, story flags or dungeon floors were granted. The log counts movement, attack and wait decisions, including failed expeditions. The route uses little item management, so its defeat count is not an estimate of player difficulty.

After the partner move fix, Charmander learned Ember and Metal Claw. The team cleared Mt. Steel, Team Meanies, the fugitive route, both Chestnut deliveries and Magma Cavern before reaching Sky Tower. The final expedition used seed 3784399750. Reloading the earned 34F save and defeating Rayquaza produced one reunion. Reloading the credits save and dispatching the morning twice produced one postgame introduction. Chromium also replayed 34F from that summit checkpoint through the credits, reunion and END card. The first browser attempt exhausted Tackle and fell back to basic attacks. Switching to Mud-Slap instead won the fight. Continuing the in-game save started at the base with the postgame narration. The walk to Whiscash Pond unlocked Luminous Cave and returning to base unlocked team formation.

## Phase 2 progress

This pass covers the early campaign through Silent Chasm and the transition to the Hill of the Ancients. It also checks town and expedition saves separately. It does not establish an uninterrupted playthrough.

- **Story and rewards.** The stairs lead to ground scenes for the stranded Magnemite, Jumpluff and Xatu. The B24E scene extractor now handles sector selection (0x0C) in addition to 0x0D. This brings in the rescuers and Dugtrio at Mt. Steel, both Magnemite at the Friend Club, the next morning's visitors and Zapdos. The recruitment conversation after Diglett's rescue includes four questions on its longest branch. The boss test uses a prepared party at Skarmory, follows that branch in Chromium and verifies the payment and return to base.
- **Conversations.** The talk and talkp files supply four dungeon responses for 419 species or form IDs and ten partners. Non-partner recruits of the same species use the ordinary row. The [IQ notes](rescue-data-checklist.md#iq-skills-and-gummis) cover Friend Area feeding.
- **Town continuity.** The [continuity test](../tests/rescue-continuity-test.js) compares nine days with the same encounter history and board seed 98765. It checks both Kecleon merchants, an accepted request, daily board and mailbox state, full-box recovery, and repeated clears with and without reloads. The comparison is between two native runs. The market draws a separate seed each day.
- **Browser checks.** Prepared saves covered Luminous Cave evolution and reloading the new leader, plus overnight Pelipper delivery, a mixed mailbox, reading, storing, saving and reopening the newspaper archive.
- **Long trips.** The same test advances Buried Relic through 99 floors with two Rattata, saves the player seven times and checks a failed branch on floor 50. It uses direct floor transitions and does not simulate every battle.

Run `node tests/rescue-continuity-test.js`, `node tests/rescue-direction-test.js` and `node tests/browser/rescue-bosses.js 2`. The checklist below keeps broader comparisons open.

## Phase 3 progress

- The US B24E extraction now records 21 portrait anchors, 329 expressions for 73 species IDs and 893 message cues. The director uses the current speaker's species and the script's position and orientation. Dialogue without a matching visible speaker, cue or image keeps the text transcript. Cue counts describe the script data, not a visual check of every branch.
- The [Tiny Woods test](../tests/browser/rescue-caterpie.js) starts with a prepared Mudkip and Charmander team on seed 351, moves to B3F and approaches the stairs. Compare the first cry, the second line and the partner's entrance against the B24E B3F stair save. The scene uses the plain Tiny Woods tiles and places Caterpie's crying face at (56, 8) and Charmander's normal face at (184, 64). Browser text advances by page in the 240 × 192 host.
- Reduced motion processes the same ground cues without rendering the in-between frames. Damage appears for the full impact interval. The [accessibility test](../tests/browser/rescue-accessibility.js) exercises speaker changes, long words, mute and missing audio. The [sprite test](../tests/browser/rescue-sprites.js) rendered 419 species and form names and 116 effect atlases with sound disabled.
- The scene extractor check and ROM audit matched the supplied B24E file. The floor audit used preseed 1 across 1,491 floors. All 60 Rescue headless scripts and the game smoke test passed. Chromium checks used prepared saves for Caterpie, scene direction, camp refusal and retry, presentation, projectiles, sprites and accessibility. The camp check now reads the canvas transcript and selects Others, Quicksave or Give Up, then Give Up. The on-screen A and B buttons were exercised with pointer input. An uninterrupted campaign, physical gamepad checks, a visual comparison of every scene and playback with the optional soundtrack installed remain open.

## Phase 4 progress

This pass covers the Mt. Thunder rescue, Great Canyon and the fugitive journey through the confrontation at Mt. Freeze. The [scene sheet](rescue-scene-review.csv) records the individual checks. The B24E extractor now reads the initial expression on portrait placement as well as subsequent changes. It records 2,318 portrait cues across the game. Some cues have no matching visible actor or picture.

- At Mt. Thunder, scene 190/1 uses the summit arena from tileset 66 and the full message sequence starting at 0x23AC88. Shiftry enters after Zapdos flies off.
- At the Hill of the Ancients, the shared prompt at 0x23F478 precedes the two choices. Variable 57 selects separate partner and Xatu reactions. Both branches include Xatu’s cry and rejoin at the same cue.
- The yard conversation beginning at 0x1BB79C includes the two greetings and the two different responses to the hero’s doubts. The two silent answers in the square both go to label 35. The alternatives at 0x1BC89C both go to label 18. During the farewell, Pelipper’s two sets of signals turn the onlookers and advance the partner’s movement script.
- The Mt. Blaze scene includes the four cries and the partner’s reaction after takeoff. The Mt. Freeze confrontation follows the fight from 0x2582E8 to the whiteout before Ninetales interrupts.
- Run `node tests/rescue-direction-test.js` for both choices, movement, and transition checks. [The Chromium test](../tests/browser/rescue-thunder-trail.js) uses a prepared Mudkip team with a nicknamed Charmander. It advances intervening lines automatically, checks selected scenes with reduced motion and plays the Mt. Freeze confrontation at normal speed. This is a script comparison and targeted playback check. Continuous keyboard play and frame-by-frame comparison remain open.

## Phase 5 progress

This pass follows the rescue teams from the Pokémon Square crisis through the main story ending.

- In station 1/28, Gengar waits for Blastoise to get up. Cue 9 at 0x15C210 no longer advances his departure before his final warning.
- Magma Cavern uses arena 70. Groudon cries at 0x25EC28, then three flashes reveal Team ACT. Alakazam leads the retreat after the quake.
- Sky Tower uses arena 71. Station 209/1 plays before panorama 173/2. The shock waves, partner reactions and look upward precede the meteor reveal. Effects 111, 112, 307 and 308 carry the blast through the impact. Xatu cries at 0x222390 before answering the partner.
- Run `node tests/rescue-direction-test.js` to check the cues and partner variants. `node tests/browser/rescue-summit.js` plays selected sequences in Chromium with reduced motion and automatic dialogue advancement. This verifies playback independently of dungeon traversal.

## Phase 6 progress

The opening postgame sequence runs from the first morning after the credits to the Stormy Sea unlock.

- The yard exit at 0x1C841C sends both teammates, Caterpie and Metapod toward the square. At the pond, slots 4 and 6 are Alakazam and Whiscash. The group looks toward Luminous Cave before Alakazam explains evolution.
- Team formation reuses one visible partner across refusals and acceptance. Luminous Cave dialogue comes from the voice records at 0xDCA34 onward. The extra confirmation before consuming items remains in place.
- Whiscash hands over HM Dive between the waits around 0x17EA24. A full Toolbox sends it to storage. The scene does not award a second copy if one is already owned.
- Chromium runs of `tests/browser/rescue-sea-story.js` and `tests/browser/rescue-evolution.js` cover the morning, pond, team choices, Lombre's branches, Dive, and a separate solo evolution and reload. Both runs start from prepared saves.

## Phase 7 progress

- Stormy Sea B40F now hides Kyogre through the second roar. The reveal at 0x8C388 triggers the first of four blue flashes. Kyogre names itself later in the scene.
- The mailbox opens the Buried Relic special edition using Pokémon News issue 53. Reading it leads to Lombre and then Shiftry.
- The three guardians' alarms and the parts use centered dialogue. The pickups retain the waits at 0x8B012, 0x8B092 and 0x8B112. The Music Box reaction pauses within the page. With a full Toolbox, declining to leave the part reveals the exit so the player can free space and retry there, including after reload.
- The ordinary recruitment prompt uses the two lines at 0xF9FA8. The B37F Mew test covers declining, keeping the default name, entering a nickname and reloading. Recruitment returns the team home without granting a B99F clear.
- Chromium checks use prepared saves in `rescue-kyogre-scenes.js`, `rescue-relic-mail.js`, `rescue-relic-scenes.js` and `rescue-mew.js`. The continuous save check remains open.

## Phase 8 progress

- Solar Cave keeps Dive on B10F, Waterfall on B15F and Surf on B20F. The Ground command can retry a fixed pickup after freeing Toolbox space. The full message comes from 0xF8D48. The Surf regression covers a full Toolbox, reload, collection and the next morning with Southern Island already owned.
- The theft starts at the base and continues in Pokémon Square. Northern Range 25F uses the opening effect at 0x8AB44, the 24-frame camera move and Latios’s reaction at 0x8AB72. The shorter retry at 0x8ABD8 goes directly into dialogue. Both encounters retain the two flashes and the cartridge’s mid-page waits.
- Pitfall Valley B25F ends at stairs. Latias appears in the subsequent rescue scene (0x26A164). The reunion follows in Pokémon Square (0x175894). The first rescue no longer adds a generic clear message after the nickname prompts.
- Browser checks use prepared checkpoints. The Northern Range and Pitfall Valley runs cover the boss, both ground scenes, the Teleport Gem, the reunion, declining twice, accepting both recruits and nickname persistence. A continuous campaign remains open.

## Phase 9 progress

- The Legendary Island and Vortex Stone path leads to Silver Trench. Lugia remains hidden during the first two dialogue pages. The Meteor Cave encounter also hides Deoxys until its reveal. Both use the cartridge's page waits and a 16-frame camera return. The camera distance is adapted to the local battle layout.
- ROM references are 0x8BE3C and 0x8C0F4 for Lugia, 0x8C3E0 and 0x8C578 for Deoxys.
- Chromium runs from prepared B98F and B19F saves covered both reveals, battles, recruitment and return to base. Lugia's recruitment enabled the Meteor Cave report. Deoxys joined with Enclosed Island. A continuous campaign remains open.

## Phase 10 progress

- Fiery Field, Lightning Field, Northwind Field, Mt. Faraway and Western Cave now stage the correct opening during the staircase fade. The reveal follows the first named line for each script. Retries and rematches that introduce the boss immediately keep it visible.
- The B24E extractor preserves the original line breaks and mid-page waits across 13 encounter, retry and rematch scripts. The direction test compares each page with its normalized scene text.
- Chromium runs from prepared 29F, 39F and B98F saves covered the five first battles, Red Wing, Sunset Wing and Rainbow Wing awards, and the return to base. These checkpoints do not verify a continuous campaign.

## Phase 11 progress

- Whiscash Pond, the SOS at the Post Office and the Wish Stone reunion use the current leader. A browser run from a Western Cave rematch save followed the three meetings, clearing Tiny Woods between days, then read the request and checked the Wish Cave unlock.
- The extractor checks B24E's movement and delay instructions for Medicham (0x8CA2A) and Jirachi (0x8B470, 0x8B62E, 0x8BC3A). It preserves inline waits and line breaks for 15 scripts. The B20F rescue restores the original level and awards one Wish Stone. On B99F Jirachi stays hidden until the entrance effect and vanishes before the sleep effect.
- Browser tests use prepared saves at B19F and B98F with boosted temporary levels. The records suite checks all five wishes, repeat prevention, held and stored stones, and the retry when no Friend Area is available. The boss tests cover level reset and restoration, money, retained items, reload and Wish Stone delivery with a full Toolbox. Continuous dungeon traversal remains open.
- `rescue-jirachi.js` checks the B50F replacement stone, all five wishes, sleep without the stone, recruitment and the empty chamber on return. With the Squirtle checkpoint, seed 1 can end the battle on Jirachi’s turn. Seed 14 gives the leader the final hit so the test can exercise both responses to the invitation.

## Phase 12 progress

- The Gengar and Gardevoir sequence preserves B24E line breaks and pauses in 273 messages, plus pauses in three questions from the Judge. The direction tests compare the messages with the plain text and check the leader at each escort station. The dream names the original hero. Gengar thanks the current leader at the base.
- The browser route starts from a Jirachi recruitment save, reads the Post Office notice (0x18EC28), clears Tiny Woods twice with a visit to the Square between outings and accepts the first escort (0x1DBC70). Gengar is available outside the base for both escort requests.
- Prepared checkpoints at Mt. Freeze Peak 4F and Murky Cave B18F cover the 9-Tail Crest (0x2567B4), second request (0x1DC8B4), dais (0x26AC5C), trial (0x2169D0), verdict (0x26C2F4), Mobile Scarf (0x1DD47C) and invitation (0x178D58). Continuous traversal of both escorts remains open.

## Phase 13 progress

- Smeargle’s request at the Post Office (B24E 0x18D824), rescue on Howling Forest 15F (0x106898), return to base (0x1D5D8C) and team flag conversation (0x11F3DC) now retain the cartridge line breaks and inline pauses. The extractor keeps separate dialogue for each partner style. The objective follows an accepted request through recruitment, including a full Sky Blue Plains.
- Run `FOREST_SCENES=1 node tests/browser/rescue-postgame.js path/to/Gardevoir.json 53` to accept the request at the board, resume on 14F, rescue Smeargle and check the nickname after serialization. The scene suite covers the full-area branch, refusing the retry, returning after making room and revisiting the empty floor.
- `tests/browser/rescue-flag.js` follows the named recruit in Sky Blue Plains through both flag choices, the pending design, a reload, a Tiny Woods day change and another reload. The scene suite checks all 16 designs including wraparound.
- Additional browser checks use independent saves on the penultimate floor of each optional route. They grant the required Friend Areas and invitations and supply Waterfall for Waterfall Pond. The Fantasy Strait run ended without a clear on B30F with seed 1. Seed 2 reached the clear message and returned to base.

## Phase 14 progress

- Makuhita Dojo uses the three construction notices from B24E (message operands at 0x199574, 0x199584 and 0x199594). A board marks the interaction point before Makuhita arrives. The final opponent briefing (0x10672C) retains both centered lines, with the party facing north for ten frames before the message.
- The Dojo suite checks all 21 course briefings on their final floors and reloads each run. Chromium covers all three floors of Normal Maze, the Bonsly Doll and Ginseng ceremony, and the timeout return with inventory intact. Team mazes use separate 2F checkpoints. The records suite checks repeat reward prevention.
- A request accepted before Sky Tower no longer displaces the early postgame objectives. The Howling Forest reminder takes priority over optional rematches after Western Cave.

## Phase 15 progress – Rescue jobs

- A single allocation in Job List order now drives the Done flag, dungeon objectives and settlement. Two clients cannot claim the same berry, and a reward cannot satisfy another job from the same trip. Sticky copies stay in the Toolbox. The inactive job stays on the list.
- The missions suite covers 6,355 difficulty and point combinations. The Chromium jobs route checks activation, saving, suspending, deleting and departing. After deletion the cursor already points to the board.

## Phase 16 progress – Town schedules

- Both Kecleon shops and the Square visitor draw use separate parts of the saved day's random sequence. The initial seed varies by save. This is a project adaptation for consistent reloads. It preserves the existing stock tables, visitor eligibility, 1/256 chance and cooldown.
- The continuity suite compares both inventories, sold slots, job lists, mail and newspapers on each of nine days. The Square suite exercises both Munchlax visits and a missed visit.

## Phase 17 progress – Friend Areas

- Rebuilding the resident list after a leadership change or farewell preserves bystanders' positions, movement origins, headings and moods where the current tile remains safe. The resident test moves Magnemite before rebuilding.
- Permanent legendary releases use the second B24E warning from `area_releaseRare`. A Mew test cancels that warning, confirms membership after reloading, then releases Mew and checks that the departure persists. Protected story members remain protected.

## Phase 18 progress – Evolution and moves

- Check the Team summary, Friend Area Evolution option or Luminous Cave Information for each possible evolution's level, IQ, items, stat comparison and habitat checks. This preview is a game-specific convenience. It does not draw a Wurmple result or consume items. Unrelated evolutions no longer advance the job generator.
- The evolution suite retains the 1,104 B24E decision checks. Ginseng boosts follow a Pokémon through evolution, including a duplicate species key and a second evolution. Replacing a move clears its shortcut, PP and boost. Releasing a teammate clears its individual bonuses.

## Phase 19 progress – News and awards

- A legacy mailbox exceeding four slots now archives extra papers and preserves read status. Delivery fills gaps in numbered issues. Saves already at Lucario Rank recover a missing statue. The records and Chromium news checks include mixed mail, reading, archiving and reloading.
- Job and news rows reserve space for grades, statuses and page numbers. Information pages expose the visible lines to assistive technology as the player changes tabs or scrolls.

## Phase 20 progress – Postgame and long trips

- The first postgame morning, cave reveal and team formation end on their scripted dialogue. Removed the appended route hints. The credits checkpoint remains pending until the morning finishes. The story suite interrupts the scene and plays it again, then checks that a second call does not repeat it.
- The continuity suite covers all six 99-floor routes. Buried Relic uses seed 96124 with two Rattata and seven player saves. Silver Trench, Western Cave, Wish Cave, Joyous Tower and Purity Forest use seed 19000 plus the dungeon ID with reloads on floors 1, 20, 50, 98 and 99. Each branches to failure at 50. Checks include maximum savings, a full stored item stack, entry restrictions, level restoration and day counts. These tests advance floors directly and do not simulate 594 floors of combat.

## Phase 21 progress – Presentation and audio

- Chromium checks the move, team, IQ and ground menus including the accessible Stats text. The audio suite uses silent mocks to check cue selection, loop metadata, mute, late loads and repeated visits to an area with a missing track. The optional audio files were absent, so audible playback remains unverified.
- Rechecked the supplied B24E ROM with the audit, ROM, progression and item menu tools, and checked the projectile and scene exports. The scene check covers 684 events and 4,493 messages. Individual playback branches still need review.
- All 61 Rescue headless scripts passed, including the full 1,764-record layout trace. The Chromium routes were `rescue-jobs`, `rescue-news`, `rescue-residents`, `rescue-evolution`, `rescue-submenus` and `rescue-sea-story`. The last route starts with a prepared credits checkpoint, uses reduced motion and covers both Lombre choices through receiving Dive. A continuous keyboard run remains open.

## Phase 22 progress – Cutscene dialogue

- Rebuilt the staged dialogue from the supplied B24E image. The timing table now preserves line breaks and 864 inline waits across 3,245 entries in 273 groups. These counts cover the default ground dialogue. Partner-specific readings are stored separately. The extractor also checks the plain transcript so a wait cannot silently change a line.
- The team naming sequence resolves the selected name at playback. Repeated refusals keep their pauses. A wait after an overflow no longer replays earlier text windows. The direction test compares timed and plain dialogue for all ten partners, including the opening rescue and ending.
- Reproduce with `python3 tools/build-rescue-scenes.py /path/to/B24E.gba --check`, `node tests/rescue-direction-test.js` and `node tests/rescue-story-test.js`. The scene sheet tracks playback separately from transcript coverage. Chromium checked the Tiny Woods rescue through the pause in Butterfree’s thanks and the postgame route through Medicham and Dive.

## Phase 23 progress – Damage and recovery

- Restored B24E messages for poison, burns, trapping, curses, Leech Seed, nightmares, Perish Song, weather, defeat and revival. Each loss has a separate impact and HP value. The log uses the affected member’s nickname before a temporary recruit leaves. Defeat and revival appear in sequence without an extra confirmation window.
- `tests/rescue-actions-test.js` covers stacked damage, hail, defeat and Reviver Seeds. `tests/rescue-turn-order-test.js` checks damage callbacks without extra random draws. The AI test compares training levels 0, 3 and 12 against the displayed loss. The Chromium turn route checks regular attack, damage, defeat, EXP and poison text.

## Phase 24 progress – Playback and impacts

- Throw sprites wait for launch. Fainting fades start at impact and passive damage skips the attack pose. The browser uses a 17-tick fade, a presentation choice pending a frame comparison with hardware.
- The Chromium direction route checks dialogue branches and the projectile route checks targeting and partner throws. The panorama route samples nonblank frames with accelerated playback. These checks do not establish exact camera movement, animation timing or a continuous playthrough. Checklist items 27, 29 and 30 remain open.

## What passed on this checkout

| Check | Evidence and boundary |
|---|---|
| Dungeon footprint | 66 entrances across 72 sections, including 21 Dojo courses. At preseed 1 all 1,491 playable floors used the B24E generator and 118 had a nonzero weather parameter. The separate seed-1 digest test matched 1,764 layout records. These are distinct counts. At the audit baseline both checks used the interpreter. Both now pass with the native builder. |
| Entry rules | Compared 10 fields per section at 0x109D30, stride 16. All 72 playable sections matched for recruitment, rescue allowance, bag and party limits, level reset, money, leader switching, checkpoint, HM mask and turn limit. All 12 nonzero entrance masks matched. Enforcement and forced saving are separate issues. |
| Data and mechanics | 419 growth profiles at 100 levels, 56 quiz group assignments, 140 scoring vectors and 26 starter outcomes matched. Verified 413 move records and 240 item records on selected fields, 211 menu entries, 882 damage stage combinations, 410 move multiplier checks and 1,104 evolution decisions against stored reference cases. The neutral support probe hit zero explicit fallbacks. Conditional failures still need specific tests. |
| Projectiles and turns | The ROM checks matched three arc tables, curve directions, landing offsets, targeting data and power instructions. Projectile tests passed. The trace test matched 55 terrain, spawn, draw-order and final-state cases plus selected combat branches. |
| Story and records | Fresh scene extraction matched 684 event keys, 4,493 message entries, 188 sets, 3,247 staged entries and 462 voice groups. Story gates, jobs, evolution, retention, records, wishes and selected map/event tests passed. The story test forces eligible recruit rolls, fixes random draws, grants resources and shortens traversal. |
| Historical browser evidence | [Route notes](rescue-actions.md) document separate 99-floor Purity Forest and Joyous Tower clears, returned levels, Celebi and reloads. Other routes include prepared saves, accelerated movement, seeded fights and last-floor checks. The checkout contains 70 Rescue browser scripts. I did not rerun them or start a new campaign for this audit. |

## Prioritized checklist

**Gap** means a concrete implementation difference or missing path. **Verify** means the implementation exists or evidence is incomplete. **Choice** means a project adaptation needs an explicit decision. Each box states what would close it. P0 covers the stated architecture constraint and evidence needed for release. P1 covers mechanics, persistence and completion. P2 covers content and system parity. P3 covers presentation.

### P0 · Architecture and completion evidence

- [x] **01 · Remove runtime instruction execution.** Replaced the bounded interpreter with [native JavaScript generation](rescue-data-checklist.md#native-b24e-layouts-and-combat-traces). All 1,764 seed-1 layouts, the 55 selected cases and all 1,491 playable floors passed. A separate local compatibility sweep restored 257 expedition saves from 27 sections and compared player location, RNG state and regenerated floors after another save and reload. These saves are not distributed with the project.
- [ ] **02 · Verify · Complete one continuous clean-save campaign.** Use normal inputs and earned resources from quiz, Tiny Woods, team formation, early jobs, first bosses and Great Canyon through flight, camp, Ninetales, Uproar Forest, construction, Magma Cavern, Sky Tower, credits and the first postgame morning. No teleport, edited flags, injected gear, forced recruitment or skipped floors. Keep the seed, route, failed attempts, save points and first divergent action. Reload before and after the credits and confirm a single reunion and first morning.
- [ ] **03 · Verify · Continue the same save through postgame.** Track Stormy Sea → Buried Relic and Mew, Solar Cave → Northern Range → Pitfall Valley, birds → Legendary Island → Silver Trench → Meteor Cave, all three fields → Ho-Oh → Western Cave, Medicham → Jirachi, Gengar → Gardevoir, Smeargle, optional routes, invitations, all Dojo courses and the two 99-floor challenges. This is a coverage list, not a mandatory order. Confirm every available entrance, one-time reward, rematch and postgame return. Record mutually exclusive decisions on branches from naturally earned saves.
- [ ] **04 · Verify · Save reliability before migration.** Compare a continuous game with a reload at the same action boundary. Include active bosses, recruited duplicates, mid-floor loose items, held stacks, traps, purchases, escorts, weather, a rescue reward, a failed expedition and temporary level resets. Compare serialized party, board, random state, counters and next action. Repeat with legacy saves. Reject duplicated rewards, stranded actors and lost property.

### P1 · Gameplay and completion blockers

- [x] **05 · Speed Boost.** B24E 0x744DA increments the counter once per eligible update. At 250 it resets and requests duration 0x7F. The bonus survives reload and temporary modifiers, caps at four actions per normal turn and resets on floor change.
- [x] **06 · Run Away.** B24E 0x714D4 and 0x71572 use different bounds. A nonleader shows the cue at or below half HP rounded down and retreats strictly below it. The cue does not inflict Terrified. The AI checks movement restrictions and skips attacks and held-item use during retreat.
- [x] **07 · Lightningrod.** The last active holder takes priority (0x44A26). Electric moves check the holder’s relationship and two-turn invulnerability before Pass Scarf (0x53800). An interception displays the 0xFCCEC message and a miss. Tests cover damage, status, direct hits, multiple holders, removal, friendly holders and competing effects.
- [x] **08 · Dojo rules.** All 21 playable courses use the 0x109D30 table limits of three entrants, 20 Toolbox slots and 1,000 actions per floor. Ordinary recruitment is disabled. The separate check at 0x6F6A8 allows team-course bosses after unlocking leader changes, subject to normal Friend Area, team, proximity and rate checks. Failed training preserves money and inventory. Tests cover admission, wind, timeout, boss restrictions, both course groups and prizes.

**Verification for 05–08.** Run `node tests/rescue-abilities-test.js` and the ROM audit below. Chromium scripts in `tests/browser/` include `rescue-abilities.js` (controlled fight with the counter at 249), `rescue-dojo.js` (Normal Maze from course selection through all three floors, doll and Ginseng), and `rescue-dojo-timeout.js` (Team Shifty at 999 actions). The other courses have automated rules coverage. These scenarios do not establish continuous campaign parity.

- [x] **09 · HMs and gates.** The 12 entry masks now check the departing team’s moves, Toolbox and held HMs. Storage and benched holders count for duplicate Link Cable rewards only. Water-type checks remain independent. The eight HMs occupy ordinary slots, can be lost and recovered, and can be taught repeatedly outside dungeons. Old milestone-only saves receive the corresponding items once. See `tests/rescue-hm-test.js`, the B24E pairs at 0x108F42 and 0x108F4A, and the Solar Cave B10F recovery run.
- [x] **10 · Relic parts and Music Box.** Items 119–122 now use inventory and held slots. The three parts combine in the Toolbox. A part or Box qualifies its guardian for recruitment. Initial Mew generation uses a floor-entry snapshot for stable reloads. Subsequent spawns check current possession. Using the Box consumes it. Chromium covered Registeel, assembly and deliberate use. The browser still awards parts at floor completion with a full-bag choice, whereas the cartridge drops them on the floor.
- [x] **11 · Quicksave and required departure saves.** B24E entry byte +10 requires a save for Wish Cave, Buried Relic, Fiery Field, Northwind Field, Lightning Field, Joyous Tower and Mt. Faraway. START → Quicksave offers Quicksave and Give Up. Continue consumes a suspend once. The browser uses one local save slot and records a Rescue Team defeat if a mandatory departure or resumed run is abandoned. Completing the outing replaces that checkpoint. The host’s separate JSON export and import remain available. Run `node tests/rescue-quicksave-test.js` for all seven destinations and failed writes, and `node tests/browser/rescue-quicksave.js` for Buried Relic in Chromium.
- [x] **12 · Offline collection.** START → Records → Blue Rescue Team visitors opens after Sky Tower. The six names come from B24E at 0x10AD0C. This optional browser feature requires space in the corresponding owned Friend Area. Red encounter and wish rules remain intact. `tests/rescue-visitors-test.js` checks invitations and exercises leader changes and both log flags on a constructed 413-member roster, including save restoration. A full campaign collection run remains untested.
- [x] **13 · Recruitment and settlement.** The static B24E audit checks base rates, body sizes and Friend Areas for 416 records, all 100 level bonuses and the Friend Bow bonus. A sticky Bow grants no bonus. A full party still consumes a recruitment roll after the initial eligibility checks. Controlled Chromium fights repeated the same Rattata encounter with and without a sticky Bow. Headless tests cover Kecleon's 1/1000 boundary, first and repeat boss gates, Music Box floors, cutscenes, duplicate recruits, departures and settlement after reload. These checks use prepared states and do not constitute a full campaign replay.
- [x] **14 · Combat arithmetic and turn order.** Ordinary moves and thrown spikes share the B24E 48.16 calculation. The scheduler reads speed just before each actor, with per-action hunger, recovery and residual rolls. The static ROM audit checks 882 attack/defense combinations, 4,624 modifier and variance cases, 441 accuracy pairs and all 120 speed slots. Seeded tests cover the next random draw after linked attacks, armor, misses, redirection, self-hits, speed changes and KOs. Controlled Chromium runs covered a partner hit, a miss followed by Run Away, and Skarmory. The comparisons use ROM tables and reference arithmetic, not live ROM execution. These checks do not establish every combination of move effects or AI decisions. Existing saves with a training bonus retain that project-specific damage reduction.
- [x] **15 · Conditional moves and status families.** B24E checks cover the 105 Metronome entries, 75 Nature Power entries, selected status durations, Swallow amounts and move flags. In four prepared Thunderwave Cave encounters, Chromium confirmed adjacent reflection, Snatch stealing Reflect, a sleeping foe spending Sleep Talk PP and Bide returning 10 damage after taking 5. Headless tests cover status replacement and persistence, Bide across reload, Snore priority, Mimic exclusions, screens, ability changes, Synchronize, recoil, charging, forced movement, multiple targets and linked PP exhaustion. These are representative cases. Combinations of nested called moves, unusual terrain and simultaneous reactions have not been exhaustively compared.
- [x] **16 · AI, IQ and projectile edge cases.** The static B24E audit compares 23 IQ thresholds and groups, 105 held-item targeting masks and Exp. Go-Getter weights across 839 spawn tables. The cartridge assigns increasing odd weights in descending EXP order (0x6AE14–0x6AE98), then keeps the largest weight for regular attacks (0x7C966–0x7C99E). This can favor a lower-EXP species despite the description. The comparison includes distinct Meteor Cave forms. In prepared Tiny Woods turns, Chromium checked a reflected Stick, an arcing throw, a partner throw and Squirtle choosing between Pidgey and Sunkern with and without invisibility, Goggle Specs and Eyedrops. Headless tests cover tactic and IQ conflicts, ties from facing, followers at bends, speed changes, invisible targets, Decoy ownership, self-KOs, repeat reflections, piercing, curves and blocked landing squares. The throw replay compares the report, board, inventory, hunger, random draws and next roll across a reload with Item Catcher on and off. These are selected gameplay traces, not an exhaustive comparison of every action with a running cartridge.
- [x] **17 · Items, shops and failure.** The [item checks](rescue-data-checklist.md#dungeon-item-checks) cover the 240 B24E records, Warp Scarf counters, Pass Scarf cost, Joy Ribbon, storage, sticky copies, held stacks, throws, revival and defeat. Prepared Chromium turns used Orbs from three sources, triggered Warp Scarf while waiting and settled a 25 Poké Kecleon bill. The reload tests cover an unpaid bill, insufficient funds, returning goods and theft. These samples leave destination selection, contact battles and some item combinations open.
- [x] **18 · Terrain and encounters.** The B24E audit checks 424 movement records, 148 trap tables, explosion footprints and damage, weather priority, spawn intervals, population thresholds and special encounter data. The layout tests compare 1,764 seeded records and 55 detailed traces. Route tests check 1,491 floors across 66 routes. The regression suite also covers buried loot, locked rooms, shops, boss escorts, escape and exit rules, revisits and Meteor Cave mirages. [Prepared Chromium scenarios](../tests/browser/rescue-terrain.js) exercise turn 36, rain and dry explosions, Silver Trench 15F and Meteor Cave. These checks sample live encounters. Exact random draw order across all possible playthroughs remains unverified.

### P2 · Progression, dialogue and menus

- [x] **19 · Campaign triggers.** The quiz redraw loop, alien follow-up, cyclic tie scan, ordered partner lists, six CLEAR_COUNT gates and five next-day transitions have [ROM checks](../tools/check-rescue-progression.js). Regression coverage includes declined choices, excess job credit, repeat losses across reloads, camp detours, morning priority, returning visitors, rematches and empty boss rooms. Prepared Chromium tests covered quiz through Tiny Woods, six early dungeon losses and retries, and the Mankey, Groudon and Rayquaza encounters. The optional starter override remains available.
  - **Starting level confirmed.** Both team members are created at level 1. Before the opening Tiny Woods team is copied into the dungeon, the one-time routine at B24E file offset 0x43FD0 applies levels 2 through 5. The browser starts them at the resulting level 5. See [opening evidence](rescue-single-player.md#cartridge-evidence).
- [x] **20 · Postgame progression.** The [cartridge audit](../tools/audit-rescue-rom.js) checks the three next-day script branches, Friend Area gates, HM requirements, legendary checks and four scripted joining records. [Gate tests](../tests/rescue-postgame-gates-test.js) remove individual prerequisites, fail outings and reload before acknowledging events. The story, scenes, records, Dojo and HM suites also cover the Dive handoff, five wishes, escorts, late invitations, flag changes, trophy rewards and revisits. [Chromium scenarios](../tests/browser/rescue-postgame-gates.js) cover three competing mornings and Gardevoir's invitation. These are prepared scenarios. The continuous campaign and postgame runs remain separate checks.
- [x] **21 · Dungeon information menus.** The [ROM audit](../tools/audit-rescue-rom.js) checks seven Red hint titles, the five non-control descriptions, six settings rows, recruitment tabs, story labels and the 20-entry log with eight visible rows. [Chromium](../tests/browser/rescue-information.js) exercises the keyboard shortcut, scrolling, nested navigation and option changes without advancing the simulation. [Regression tests](../tests/rescue-interface-test.js) cover log ordering, pickups and floor events, settings persistence and recruitment. See [controls and limitations](rescue-records.md#dungeon-information).
- [ ] **22 · Verify · Jobs, mail and economy.** Match board and mail generation across a sequence of days with the same encounter history. Include simultaneous escort, delivery and rescue, client positions, cancellations, filled mailbox, two rewards in one trip, duplicate prizes, all ranks and one-time payments. Check stored versus held copies and overflow before migration.
- [ ] **23 · Verify · Town services and schedules.** Test an uninterrupted day across Square, pond, Post Office, Dojo, base and Friend Areas. Compare daily visitor selection, competing story events, Munchlax variants, cooldowns, merchant stock tiers, buyback and sold slots. Exercise both Kecleons, bank, storage, Friend Club, Link Shop and Dojo through cancellation, insufficient funds, full capacity, reload and the next day. Shop and town random streams are project-specific.
- [ ] **24 · Gap · Friend Area interactions.** `game/rescue-dialogue.js` supplies original grouped lines as well as a generic voice. Check the remaining menu quips against any additional sources. Check resident placement, map navigation, leadership, farewell, duplicate names, IQ star boundaries and Gummi stat probabilities in and out of dungeons.
- [ ] **25 · Verify · Evolution and team management.** Existing evolution results cover 1,104 reference decisions with habitat inputs held constant. Verify natural cave unlock, capacity refusals, item consumption, split evolutions, Wurmple randomness, Nincada and Shedinja, Tyrogue stat comparisons, IQ thresholds, move history, switched leaders, protected recruits and persistence in the new area.
- [ ] **26 · Verify · News, awards and log.** Trace numbered and special issues with simultaneous job mail and full-box days. Verify newspaper recovery, the figures, Bonsly Doll, Lucario monument, base upgrades and every Adventure Log counter including moves, species, leaders, thefts, rescues and evolutions. Compare legacy and clean saves. Distinguish achievements requiring version unlocks from arithmetic defects.
- [ ] **27 · Gap · Scene review.** Use [the scene review sheet](rescue-scene-review.csv). For each key, locate the trigger, speaker, branch and actual playback handler. Check story and town scripts, incidentals, failures, rematches, first postgame morning and missing transitions. Prioritize entries with inferred speakers or narration. Track alternate staging explicitly. Verify end credits, reunion and replay independently. The director handles a subset of the cartridge's commands.
- [ ] **28 · Verify · Long-trip durability.** Recheck 99-floor runs after generator or save changes. Include recruited allies, failed attempts, loaded midpoints, inventory restoration and exit rewards. Extend coverage beyond previously sampled final floors on optional routes. Exercise repeated saves near storage limits and confirm cancellation never corrupts the host save.

### P3 · Presentation and final release checks

- [ ] **29 · Gap · Blocking and transitions.** Match actor entrances, facing, camera travel, reactions, palette cycles, pauses, portraits and scene exits. Replace shared visitor positions and automatic group framing where a script gives explicit coordinates. Prioritize the opening, fugitive camps, legendary introductions, farewell and reunion. Check four-direction follower substitutions against the intended pose.
- [ ] **30 · Verify · Battle presentation.** Review projectile flight speed, faint timing, damage text, status icon rotation, ally rings, overlays, minimap, fixed-room borders and camera behavior. Check 160-line source effects in the 192-line browser view, reduced motion and animation skipping. Test every species/form reference and ground-only asset fallback.
- [ ] **31 · Choice · Controls and accessibility.** Confirm intended differences in keyboard shortcuts, viewport, team previews and menu geometry. Exercise touch, keyboard, gamepad where supported, names at width limits, text overflow, cancellation and input during transitions. Preserve accessible transcripts.
- [ ] **32 · Verify · Audio integration.** Music lookups and song headers matched. The optional local playback pack was absent at `assets/audio/rescue` in this checkout. No audio playback was verified. Check the existing authorized installation for cue selection, transitions, looping, effects, muting and missing-file fallback. Keep audio files out of Git.
- [ ] **33 · Verify · Release gate.** Run all Rescue headless scripts, smoke and applicable Chromium scripts after implementation. Record input save provenance, randomized seeds, assist levels, skipped checks and first mismatches. Rerun the clean route and legacy migration suite on the release build. Update old documentation only after evidence is attached.

## Reading the scene sheet

The sheet is a union of message and staging keys. Of 683 keys, 236 have equal entry counts, 28 have differing counts, 417 have messages without a same-key beat track and two have tracks under a key without a same-key message group. Menus, short notices, dungeon-specific handlers and reused tracks legitimately produce mismatches. The counts cannot be subtracted to infer missing dialogue. Equal counts do not prove correct timing. The 681 extracted events are selected runs, not a complete census of every event in B24E. Use the last column for a test or review reference. Regenerate into a separate file to preserve notes.

## Evidence and reproduction

The audit used static ROM reads, generated data, browser source, existing route notes and targeted headless checks. The local pmd-red reference source informed control flow for abilities, HM gates, relics and menus. Text offsets establish names or prompts. They do not independently establish algorithms. The existing layout checks executed the project's bounded floor routine. No full GBA game or external emulator was launched. The audit did not perform a live cartridge comparison, continuous browser playthrough or a fresh run of every regression.

Run from the project root with `ROM` pointing at the unpacked B24E image and the repository test harness configured. These six ROM checks and eight targeted test scripts passed. The new report is diagnostic. Its lack of an error does not mean all gaps are closed.

```sh
node tools/audit-rescue-rom.js "$ROM"
node tools/check-rescue-rom.js "$ROM"
node tools/check-rescue-progression.js "$ROM"
node tools/check-rescue-item-menu.js "$ROM"
node tools/build-rescue-projectiles.js "$ROM" --check
python3 tools/build-rescue-scenes.py "$ROM" --check
node tools/report-rescue-coverage.js "$ROM"
node tools/report-rescue-coverage.js "$ROM" --scenes > /tmp/rescue-scene-review.csv
for test in rom-trace verified story projectiles records missions evolution retention
do
  RESCUE_FULL_TRACE=1 node "tests/rescue-$test-test.js" || exit 1
done
```

Useful references include [story branches](rescue-story-audit.md), [inventory](rescue-inventory.md), [missions](rescue-missions.md), [evolution](rescue-evolution.md), [floor effects](rescue-floor-effects.md), [records](rescue-records.md) and [data provenance](rescue-data-checklist.md). Resolve disagreements against current code and B24E. The earlier reports have different baselines.

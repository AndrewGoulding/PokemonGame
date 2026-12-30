# Step 8 · Red Rescue Team story audit

The reference is the supplied US/Australia B24E image with SHA-256 `ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68`. The game uses generated data directly in the browser. The ROM stays outside Git.

## Campaign coverage

| Sequence | Changes and checks |
| --- | --- |
| Awakening, Tiny Woods, Thunderwave Cave | The partner finds the hero, Butterfree thanks the team, the two form and name their team, receive the starter set and read the rescue letter. The first two rescues award the ROM berries and Reviver Seed. |
| Mt. Steel to Mt. Thunder | Dugtrio requests help. Magnemite carries Diglett across the gap. On new runs Magnemite waits for the Power Plant conversation at Wigglytuff's. Earlier saves keep their recruit. Team Meanies, Metapod, Jumpluff, Shiftry and Team ACT have additional scenes. |
| Great Canyon through Mt. Freeze | Xatu, Whiscash's legend, the dreams, the accusation, Pelipper's farewell, pursuit, Moltres, Articuno, Absol, the confrontation with Ninetales and the news clearing the team play in sequence. The detours and return to base use the existing camp rules. |
| Uproar Forest to Sky Tower | Added the Chestnut bargaining and construction scenes, volunteer teams, Gardevoir's explanation, Groudon, the falling star, Teleport Gem, Rayquaza, Gengar's intervention, farewell and the partner's reaction. Records replays the ending without paying rewards. |
| Evolution and team management | Whiscash explains Snubbull's change. The partner introduces changing leaders. The browser game's existing team menus remain available. |
| Stormy Sea, Buried Relic, Solar Cave | Follow Medicham to Lombre and Whiscash. After Kyogre, read the news, hear Lombre's rumor and ask Shiftry for directions. The three guardians announce their encounters before the part drops. |
| Northern Range through Meteor Cave | The theft, Latios's explanation, the siblings' reunion, the three birds, Vortex Stone and Blastoise's report use cartridge messages. Existing Surf, Southern Island, recruitment and party checks apply. |
| Fiery Field through Western Cave | Spinda's request leads back to Xatu. Entei, Raikou and Suicune transform the wing in sequence. The three transformations persist as story milestones. Ho-Oh recruitment opens the Western Cave report. |
| Wish Cave and Murky Cave | The pond visitors discuss their plan before Ekans returns alone. Rescue Medicham at B20F, check the bulletin board, then speak to Medicham or Ekans in the Square the following day. Gengar appears another day later. Gengar occupies a guest slot on Mt. Freeze and again after his second request. The judge asks about Gengar's motives. The team receives a Mobile Scarf and can invite Gardevoir in the Square. Declining leaves the invitation available. |
| Other destinations | Smeargle explains the paw print custom. Purity Forest 99F offers Celebi, confirms a refusal and permits reconsideration. A refusal clears the dungeon and preserves the invitation for a later trip. Recruitment leaves an empty clearing on return. Existing optional Friend Area, HM, postgame, training and single-player invitation gates remain in the dungeon list. |

## Scene playback and clocks

The B24E extractor binds 2,883 of 3,747 selected message entries across 170 ground scene setups. It reads the partner table at 0xB6994 and 371 ground speech groups. Squirtle and Totodile use style 1, Chikorita and Torchic use style 3, and other partners use the default style 2. The player can refuse the team invitation and reconsider, tickle Xatu or suggest attacking him, and choose whom to ask about Gengar. The judge's 12 prompts, answer labels, jumps and retries come from the script beginning at 0x2169C4.

The six CLEAR_COUNT comparisons in the generator control the waits for Dugtrio (2), Team Meanies (3 after Wigglytuff), Caterpie (another 2), the Mankey job (3), the rescue party meeting (4) and the underground rescue (another 2). Excess requests cannot skip the next stage. The five next-day transitions for the pond and Gengar use the end of an expedition, including a return without a completed request. Existing Escort saves retain their progress.

The stage map importer reads ground map and file tables at 0x11BAF4 and 0x1188F0, then decodes palettes, tiles, chunks and XOR-compressed map rows from the ground archive. It generates 45 map backgrounds, including six with animated tiles. Two more locations use the existing hero-specific base art. The director steps through supported actions at approximately 59.73 frames per second and pauses for player input.

### Early dungeon entrances

- A defeat in Tiny Woods before the first clear plays Butterfree’s forest conversation (178/2). The browser retains its loss summary and lets the player choose when to depart again.
- The first departures for Thunderwave Cave, Mt. Steel, Sinister Woods, Silent Chasm, Mt. Thunder and Great Canyon use ground groups 180/1, 182/1, 184/1, 186/1, 188/1 and 191/1. The first Magnemite rescue also uses group 181/1. Floor hints use the campaign floor counts. Some retry messages reuse earlier strings.
- After a first-story defeat, the partner greets the hero at the base. The B24E dispatcher at `0x19BC38` sends Thunderwave Cave, Mt. Steel, Sinister Woods, Silent Chasm, Mt. Thunder and Great Canyon to groups 101/21, 27, 33, 38, 42 and 44 respectively. Mt. Thunder Peak shares the Mt. Thunder return. The first two scenes start the partner 96 pixels south of the final position. The browser keeps its inventory loss summary and skips these story conversations on revisits after a clear.
- `tests/browser/rescue-early-retries.js` uses a prepared party, advances progress between chapters and sets HP and hunger one turn before a defeat. It uses keyboard controls for departure, the final turn, dialogue and retry. It checks the scene sequence with sound off and reduced motion. The separate scene tests cover the upper section of Mt. Thunder and cleared dungeons.
- Starting a trip records its entrance independently of boss encounters. Returning before a clear uses group 2 where available. Silent Chasm skips its briefing on retries. Completed dungeons skip these scenes. An older save without an entrance flag may play the first briefing once on an uncleared dungeon.
- Silent Chasm offers the two answers at 0x236214 and 0x236224. Both paths rejoin at label 16 and give the B9F hint. The browser test uses a pre-departure save to try both answers through the destination menu and enter B1F. The cliff uses a static approximation of the mist blend. Exact timing and actor visibility during transitions remain unverified.

### Fugitive camps and retries

The Lapis Cave arrival starts at operand 0x2431D8 after the departure cards. The chase through the cave exit uses map 194 before the team hides at Mt. Blaze. The Frosty Forest entrance follows the snow journey. The approach to Ninetales includes the confrontation on map 203 group 2 before group 3, followed by five return cards starting at 0x25949C.

| Camp | Readiness operand | Main route | Side route | Failed main route groups | Side route return / failure |
| --- | --- | --- | --- | --- | --- |
| 193 | 0x2440E4 | Lapis Cave | Rock Path | 193/2 | 193/4, 193/5 |
| 195 | 0x246C3C | Mt. Blaze | Rock Path | 195/3, 196/1 | 195/4, 195/5 |
| 198 | 0x24C840 | Frosty Forest | Snow Path | 198/3–4, 199/1–2 | 198/5, 198/6 |
| 201 | 0x25397C | Mt. Freeze | Snow Path | 201/3, 202/1 | 201/4, 201/5 |

The camp uses the first uncleared main route. A detour can be repeated without advancing the route. The browser chooses the retry script using the last dungeon section and the existing Articuno encounter flag. It keeps its camp, loss summary and restart rules. The ROM dialogue and group assignments were checked directly. Exact checkpoint behavior, transitions and actor timing still need comparison.

The checkpoint masks on maps 196, 199 and 202 use the corresponding section’s first-floor tileset (46, 36 and 47). The importer draws the eight-neighbour wall and floor variants from the extracted dungeon cells. Maps 197, 200 and 203 use the summit arenas (67, 68 and 69), cropped to the ground scene dimensions. Crop alignment and tile variation are browser approximations. Run `node tools/build-rescue-cells.js /path/to/B24E.gba` before rebuilding the stage maps if the extracted cells are missing.

### Uproar Forest, Magma Cavern and Sky Tower

Wynaut and Wobbuffet visit the team at the base (101/74, first operand 0x1CA724) when the job becomes available. Saves already at the board can see the visit on acceptance. Group 4/3 ends with the two Uproar Forest opening messages at 0x18CF5C and 0x18CF8C. No separate forest entrance or failure conversation was identified. A defeat before B10F preserves the normal Mankey introduction. After meeting the gang, the next encounter uses the shorter script at 0x103DA4 with shared messages. The mandatory team members use the shared dungeon faint message at 0xF9CF4.

| Trip | First departure | Defeat on main floors | Defeat in final section | Repeat departure |
| --- | --- | --- | --- | --- |
| Magma Cavern | 101/62 then 204/1 | 101/63 | 205/1 (Pit) | 204/2 |
| Sky Tower | 171/4, 207/1, 172/1, 207/2 | 101/67 | 208/1 (Summit) | 207/3 |

The tower panorama follows the landing and the partner's request to look up. A return skips the farewell and panorama. The saved departure flags are independent of reaching Groudon or Rayquaza. Clearing the dungeon suppresses the story entrances and setbacks. The browser retains its loss summary and restarts from the first floor. The Pit and Summit scenes use the checkpoint masks with tilesets 48 and 35. Tile variation and timing are approximations.

### Additional B24E scene and branch checks

- Narration cards use command 0x39 and the preceding 0xDB wait where present. They cover waking up, the flight north, returning to the Square, construction, the ending and the first postgame morning. Players still advance text manually.
- The director reads the two menu labels from 0xD9 operands. The accusation, Caterpie’s encouragement and the conversation before Mt. Freeze have choices that rejoin the same conversation. Saying no to rescuing Alakazam, the Mankey deal, changing leaders or either Gengar escort leads to a response and another prompt. Medicham reacts differently to each answer about Gengar.
- Uproar Forest B9F uses the existing floor loot table. Collect the Chestnut and speak to Mankey. Command 0x41 at 0x1D2B5C takes item 104. Command 0xB8 at 0x1D2B6C checks for two deliveries. Refusing the handover plays the attack and defeat sequence and exits at 0x1D286C. Only the Give branch at 0x1D287C spends a Chestnut. One delivery persists across saves. Older saves with the Chestnuts flag retain credit for both.
- Sky Tower uses the active party before leaving the dungeon for the one or two additional teammate responses. The ending includes the celebration, farewell, spirit, the gathered Pokémon’s reactions and the wish to return. Records replay uses the core pair and skips the save prompt and first morning.
- After the credits, B01P01A group 68 stages a silent reunion outside the rescue base. The B24E station at 0x1C6444 coordinates the camera (0x1C6520), hero (0x1C65E0), partner (0x1C68E0) and crowd. The controller at 0x1C7CB0 plays seven effects from AX files 39 and 43. The hero waits for the light to clear before approaching the partner. Map 177 then shows END. The browser approximates the transition with a black fade. Actor timing, blending and audio synchronization remain unverified.
- The B24E epilogue contains five narration cards followed by a save question at operand 0x22C00C. Options at 0x22C01C and 0x22C02C branch to the save command at 0x22C050 or skip it. On a first clear, the browser uses the normal save slot. Continuing that save starts the morning narration at 0x1EC2E8. Both answers also allow immediate play. The credits use a page viewer.
- On the first postgame morning Caterpie and Metapod visit the base to report Snubbull’s change (101/69, operands 0x1C8208–0x1C8408). After the evolution scene at Whiscash Pond the partner stops the leader (101/71, 0x1C8A38) before explaining team formation (101/72). The refusal at 0x1C906C repeats the question and preserves the partner’s speech style.

### Stormy Sea

Medicham’s conversation starts at 0x1D8308. Lombre asks whether to explain what happened at sea at 0x16BD40. The No branch (label 3) ends with a refusal and leaves the same conversation available. Only Yes (label 2) sets variable 57 at 0x16BDC4, prompting the player to ask Whiscash. The browser models this state with the Lombre story flag. Medicham and Lombre still share the Square visitor interaction in the browser.

Whiscash grants item 231 (HM Dive) at 0x17EA24. The access notice and warning at 0x17EAE0 and 0x17EB20 are followed by a browser reminder that the team carries Dive permanently. The player appears opposite the speaker in these walk-up conversations. The browser positions the active leader relative to the NPC because the leader is absent from the station's actor list.

The B40F script at 0x8C224 uses seven records, starting with the roar at 0x106080. Species 427 speaks before Kyogre identifies itself. The browser preserves the page breaks and approximates the three palette effects at 0x8C2D4 with blue and cyan overlays. The empty room branch at 0x8C1EE returns the team to base after the two message pages. No second trip to the stairs is needed.

### Buried Relic

The mailbox displays the extra edition (0x19C4B4–0x19C524) over the current yard. Lombre and Shiftry share an interaction point beside Butterfree in the browser. Their conversations use their respective positions in Square group 50.

The B24E floor rows switch from tileset 25 to 37 on B21F and to 17 on B51F. Rooms 17, 18 and 19 hold the three guardians. The team faces north during the four alarm pages. Each part has two message records in the range 0x10504C–0x105250. Four pointers from 0x10531C to 0x105434 supply the eight assembly pages. The browser animates the three item sprites converging during the second 60-frame pause. The sprite path is an approximation. Reduced motion skips the color changes, animation and delays.

The browser tracks the parts and Music Box as permanent quest flags. Loss, storage, use and disposal of the cartridge’s physical items remain unimplemented.

Mew’s level 40 wild rows cover B36F through B98F. The item check at 0x665F2 passes item 122 to the inventory check. After recruitment the species comparison at 0x6FCDC leads to exit flag 1 and reason 3. The browser uses a successful early return, keeps recruits and leaves B99F completion separate. The ROM audit verifies the exit writes. It does not establish all downstream reward or completion flags.

### Solar Cave and the Eon siblings

B24E assigns Solar Cave tilesets 31, 4 and 61, changing on B7F and B13F. Fixed rooms 51 and 52 contain Key doors and item actions 72 and 73 for Dive and Waterfall. Room 53 has action 71 for Surf across water. The browser uses the corridor message at 0xFDDB0 and the pickup messages at 0xF8FB0 and 0xF8FC8. A team that already has Dive receives a Link Cable on B10F. The game shows the corresponding item sprite on the floor and during pickup. HMs remain permanent unlocks, so the Toolbox message is reserved for the cable.

After buying Southern Island, speak to the visitors beside Butterfree. Spinda can appear before Kecleon. The browser allows concurrent visitors to be approached individually. Speaking to Kecleon starts the night sighting and the Square scene together. The night tint approximates the lighting. The fast flyby at 0x1DA8CC and 0x1DA8EC triggers the trail effect. The hero and partner approach the shop together in group 47. The theft report at 0x171DC4 opens Northern Range.

Northern Range 25F uses room 16 and tileset 75. The first and retry tables at 0x8ABCC and 0x8AC30 share their last two lines. The browser approximates the white palette effect at 0x8AC50. Returning after the first clear plays the two empty-room pages and sends the team home. On the first victory the injured Latios asks to be released (217/1, 0x269954–0x2699C4). The leader moves to him before the scene at 0x173410 in Pokémon Square explains the meteorite, stolen TMs and Teleport Gem.

On the first Pitfall Valley rescue, Latias speaks from the darkness before the leader approaches her (218/1, 0x26A164–0x26A234). Three controllers at 0x269E78, 0x269F38 and 0x26A028 run the Gem effects and signal both actors to leave. The white fade leads into the reunion at 0x175894. The three invitation tables begin at operands 0x175D94, 0x175ED4 and 0x1761B4. Repeated refusals return to reconsideration. Latios joins at level 30 and Latias at level 28. Later visits end at stairs.

### The three birds and Silver Trench

After the main story, return to Mt. Thunder Peak, Mt. Blaze Peak and Frosty Grotto. The rematch scripts start at 0x101948, 0x102338 and 0x102990. The B24E species records give each bird a base recruitment rate of 300 per thousand and a body size of four. The first bird makes Legendary Island available as a Friend Area. It does not award the Vortex Stone.

After Stormy Sea and Pitfall Valley, recruiting all three birds unlocks Alakazam’s briefing in Pokémon Square. Visit Legendary Island from the west side of the base for the meeting at 0x20D658. The Square visitor also remains available as a shortcut. The meeting awards the Vortex Stone and opens Silver Trench. Take a Water-type Pokémon in the first three departure slots. The team also needs Dive, which the browser tracks as a permanent unlock.

Silver Trench uses tilesets 0, 49 and 54 from B1F, B16F and B70F. B15F, B35F, B55F and B75F each consist of one Monster House. Lugia’s B99F arena uses fixed room 21 and tileset 73. The HP setup at 0x8BF60 sets 800 HP. Recruiting Lugia opens the meteor report in the Square.

The rematch arrivals at 0x87704, 0x87D30 and 0x88484 lower the birds five pixels per frame from heights of 200, 200 and 250. The challenge pages follow the cartridge breaks. The visitor turns during Alakazam’s briefing (0x16C958). At Legendary Island, controller 0x20E14C plays tracks 4, 5 and 6 of effect file 41, clearing the stone when the leader approaches. Lugia’s action 13 runs for 43 frames before the final challenge. Palette washes and their timing are approximations. Reduced motion skips dungeon flashes and drops.

Once each guardian has joined, visiting its empty room plays two pages and returns the team to base. Mt. Blaze uses the shared empty-room record at 0x100D48, while Mt. Thunder uses 0x101A44.

### Meteor Cave

After recruiting Lugia, speak to Blastoise beside Butterfree in the Square. The browser uses this visitor to trigger the base scene (101/81). The partner greets Xatu at 0x1D8844 and reacts to his shopping plans before Blastoise walks in. Partner dialogue follows the three speech styles, including the joke at 0x1D8F78. The two cries release Xatu’s pose changes at 0x1D89A8 and 0x1D8CF8.

The restriction row at 0x109E80 permits a solo leader and three bag slots. All 20 floors use tileset 28. The defeat handler at 0x6938A checks species 417 through 419 and sets the flag at dungeon offset 0x37FE. The stairs action at 0x73046 checks that flag. The browser derives the same gate from the surviving mirage on the saved board.

B20F uses fixed room 23 and the real Deoxys (414). The HP setup at 0x8C5AE supplies 950 HP. Its base recruitment rate is −100 per thousand. Recruitment grants Enclosed Island. A clear without recruitment allows a rematch. The script at 0x8C43C displays two anonymous pages, then reveals Deoxys and uses five named pages. The three red and yellow pulses follow the frame counts in 0x8C4C4. Browser transparency approximates the palette changes. Revisits after recruitment use the two pages at 0x103E40 and return directly to base.

The Clear Wing and Great Canyon lead to Fiery Field independently of Meteor Cave. Great Canyon uses tileset 44 throughout the 12 floors.

### The Rainbow Wing

Spinda’s visit starts with six pages in Pokémon Square (0x16CFC8). Bellsprout and Makuhita notice Spinda, the camera follows the stagger and the party moves to help. The visit continues inside the base. Great Canyon’s 21-page Xatu scene (0x23E3F8) includes the greeting and pauses before the vision.

With Surf and Xatu’s directions, take the Clear Wing to Entei. The three fields end on 30F in fixed rooms 12, 13 and 14. Their victory scripts at 0x264B14, 0x265930 and 0x2667B0 transform the Clear Wing into the Red Wing, Sunset Wing and Rainbow Wing. The rescue team retains the milestones on reload. The leader carries the wing in all three scenes.

The challenges preserve the anonymous speaker and page boundaries until each guardian reveals itself. Suicune and Ho-Oh descend using the height and deceleration from the ROM. The field scenes play both lines of each beast’s defeat, its charge, the burst at the Wing, the flash and the pickup. Tracks 7–10 in effect archive 1 use the shared actor palette. The screen washes, timing of sound-dependent waits and placement of terrain along the edges are approximations.

Fiery Field uses tileset 59 and Lightning Field uses 29. Northwind Field changes from 36 to 9 at 20F. Mt. Faraway uses 24, 19, 15, 18 and 72 beginning on floors 1, 10, 21, 30 and 40. The summit uses fixed room 15. A first victory unlocks Spinda’s farewell. On a rematch, recruiting Ho-Oh requires Rainbow Peak and room for a four-star Pokémon. The three beasts live in Sacred Field.

Spinda’s script at 0x16D9AC checks ground switch 0x23 twice. At 0xA1B36 the game checks the leader against species 275 and returns 2 at 0xA203C for Ho-Oh. That branch includes Spinda recognizing Ho-Oh, fainting, recovering and saying goodbye. Both variants share the same completion flag. The staged conversation places the leader below Spinda, with extra room for Ho-Oh’s wings, and follows the common departure at 0x16DDB0. The leader steps aside and turns to watch Spinda leave.

### Western Cave

After recruiting Ho-Oh, talk to Charizard beside Butterfree in Pokémon Square. The report uses the ground script at `0x16EAB4`. Wynaut’s question at `0x16EDD8` references an earlier string. The menu at `0x16F018` offers Rayquaza, Groudon and the player. Switch 57 selects the crowd’s reactions. All three answers lead to Charizard and Blastoise returning injured, then Bellsprout running for help. Entry requires Surf. The 99 floor records use tileset 27 on B1F–B27F, 23 on B28F–B39F and 38 from B40F. B59F uses fixed room 59, with a locked door and action 74 for the Beauty Scarf (item 47).

On B99F, fixed room 9 places Mewtwo (species 150). Both HP instructions at `0x89AA2` and `0x89B38` load 225 and shift left twice for 900 HP. The first battle and rematch begin with two unidentified pages before Mewtwo descends. Routine `0x89B64` starts 200 pixels above the floor with a speed of 1024 in 8.8 fixed point and reduces it by 11 each frame to a minimum of 30. The two speeches use different page breaks and both call `0x89BB8` twice for white and yellow flashes. The browser approximates the palette changes with screen overlays. To recruit Mewtwo, clear the dungeon, buy Cryptic Cave from Wigglytuff, and win a rematch with room for one more member and one free size star. The recruit joins at level 40. On subsequent visits the branch at `0x89AE8` checks species 150. The routine at `0x866C4` displays the empty-room message and sets the dungeon exit flag.

The objective suggests the Whiscash Pond route after recruitment. This guidance is specific to the browser game. The pond events can already start after Pitfall Valley with Sky Blue Plains. A day advances between meetings and before the rescue notice appears at the Pelipper Post Office.

### Wish Cave and Jirachi

The pond conversations at `0x17F9AC`, `0x180710` and `0x181368` lead to the SOS notice at `0x18E110`. Two denials in the second conversation point back into the first. Several lines in this story use the four-byte musical note glyph. The reader decodes it before checking whether a message is printable.

On first arrival at B20F, Medicham looks around, notices the team and walks toward it. The four records beginning at `0x106778` have six text pages. The team returns automatically. Item 54 is awarded during the reunion at `0x1DAD48`. Subsequent visits leave the stairs accessible.

At B99F, Jirachi speaks from offscreen before dropping 160 pixels, slowing for the final 24. The two post-battle scripts share the yawn at `0x105518`. The Wish Stone branch includes the menu at `0x105798`, the charge, the flash and the reward. The Friend Area receipt uses the selected area's name. Money and items use six groups of up to nine prizes, strength uses five groups of up to four. The 24-frame flight at `0x4687C` uses a sine arc. Only final tile contents are saved. Sleep uses 25 turns at three frames each. Screen tint, camera framing, effect timing and the sine curve are approximations. See pret/pmd-red's dungeon_cutscene_jirachi, dungeon_cutscene_medicham and dungeon_items for routine names.

### Team markers

The team row at `0xF621C` selects OBJ tiles 0x207, 0x208, 0x20A and 0x22A. The browser uses the supplied B24E etcfont and etcfonta tiles, actor palette 0, species shadow size at monster record offset 0x19 and signed AX frame shadow offsets. The water ripple advances every four frames. The browser still uses its own facing arrow.

### Optional dialogue, return visits and actor timing

The current selection contains 535 event and branch keys. These are excerpts from B24E scripts. The count includes separate responses to the same question.

- The Shiftry briefing at 0x1B3E6C has three opportunities to feign a stomachache. The next morning after Great Canyon uses the conversation at 0x1B7BEC, including the joke about flying into space, Pelipper's refusal and both opportunities to take back the answer.
- Whiscash uses separate first and repeat prompts at 0x182AFC and 0x183DB0. Declining leaves the story gate closed. Retelling the legend skips the dream and awards nothing. Pond visitors use the closest available browser milestones for the earthquakes, rescue party, Magma Cavern, Sky Tower and evolution.
- Gardevoir's invitation at 0x178D58 and the follow-up at 0x16B7EC have different responses. A full Sky Blue Plains sets a persistent waiting flag. The game checks capacity again on acceptance and clears the flag once Gardevoir joins.
- The Mt. Freeze scene includes all 43 message entries beginning at 0x2567B4. In Murky Cave the 43 dais messages lead into the judge’s branching questions. The verdict plays in 220/2 before the return to 101/91 for the reunion. The first clear awards the Mobile Scarf from 0x1DD5A0. Gengar’s requests still use the shared Square visitor location.
- The dungeon script table covers 12 retry sequences and 10 rematch sequences. The first approach to a boss floor records that the team has faced the boss. Turning back before that floor does not count. The game uses cleared entrances for rematches and checks the actual guards before playing dialogue. Previously recruited bosses and completed one-time fights can leave an empty floor. Shared backward string pointers are listed in the generator. Saves without a previous attempt flag start with the original introduction unless they already cleared the dungeon.
- The director reads local sector entry commands (0x0D), runs the entering actors' paths and processes releases (0xE4) and waits (0xE3) on a shared frame clock. The direction test checks Butterfree's eight entrance waypoints in 178/1 and the simultaneous 16-frame turns after the 10-frame pause in 101/78. Unfinished movement completes before the next text box. A wait with no running sender is skipped so a partial script cannot deadlock.

### Square conversations and departure for Sky Tower

- The Square menu west of the mosaic covers 135 conversations across 21 script groups, including 15 residents during the Sky Tower send-off. Story milestones select the available group. The browser shares an interaction point and lists available speakers. Talking to a resident leaves quest progress and the story visitor intact. Snubbull asks about Gold Rank and Alakazam can repeat the Legendary Island question.
- The Great Canyon return includes the group 17 rumor scene, followed by the pond visit. The partner proposes ending the day after Whiscash's story. Caterpie and the crowd now introduce Gengar’s accusation.
- Magma Cavern Pit B2F uses fixed room 20. Charizard and Tyranitar appear on tiles 568 and 570 during the first conversation. The stairs remain on tile 289. In room 7 Alakazam appears on tile 458 during the introduction, leaving Groudon on tile 346 for combat. The browser keeps the injured team stationary during dialogue. The first B2F conversation persists across retries.
- The first Groudon victory leads to the cavern escape and the Square reception (station 1/31, first message operand 0x164224). Xatu’s telepathic warning precedes the falling star panorama. Station 1/32 resumes with Alakazam asking how to stop the star.
- The departure question at 0x167E78 lets the player speak to the gathered Pokémon before the dream and Teleport Gem sequence. Back returns to the partner. The browser handles this as a conversation menu during the clear sequence, without free movement or saving between those conversations.
- Dungeon message records contribute 42 alternate lines. The tests check all ten starter partners against the extracted overrides and default messages. Ground and dungeon selection use separate tables.
- The director now distinguishes timed glides from speed-based movement, clamps axes independently, preserves facing for side steps, and turns toward actors and map coordinates. The tests check intermediate positions in the Butterfree and Ninetales rumor scenes, plus the full departure choice sequence.

### Camera tracks, effects and local dialogue

The ground sector table stores effects at offsets 16 and 20. Kind 0 provides a camera with a position, an entry script and cue handlers. The generator reads 132 sets with camera tracks and 127 station transition sequences. It also extracts the shared turn, jump and reaction scripts from entries 33 through 49 in the function table at 0x12F1F8. The director distinguishes tracking an actor from holding the camera at a fixed point. It applies speed caps to each axis and uses 24.8 fixed-point increments for timed pans.

The director plays black fades, RGB flashes and camera shake on the scene clock. The browser reduced-motion preference suppresses shaking, short flashes and animated background tiles. The map builder reads tile banks and their delay records, including the water and sky animations. Each frame occupies one full map height in the PNG. The ending uses the imported cloud tower, meteor, stars and end card. The browser test exercises the Post Office question, checks the tower view and renders the ending with accelerated animation frames.

Diglett and Snubbull offer different replies at the Post Office. Other conversations change after rescues, before the Sky Tower departure, after an unsuccessful climb and during the postgame. The pond includes Caterpie and Metapod's play, Whiscash’s Buried Relic hint and Dive advice. Visitors can be addressed directly in the rescue base yard. The departure now includes Diglett's arrival and the farewell calls from Caterpie and Jumpluff.

## Reproduction

Run these from the repository root with the extracted image as the last path argument.

```sh
python3 tools/build-rescue-scenes.py /path/to/B24E.gba --check
node tools/build-rescue-stage-maps.js /path/to/B24E.gba
node tools/check-rescue-rom.js /path/to/B24E.gba
node tools/check-rescue-progression.js /path/to/B24E.gba
node tools/audit-rescue-rom.js /path/to/B24E.gba
node tests/rescue-scenes-test.js
node tests/rescue-story-test.js
node tests/rescue-direction-test.js
node tests/browser/rescue-direction.js
node tests/browser/rescue-entrances.js
node tests/browser/rescue-late-entrances.js
node tests/browser/rescue-late-boss-retries.js
node tests/browser/rescue-sea-story.js
node tests/browser/rescue-kyogre-scenes.js
node tests/browser/rescue-relic-scenes.js
node tests/browser/rescue-solar.js /path/to/buried.json
node tests/browser/rescue-scenes.js
node tests/browser/rescue-townsfolk.js
node tests/browser/rescue-panorama.js
```

The scene generator records each selected script operand and message index range, the local speaker bindings, and the separate dungeon dialogue ranges. It reads item grants from command 3C/2C at 0x22EE38, 0x231310, 0x1A8630 and 0x1DD5A0 and adjacent commands. Run without `--check` to regenerate. The comparison verifies that the checked-in text matches that selection. It cannot prove the selection covers every branch.

The walkthrough uses the game's event handlers with scripted choices, accelerated floor traversal, high levels and controlled recruitment. The independent browser test declines Gardevoir, returns, recruits her and checks level 5 after reloading. The other browser scenarios cover selected map, battle and save flows.

## Naming the rescue team

After the Tiny Woods rescue, agree to form a team. Enter up to ten characters, press Start (M) to move to OK and press A (Z) to submit. Choosing No returns to the keyboard with the proposed name intact. The partner uses the confirmed name in the same conversation. Later dialogue and the team and records menus read the saved name.

Older saves keep their original dialogue until the player chooses **Name team** in Records. The same menu offers **Rename team** after a name has been saved. This menu is a convenience for the browser game. It uses the project's existing naming keyboard. The ROM audit checks the team prompt at `0xDB61C`, confirmation at `0xDB688`, empty-name message at `0xDB6BC` and ten-byte copy length at `0x16160`. Keyboard artwork and character encoding differ from B24E.

## Remaining differences

The extractor selects message runs rather than executing every event script. Some speakers are inferred. Unverified cases include incidental conversations outside the selected Square, pond, base and Post Office groups, failed expeditions and scene triggers that depend on additional scenario variables. Where no separate rematch script has been identified, a returning guard uses its regular introduction. Some transitions still use narration.

The director supports actor placement, a subset of movement, turn, camera, pose and cue commands, and frame waits. It uses four-direction follower sprites, approximates reaction animations and frames groups when no camera track is available. Actor scheduling, scene changes, text pacing, palette effects and camera paths can differ from the cartridge. Outside the fugitive route, dungeon stages with floor masks use the project's terrain atlas for surrounding walls. The tests exercise the selected cues and dialogue graph and sample browser playback. They do not compare every frame against a cartridge recording.

A shared primary visitor position, the quest flag for Dive, and generic clear pay remain. The full set of scenario flags, day transitions and dungeon prerequisites has not been independently verified. Passwords and multiplayer remain outside scope.

## Pokémon Square conversations and daily visits

The P01 scripts supply the partner’s first tour, Team ACT’s introduction, the crowd after Mt. Freeze and the brothers’ greetings. The first Magma Cavern trip and retry share the Kecleon greeting flag. Buried Relic news ends on a clear or after an outing and all eleven conversations, including Whiscash at the pond.

The B24E routine at 0xA1F94 checks the visitor timer and draws from 256 possibilities. P01 at 0x13A554 selects between the hungry and dropped Apple events (0x13A594 and 0x13A5C4). The game saves the next eligible market day, advancing by one after a miss or four after a visit. It uses browser randomness and project story flags. See [single-player notes](rescue-single-player.md) for legacy schedules.

The primary visitor stays at (35,15) and the resident menu at (27,22) remains available. Other speakers use positions near the original 8-pixel grid coordinates along reachable paths on the 16-pixel map. Exact blocking, idle movement and all combinations of overlapping chapter flags remain unverified.

Chromium coverage uses prepared saves. Run tests/browser/rescue-square.js for walking in, the tour, resident dialogue, the shop and a forced rare draw, rescue-visitors.js for legacy encounters and rescue-square-stories.js for direct scene playback. These checks use sound off.

## Whiscash Pond, Pelipper Post Office and Makuhita Dojo

The B24E scene builder reads station dialogues directly from the supplied cartridge. The following addresses are file offsets.

- Whiscash Pond uses T01P02A. The west bank keeps the shared Caterpie and Metapod conversations together and gives independent replies to separate actors. Whiscash and Alakazam each give their own evolution advice. The selector at 0x17E608 and the Ekans script at 0x181230 keep Ekans available in phase 51/6. The next outing moves Ekans to the Post Office until Medicham is rescued.
- The T01P03 introduction at 0x18FD58 opens the live bulletin board between partner speeches. This plays once on arrival after Thunderwave Cave and before Mt. Steel. Players can accept a job during the tour and activate it afterward. The seaside conversations run from the sea story at 0x191038 through Dugtrio’s departure at 0x194820. The reunion starts at 0x18B75C. The three EVENT_T01P03 flags correspond to Dugtrio leaving, returning and Bellsprout recognizing Chansey. Bellsprout is away during the Buried Relic news.
- T01P05 uses the construction notice at 0x199574 and the two dialogue sets at 0xD9FC8. The project uses the Friend Area introduction for opening and the fugitive flag for sleep. The camp normally prevents visiting during that period. The dojo success branch at 0x199768 accepts results 1 through 5 and gives item 73 at 0x1997E8. The 17 basic courses have a separate Bonsly Doll event. Makuhita's states 8, 9, 11 and 10 present the congratulations, doll receipt (0xE0778), extra Ginseng and closing advice in that order. Saved flags prevent repeat rewards. With no space in the Toolbox, the item goes to storage. If storage is also full, choose a swap or decline the prize.
- The course menu uses the B24E labels at 0xE07D8 and 0xE081C, the star at 0xE0824, ten rows per page and green names for completed courses. The browser adds a completion count and key legend. Story flags approximate the cartridge's unlock milestones. Training clears give no generic rescue credit or cash. The former Guard training purchase is retired. Previously purchased bonuses still work.
- Run tests/browser/rescue-dojo.js for a keyboard playthrough from a prepared save with 16 type courses complete. It checks paging, backing out, all three floors of Normal Maze, the doll receipt, Ginseng and unchanged rescue and cash totals.

Run tests/browser/rescue-{locations,office-tour,residents,daily,panorama}.js individually with the browser harness. The tests use prepared saves and keyboard input, with some teleports. The daily test advances the outing boundary directly. They use sound off. Exact station movement, blocking, timing and every combination of overlapping chapters remain unverified. Shore and bank positions fit the browser movement grid. The visitor menu, Guard training and Wonder Mail invitations remain project features.

### Rescue team base and Friend Areas

- B01P01 groups 18–20 cover the morning after Tiny Woods, the partner's mailbox reminder, the warning tag and the Magnemite request. Declining returns to the decision. Acceptance starts Thunderwave Cave. The yard also uses story progress to place visitors during construction, the Wish Stone story and Gengar's escorts. The sign and Square visitor menu remain alternate ways to reach some conversations.
- The next-day dispatcher at B24E offset `0x12281C` checks the Meteor Cave report, Western Cave expedition and Kecleon robbery in that order. The game queues one eligible report per outing and preserves the selection across reloads. B01P02 groups 12–14 supply the Jirachi visitor offer, second chance, refusal, promotion and money dialogue.
- HABITAT_TALK uses 18 observations from the pointer table at `0x13237C`. A resident keeps the observation until the next visit. The Friend Area result messages starting at `0xDD388` cover changes to the party, held items and farewells. Existing restrictions on releasing protected recruits and the project's summary and Gummi interactions remain.
- Run `tests/browser/rescue-yard.js`, `rescue-base.js` and `rescue-friends.js` with the browser harness. They use prepared saves, keyboard input and sound off. The yard test places the player by several speakers and advances the day directly for the reload case. Yard positions fit the web game's grid. Exact timing and all combinations of simultaneous story flags have not been compared.

## Postgame gate checks

The cartridge checks the Toolbox and Kangaskhan Storage for Dive and Surf at file offsets 0x1E46 and 0x1F20. Solar Cave can open through possession of Dive or the Whiscash handoff. Surf starts the Spinda sequence. The robbery also requires Southern Island. Once those events are ready, losing the HM does not undo their progress. Travel still has separate move, item and team checks.

The next-day script tests the meteor report, Western Cave expedition and Kecleon robbery at 0x122AAC, 0x122B0C and 0x122B6C. Each successful branch returns before the following check. The browser saves one pending scene and reevaluates the others after another outing. The pond storyline checks the Pitfall Valley rescue, Dive handoff and Sky Blue Plains. The missing Gengar notice requires both the Medicham rescue and Stormy Sea clear.

The [pret/pmd-red reference](https://github.com/pret/pmd-red/tree/b75098a56b72cf6f9cfb5f544269ab2557170501/src) helped identify the routines in run_dungeon.c, event_flag.c and ground_script.c. The checks read the supplied B24E bytes directly.

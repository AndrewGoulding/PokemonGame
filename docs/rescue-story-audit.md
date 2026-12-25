# Step 8 · Red Rescue Team story audit

The reference is the supplied US/Australia B24E image with SHA-256 `ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68`. The game uses generated data directly in the browser. The ROM stays outside Git.

## Campaign coverage

| Sequence | Changes and checks |
| --- | --- |
| Awakening, Tiny Woods, Thunderwave Cave | The partner finds the hero, Butterfree thanks the team, the two form a team, receive the starter set and read the rescue letter. The first two rescues award the ROM berries and Reviver Seed. |
| Mt. Steel to Mt. Thunder | Dugtrio requests help. Magnemite carries Diglett across the gap. On new runs Magnemite waits for the Power Plant conversation at Wigglytuff's. Earlier saves keep their recruit. Team Meanies, Metapod, Jumpluff, Shiftry and Team ACT have additional scenes. |
| Great Canyon through Mt. Freeze | Xatu, Whiscash's legend, the dreams, the accusation, Pelipper's farewell, pursuit, Moltres, Articuno, Absol, the confrontation with Ninetales and the news clearing the team play in sequence. The detours and return to base use the existing camp rules. |
| Uproar Forest to Sky Tower | Added the Chestnut bargaining and construction scenes, volunteer teams, Gardevoir's explanation, Groudon, the falling star, Teleport Gem, Rayquaza, Gengar's intervention, farewell and the partner's reaction. Records replays the ending without paying rewards. |
| Evolution and team management | Whiscash explains Snubbull's change. The partner introduces changing leaders. The browser game's existing team menus remain available. |
| Stormy Sea, Buried Relic, Solar Cave | Follow Medicham to Lombre and Whiscash. After Kyogre, read the news, hear Lombre's rumor and ask Shiftry for directions. The three guardians announce their encounters before the part drops. |
| Northern Range through Meteor Cave | The theft, Latios's explanation, the siblings' reunion, the three birds, Vortex Stone and Blastoise's report use cartridge messages. Existing Surf, Southern Island, recruitment and party checks apply. |
| Fiery Field through Western Cave | Spinda's request leads back to Xatu. Entei, Raikou and Suicune transform the wing in sequence. The three transformations persist as story milestones. Ho-Oh recruitment opens the Western Cave report. |
| Wish Cave and Murky Cave | The pond visitors discuss their plan before Ekans returns alone. Rescue Medicham at B20F, then speak with Gengar. Gengar occupies a guest slot on Mt. Freeze and again after his second request. The judge asks about Gengar's motives. The team receives a Mobile Scarf and can invite Gardevoir in the Square. Declining leaves the invitation available. |
| Other destinations | Smeargle explains the paw print custom. The forest clearing introduces Celebi. Existing optional Friend Area, HM, postgame, training and single-player invitation gates remain in the dungeon list. |

## Reproduction

Run these from the repository root with the extracted image as the last path argument.

```sh
python3 tools/build-rescue-scenes.py /path/to/B24E.gba --check
node tools/check-rescue-rom.js /path/to/B24E.gba
node tools/check-rescue-progression.js /path/to/B24E.gba
node tools/audit-rescue-rom.js /path/to/B24E.gba
node tests/rescue-scenes-test.js
node tests/rescue-story-test.js
node tests/browser/rescue-scenes.js
```

The scene generator records each selected script operand and message index range, the local speaker bindings, and the separate dungeon dialogue ranges. It reads item grants from command 3C/2C at 0x22EE38, 0x231310, 0x1A8630 and 0x1DD5A0 and adjacent commands. Run without `--check` to regenerate. The comparison verifies that the checked-in text matches that selection. It cannot prove the selection covers every branch.

The walkthrough uses the game's event handlers with scripted choices, accelerated floor traversal, high levels and controlled recruitment. The independent browser test declines Gardevoir, returns, recruits her and checks level 25 after reloading. The other browser scenarios cover selected map, battle and save flows.

## Remaining differences

The message selection follows one partner voice and selected dialogue branches. Some speaker assignments are inferred from the conversation. The team name uses the two starter names. The judge has a shortened choice tree. Optional repeated NPC remarks, alternate answers, failed expeditions and boss rematches have incomplete coverage. Some transitions and the reunion still use brief narration. The game displays the conversations through its existing dialogue system without reproducing actor choreography or exact scene timing.

The project still uses its own job counters and shared visitor positions. Exact day thresholds, every dungeon prerequisite and all scene flags have not been independently verified against the cartridge's script interpreter. Dive and the Wish Stone remain quest flags. Existing generic clear pay and the Chestnut collection shortcut remain. Passwords and multiplayer are outside the requested scope.

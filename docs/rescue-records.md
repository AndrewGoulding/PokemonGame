# Step 6 · Scenes, records and rewards

In a Rescue town, open **START → Records**. Use Left and Right to turn pages and B to leave. The menu includes the Adventure Log, Pokémon News and base decorations. Clearing Sky Tower unlocks ending replay. Replaying the ending leaves dungeon rewards and story progression alone.

## Offline visitors

After clearing Sky Tower, open **START → Records → Blue Rescue Team visitors** outside a dungeon. Choose Magikarp, Gyarados, Lapras, Aipom, Minun or Porygon2. Each visitor needs an owned Friend Area with a free slot. The invitation brings the Pokémon in at Lv. 1 and offers a nickname. Members already on the roster are hidden.

Invitations are a browser addition for offline play. The six version flags come from the B24E table at 0x10AD0C. Ordinary encounters, evolution and Jirachi’s wish selection keep their existing rules. To record a species as a leader, enter a floor with that species leading the team.

## Dungeon interface

`node tools/build-rescue-presentation.js "$ROM"` extracts the normal window frame from font tiles 0x2D8–0x2DB, the menu cursor from fontsp tile 0x3F4, and the 29 trappat cells. Stair indices 22 and 23 descend and ascend respectively. Floorwide fixed rooms use the warp graphic. The browser scales 24-pixel cells to its 16-pixel world grid and fits the windows to the 240 × 192 play area.

## Dungeon information

Stepping onto regular stairs opens **Proceed** and **Info**. B cancels. Choose **START → Stairs** while still on that tile to reopen the prompt. Automatic story and boss transitions bypass the prompt.

**START → Others** opens the following menus.

- **Game Options** sets Speed, Far-off pals, Damage turn, Grids, Map and Windows. Fast doubles movement speed without adding combat turns. Look follows remote teammate attacks, while Self keeps the leader in view. Damage turn faces a visible attacker unless the leader is already facing someone while surrounded. Use Left and Right to change settings.
- **Quicksave or Give Up** offers separate confirmations to suspend the run or accept a defeat.
- **Message log** also opens with L + X. Up and Down scroll the last 20 entries. The newest appears at the bottom of a full eight-row window. Long entries wrap in the browser font.
- **Mission objectives** lists active jobs for this dungeon, the story task or “Just go!” on a free visit.
- **Recruitment search** has Potential recruits and Recruited Pokémon tabs. A potential recruit still needs a successful recruitment roll and available space. The search is unavailable in floorwide fixed rooms.
- **Hints** offers seven topics. Left and Right switch topics. B returns to the topic list, then to Others. Controls and Orientation describe the browser bindings.

The [audit](../tools/audit-rescue-rom.js) reads the B24E option strings from 0xFE764 onward, Red hint tables at 0xFF774 and 0xFF7EC, mission records at 0x109994 and log instructions at 0x5329A and 0x533B6. The [pmd-red reference](https://github.com/pret/pmd-red) helped identify the corresponding routines. Browser-specific save and audio controls remain in Options. Combat summaries use the browser's wording. Exact timing of distant camera changes, every conditional message and every recruitment color have not been compared frame by frame.

## Cartridge data

Run `python3 tools/build-rescue-records.py /path/to/B24E.gba` to reproduce the checked-in data from the US/Australia cartridge. The tool verifies SHA-256 before decoding. Addresses below are file offsets. Text control codes for colors, buttons and page breaks are converted for the game UI.

| Source | Data |
| --- | --- |
| 0x10B04C | 32 Adventure Log entries in four pages |
| 0xEBA18 | 56 news titles and articles |
| 0xE591C | 27 staff credit pages |
| 0x224E90–0x22533C and 0x22B510–0x22B564 | Farewell and wish to return |
| 0x13B59C–0x13B7B0 | Hungry Munchlax dialogue |
| 0x10579C, 0x1074FC, 0xF4468, 0x10A3F0 | Five Jirachi options, strength items, drop offsets and money amounts |

## What to check in play

- Entering a floor advances the floor counter once. Reloading it leaves the counter alone. The log tracks leaders, moves, recruits, evolutions, successful thefts and story milestones. Older saves recover available roster and progress data. Missing historical counts cannot be recovered.
- The mailbox holds four letters, including rescue requests. Choose **Check Mail → Read** or press START to read a paper. A advances and B closes it. **Store** frees the slot and adds the issue to **PKMN News** and **START → Records → Pokémon News**. Reading leaves the paper in the mailbox. Storing an unread paper preserves the New marker.

## Newspaper delivery

The daily check runs when an outing advances the day. A full mailbox blocks delivery. Making room does not reroll that morning. The first three numbered papers arrive individually. After the Team Meanies milestone a second numbered paper can arrive if space remains. Special editions take precedence, in order of postgame access, Lucario Rank, the return from Mt. Freeze, then Buried Relic. The Buried Relic story has its own mailbox interaction and archives that issue when read. Existing archived issues and accepted jobs survive the change.

The B24E sources are the 56 headline and article pairs at 0xEBA18, the mail symbols at 0xE8B94, the delivery routines at 0x961D8 and 0x963B4, and the yard flight at 0x19E920. The reader preserves color changes, centered lines and the five two-page articles. On ordinary mornings with a paper, Pelipper flies over the yard. The browser adapts flight distance to the camera, shows the two sound captions and skips flight for reduced motion. Scripted story mornings keep their own staging.

Run `node tests/browser/rescue-news.js` to check the last staircase, overnight delivery, mixed mail, both pages of issue 12, storage, reload and the archive. The prepared save starts with issues 1–11 stored.
- Complete all 17 type mazes for the Bonsly Doll and one Ginseng. The four playable team courses (92 through 95) each award another Ginseng once. The game still recognizes the fifth prize flag on older saves. Speak to Makuhita to collect an outstanding prize on an older save. The base also supports the Lucario Statue. A hungry Munchlax can accept food for a Munch Belt.
- Rescue Medicham at Wish Cave B20F for a Wish Stone. If lost, look for the replacement on B50F. Unlock Mt. Moonview to recruit Jirachi. Decline Jirachi with the Wish Stone at Wish Cave B99F. Money, items and strength wishes scatter collectibles. Pick them up before stepping back onto the exit. Saving preserves remaining drops. A Friend Area wish grants an eligible area. Something good resolves at base with a recruit, rank promotion or money.

## Verification and remaining differences

The ROM audit independently checks the log, wish choices, prize pool, offsets and money table. Regenerating the data produced identical bytes. The records test checks all five wishes, reloads, reward guards, news and ending playback. The Chromium test navigates the log and opens a news issue. The story test starts fresh and follows progression through postgame gates with boosted resources, controlled combat and shortened dungeon traversal. An unassisted playthrough is still outstanding.

The ending uses extracted dialogue alongside summarized scenes and manually paged credits. Replay includes the silent reunion at the rescue base, the END card and five epilogue cards. It skips the save prompt and first postgame morning. Exact actor movement, transitions and audio cue timing remain unverified. The news schedule, legacy news recovery, story priority and some log milestones use project-specific rules. The Munchlax draw and cooldown follow B24E 0xA1F94 and 0x13A554. [Step 7](rescue-single-player.md) adds the dropped Apple scene and connects both job figures to the base. The Wish Stone is item 54. The story flag records Medicham’s rescue even if the item is lost. Older saves with only the flag receive a stone on migration. Jirachi checks the bag and active team’s held items, excluding storage. Exact wish random draws, placement, recruit exclusions and fallback order need verification. Friend Rescue networking and passwords are outside the single-player audit.

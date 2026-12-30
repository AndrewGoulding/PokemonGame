# Step 6 · Scenes, records and rewards

In a Rescue town, open **START → Records**. Use Left and Right to turn pages and B to leave. The menu includes the Adventure Log, Pokémon News and base decorations. Clearing Sky Tower unlocks ending replay. Replaying the ending leaves dungeon rewards and story progression alone.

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
- The mailbox and Records share a news archive. Opening an issue marks it as read. Story mail has priority. Numbered issues and special deliveries use the game's existing story flags and day counter.
- Complete all 17 type mazes for the Bonsly Doll and one Ginseng. The four playable team courses (92 through 95) each award another Ginseng once. The game still recognizes the fifth prize flag on older saves. Speak to Makuhita to collect an outstanding prize on an older save. The base also supports the Lucario Statue. A hungry Munchlax can accept food for a Munch Belt.
- Rescue Medicham at Wish Cave B20F for a Wish Stone. If lost, look for the replacement on B50F. Unlock Mt. Moonview to recruit Jirachi. Decline Jirachi with the Wish Stone at Wish Cave B99F. Money, items and strength wishes scatter collectibles. Pick them up before stepping back onto the exit. Saving preserves remaining drops. A Friend Area wish grants an eligible area. Something good resolves at base with a recruit, rank promotion or money.

## Verification and remaining differences

The ROM audit independently checks the log, wish choices, prize pool, offsets and money table. Regenerating the data produced identical bytes. The records test checks all five wishes, reloads, reward guards, news and ending playback. The Chromium test navigates the log and opens a news issue. The story test starts fresh and follows progression through postgame gates with boosted resources, controlled combat and shortened dungeon traversal. An unassisted playthrough is still outstanding.

The ending uses extracted dialogue alongside summarized scenes and manually paged credits. Replay includes the silent reunion at the rescue base, the END card and five epilogue cards. It skips the save prompt and first postgame morning. Exact actor movement, transitions and audio cue timing remain unverified. The news schedule, legacy news recovery, story priority and some log milestones use project-specific rules. The Munchlax draw and cooldown follow B24E 0xA1F94 and 0x13A554. [Step 7](rescue-single-player.md) adds the dropped Apple scene and connects both job figures to the base. The Wish Stone is item 54. The story flag records Medicham’s rescue even if the item is lost. Older saves with only the flag receive a stone on migration. Jirachi checks the bag and active team’s held items, excluding storage. Exact wish random draws, placement, recruit exclusions and fallback order need verification. Friend Rescue networking and passwords are outside the single-player audit.

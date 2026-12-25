# Rescue jobs in the Mystery Dungeon realm

After clearing Thunderwave Cave, visit the bulletin board at Pelipper Post Office or check the mailbox at the base. Accept up to eight jobs. Use **START → Job List** to check your points, activate a job, suspend it or delete it. Taking a job also offers immediate departure. Active jobs for the same destination travel together.

Look for the green minimap marker and the exclamation mark over the client. Step onto the tile to help. Escorts need to be close enough to see their destination. Bring the requested item to a delivery client. Find requests check your inventory on a successful return from the specified dungeon. After a rescue you can return immediately or keep exploring. A successful exit or Escape Orb pays eligible jobs once. Failed trips give no points. An unfinished job remains available for another attempt.

Existing saves keep previously accepted single requests and campaign progress. Old clear counts do not record mission difficulty, so the new point total starts at zero. Old requests retain the previous payout. Older balances above the cartridge limit are preserved.

| Team rank | Minimum rescue points |
|---|---:|
| Normal | 0 |
| Bronze | 50 |
| Silver | 500 |
| Gold | 1,500 |
| Platinum | 3,000 |
| Diamond | 7,500 |
| Lucario | 15,000 |

Mission grades run from E to ★. Escort difficulty increases by two before the grade and points lookup. Board cash ranges from 100 to 700 Poké. Mailbox cash ranges from 200 to 1,400. Item bonuses can bring the total to three distinct items. A duplicate Friend Area pays 1,000 Poké. The rescue point cap is 99,999,999.

## Verification

Run `node tools/build-rescue-missions.js B24E.gba` with the original uncompressed USA/Australia ROM to regenerate the tables. The extractor checks the ROM digest. It reads the floor lists, exclusions, item and species pools, pairings, ranks and points for 39 mission destinations. The ROM stays outside the repository.

Run `node tests/rescue-missions-test.js` and `node tests/rescue-story-test.js`. The tests include two result digests captured by running B24E Thumb code in Unicorn. The pret/pmd-red disassembly at b75098a56b72cf6f9cfb5f544269ab2557170501 helped identify the structures and control flow.

- 6,355 grade and point combinations from 0x0803C1D0 and 0x0803C200 cover all nonzero, nonreserved table rows and five job types, including floors outside ordinary daily selection.
- 0x0803C21C supplied 49 fixed payout checks across seven grades. Another 120 cases compare both bonus items and final random state across all 15 positive difficulty values, four seeds and two multi-item reward types. The name formatter was bypassed. The item table pointer was initialized to 0x0830CC28.
- Headless tests cover 200 daily rotations, reloads, multiple jobs, inventory consumption, escort failure, duplicate areas, the money cap and each promotion. The browser test in `tests/browser/rescue-locations.js` exercises the office and board after reloading a save.

## Limits of the comparison

The realm uses its own saved town random state, encounter history and campaign flags. Those inputs affect the jobs available each morning. The current level generator picks a reachable client tile from the job seed. Escort movement uses the realm's party AI and visibility checks. The bag tracks quantities by item ID and cannot distinguish every individual sticky or held copy. Full daily board sequences, client positions, escort paths and inventory overflow have not been matched against a continuous cartridge playthrough.

Story notices, regular dungeon clear bonuses outside jobs and the four existing dungeon invitations remain separate. Full Pokémon News, Wonder Mail password exchange and other players' SOS rescues are outside this ordinary job system. The Lucario monument uses an existing sprite.

The most useful optional reference is a B24E battery save immediately before a new day, plus the inputs and resulting board and mailbox. A save state before an escort or a payout with a full bag would help verify those cases. Include emulator name and version for save states.

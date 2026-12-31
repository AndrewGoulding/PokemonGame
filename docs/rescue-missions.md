# Rescue jobs in the Mystery Dungeon realm

After clearing Thunderwave Cave, open **Bulletin Board** at the Pelipper Post Office or **Check Mail** at the base. Each page has four requests. Use left and right to change pages. START or **Info** shows the client's letter, objective, location, difficulty and promised reward. A bonus is marked + ?. Friend Area names are revealed at payout.

**Accept** copies a posting to the eight-slot Job List. The posting stays marked Accepted until the board refreshes or the job is deleted. Accepting a mailbox request removes that letter. Use **Job List** here or from START to choose **Take Job**. Active jobs show GO and travel together to the same dungeon. **Suspend** keeps the request without taking it on the next trip. **Delete** requires confirmation. During an expedition the list is read-only. The browser also offers a **Depart** shortcut on active jobs.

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

The builder reads menu labels and the letter tables at 0xE8830–0xEB72C, including the paired client text. The two sentence indices use the low byte of the seed plus the dungeon ID and floor respectively. Existing saves store the pair and item, so the game infers special requests from those fields. This can choose special wording for a randomly matching pair. The browser uses text labels for accepted and active jobs. Scripted notices still open their story events directly.

Run `node tests/browser/rescue-jobs.js` for paging, inspecting a letter, duplicate protection, activation, reload, suspension, deletion, reacceptance and departure. Run `node tests/browser/rescue-ordinary.js` for the reward ceremony, promotion and return home.

Run `node tests/rescue-missions-test.js` and `node tests/rescue-story-test.js`. The tests include two result digests captured by running B24E Thumb code in Unicorn. The pret/pmd-red disassembly at b75098a56b72cf6f9cfb5f544269ab2557170501 helped identify the structures and control flow.

- 6,355 grade and point combinations from 0x0803C1D0 and 0x0803C200 cover all nonzero, nonreserved table rows and five job types, including floors outside ordinary daily selection.
- 0x0803C21C supplied 49 fixed payout checks across seven grades. Another 120 cases compare both bonus items and final random state across all 15 positive difficulty values, four seeds and two multi-item reward types. The name formatter was bypassed. The item table pointer was initialized to 0x0830CC28.
- Headless tests cover 200 daily rotations, reloads, multiple jobs, inventory consumption, escort failure, duplicate areas, the money cap and each promotion. The browser test in `tests/browser/rescue-locations.js` exercises the office and board after reloading a save.

## Limits of the comparison

The realm uses its own saved town random state, encounter history and campaign flags. Those inputs affect the jobs available each morning. The current level generator picks a reachable client tile from the job seed. Escort movement uses the realm's party AI and visibility checks. The bag tracks quantities by item ID and cannot distinguish every individual sticky or held copy. Full daily board sequences, client positions, escort paths and inventory overflow have not been matched against a continuous cartridge playthrough.

The first Thunderwave Cave and Mt. Steel rescues each pay 500 Poké during the client scene. B24E commands at 0x231300 and 0x1A8620 reference entries 3 and 6 of the reward table at 0x1163BC. Ordinary clears and defeating an opponent give no automatic cash bonus. Pickups and paid jobs still award Poké. [Pokémon News](rescue-records.md#newspaper-delivery) shares the four mailbox slots with requests. Wonder Mail password exchange and other players' SOS rescues are outside this ordinary job system. The Lucario monument uses an existing sprite.

The most useful optional reference is a B24E battery save immediately before a new day, plus the inputs and resulting board and mailbox. A save state before an escort or a payout with a full bag would help verify those cases. Include emulator name and version for save states.

## Ordinary expedition returns

The B24E return script at `0x12A604` calls Pelipper Post Office group 11 for each completed job. The client and target use the station's positions. The five thank-you messages start at `0xE0184`. The text for finding an item precedes delivery in the mission menu, while the ROM stores those two messages in the opposite order. Each paid job retains its own cast until the receipt has been shown. The existing reward and rank calculations still run once during settlement.

Team Base group 6 contains the evening conversation. Before team formation, the partner calls it a night. Afterward the current leader reflects alone. The save prompt from `0x120CFC` defaults to No. Saving at that prompt records the remaining morning, after settlement. The base interior uses group 3 and the common south-facing wake-up animation. The exterior uses group 7 for a normal greeting and group 5 after failure. A flexible team has no partner greeting. Chapter retries and scheduled morning reports take priority over these ordinary greetings.

Run `node tests/browser/rescue-ordinary.js` with the browser harness. It places a rescue client one step away, sets up a last turn before fainting and advances the team formation flag for the solo case. Keyboard controls handle the approach, rescue, rewards, saving and return. The test uses reduced motion and sound off. The other wake-up animation branch, exact fades and the native reward windows are outside this comparison.

### Post Office payouts and promotions

The scene builder reads the mission reward strings at B24E offsets `0xE0434`–`0xE06A8` and the item receipts beginning at `0xDBAA0`. The client announces a cash reward or the first promised item. Further items use the additional item message. Receipts use the current leader's name and distinguish a solo expedition from a group. Friend Areas and statues already owned have their own explanations for the 1,000 Poké payment. The carry-limit warning remains visible when some of the payment cannot be kept.

The Post Office browser test starts five points short of Bronze Rank. It checks the cash and bonus item messages, promotion, save and reload, then a solo Friend Area award. Headless cases cover the other rank boundaries, duplicate compensation, full storage and Toolbox replacement. The client waits for the item decision before the receipt and promotion. Declining an item skips its receipt and still awards rescue points.

### Post Office reward windows

The scene builder retains the B24E line breaks, centering and color commands separately from the readable transcript. The stage map builder extracts expression zero, unflipped, from the 57 dialogue files in the monster archive at `0x510D50`. Clients without a dialogue file speak without a portrait. Run both builders with the same B24E cartridge when regenerating the windows.

The windows use the opening's ROM font and the browser game's existing frame and palette. Screen still handles text speed, the accessible transcript and advancing each page. Oversized names, unsupported glyphs and local notices fall back to the scrolling textbox. When both the 20 Toolbox slots and storage for the reward are full, the reward menu uses B24E actions from `0xDBD58` and prompts from `0xDBC60`. Select the received item to decline it, or choose a carried item for Storage, Trash or Info. Storage is disabled if the stack cannot fit. Either discard requires confirmation. The browser uses a scrolling Toolbox list and its existing item descriptions.

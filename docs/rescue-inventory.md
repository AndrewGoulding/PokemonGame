# Inventory, storage and dungeon failure

## Dungeon items

Press I or choose **Start → Items**. Left and Right cycle through ten-slot inventory pages, the item underfoot, individual held items and Other. Other keeps move checks, recruits, relics and bag management accessible. M (Start) shows the selected description. Z opens the action list and X backs out.

- Give passes a complete stack to a teammate. Take returns a held item. Swap trades a slot for a held item or the item underfoot, including when the bag is full.
- Place leaves a stack on an ordinary floor tile. Pick Up retrieves it. Common food can be eaten from the ground or the leader's held slot. Sticky items have restricted actions. Shop merchandise stays in the shop's transaction flow.
- Set marks a projectile type. Press T to throw it in the facing direction. Deselect clears the shortcut. Set, Deselect, Info and cancellation cost no turn.
- Throw uses one item. A thrown Blast Seed deals 20 damage in an ordinary dungeon and 15 on a boss floor. Eat uses the adjacent fire attack for 45 or 30 damage and adds Belly.

Run `node tools/check-rescue-item-menu.js path/to/B24E.gba` to compare normalized descriptions and verbs with the supplied cartridge. The item records begin at 0x0830CC28. Byte 30 indexes the verb pointers at 0x080F7B18. The projectile accuracy and Blast Seed damage constants begin at 0x080F4FA2. Run `node tests/browser/rescue-items.js` to exercise the controls in Chromium.

The browser uses the existing 240 by 192 display and adds an Other page and the T shortcut. Some specialist effects still require picking up an item or taking it from a teammate first.

### Thrown items and IQ

- Item Catcher lets a free-handed teammate hold a thrown item. Seeds, berries and drinks take effect on contact. Lockon Specs and piercing throws bypass catching. Dodge Scarf can still prevent a hit.
- A caught Gummi goes to the held slot. An eaten one awards IQ using the target's types. Vitamins raise the appropriate stat by up to three. Joy Seed and Doom Seed change level, and Max Elixir restores the recipient's PP. Hunger Seed stops a nonleader from acting until fed unless Self-Curer prevents hunger.
- Item Master lets a teammate use eligible held supplies or throw them at allies or foes. Course Checker avoids blocked shots. The partner never spends items directly from the leader's bag. Enemy boosts last on the current floor. Party gains use the character's current permanent or temporary growth record.
- Straight throws use move 405 with power 2. The cartridge writes the individual item values at `0x080F503A` into PP at `0x0804831A`. The power addition at `0x08071A5A` reads the next byte. Rocks deal 20 or 15 damage. A piercing throw rolls contact for all targets before damage. Straight hits then roll for ability activation, critical hits unless prevented, variance and move accuracy.
- Bounce Band reverses a straight throw and deflects a rock. Pierce bypasses straight reflections. Curve Band follows the direction choices at `0x080F4D64`. Rock searches use the directional offsets at `0x080F4CC4`. A dropped rock starts its landing search next to the destination.
- Item Master checks straight throws in active Pokémon order, once per eligible direction. For rocks, it rolls each eligible target before choosing among those that passed. A teammate skips petrified enemies for offensive throws. The table at `0x08106FE5` determines which side pursues a decoy based on who applied it. For old saves missing the applier, the decoy's own side is assumed.
- Run `node tools/build-rescue-projectiles.js path/to/B24E.gba --check` to compare the tables, move record and instruction offsets with the supplied ROM. Run `node tests/rescue-projectiles-test.js` for integer damage, RNG order, trajectories and targeting. The Chromium checks in `tests/browser/rescue-projectiles.js` and `tests/browser/rescue-throws.js` use seeded Tiny Woods encounters. Animation timing is approximate, especially for long throws. These checks do not cover every terrain, ability and status combination.

## Player checks

- In town, open **Start → Items** to see the Team Toolbox. Select an item for Trash, Info or Sort. Open **Start → Team** and select a member to Give or Take an item. **Others** contains Game Options, Hints, Save, Records and additional shortcuts. Equipment and projectile stacks travel with the Pokémon holding them. A Key opens a supported locked room at its door.
- In Pokémon Square, green Kecleon sells general items and purple Kecleon sells TMs and Orbs. Choose Buy or Sell, select an item and use Info to read its description. The displayed price includes the entire stack. Confirm with Z or back out with X. Sell All quotes the combined price of eligible toolbox items, excluding held and stored items. Neither sale goes through if the proceeds would exceed 99,999 Poké.
- At Wigglytuff's counter after rescuing Diglett at Mt. Steel, choose Buy to see available Friend Areas. Left and Right turn pages. Red prices exceed the team's cash. Use Start (M) or select an area and choose Info to view its description and inhabitants. Unseen Pokémon appear as ???. Check lists known species and identifies their home. Select switches between number and alphabetical order. X backs out of a quote without paying.
- At Kangaskhan, select Store or Take. Use A or S on the keyboard (L/R) or Select to mark multiple item types. Left and Right change pages. Confirm with Z, choose quantities and approve the transfer. Left and Right choose a digit, Up and Down adjust the value, and Down from 1 selects the maximum. Canceling leaves the entire batch in place. Storage holds 999 of each eligible item. Used TMs cannot be deposited.
- At Felicity Bank, select Store or Take. The editor starts at the largest possible transfer. Left and Right cycle through digits, Up and Down adjust the value, Z confirms and X cancels. You can carry 99,999 Poké and save 9,999,999. Info explains what happens on defeat.
- A positive entry limit applies to occupied slots at departure. A dungeon with a zero limit clears the bag and the entering team's held items after confirmation. A money ban clears carried cash. Deposit valuables first. The regular 20 slots are available for pickups during the trip.
- Giving up, being blown out, losing the leader, losing a required partner or failing an escort ends the expedition. Unsecured recruits leave. The bank, storage and items held by teammates at home are safe. Clearing the dungeon, leaving after completing a job or using an Escape Orb avoids the defeat penalty.
- When a job reward cannot fit, it goes to storage if possible. If both are full, choose an item to move or discard, or decline the reward.

## Cartridge comparison

Wigglytuff's dialogue table at `0xD79A4` contains 20 messages each for awake and asleep. For area IDs 1–57 the scene builder reads settings at `0x10AA90`, names at `0x1139D0` and descriptions at `0x113E30`. The club test compares all 57 prices, capacities and unlock methods with the campaign data. Check uses the team's mission encounter history and current members. The browser adapts the cartridge's windows and purchase flash, without reproducing the original sound cues. Sleepy dialogue follows the fugitive flag when the counter is invoked. There is no additional counter at camp.

The B24E shop table at `0xD5EC8` contains four groups of 23 messages, covering both brothers awake and asleep. The stage builder reads expressions 0, 1, 6 and 7 from `kao380` and the greeting glyphs from the font. The browser uses its own window layout, spells out Poké, and uses existing item descriptions without the cartridge's inline colors. The counters follow the existing campaign's stock rolls and sold-slot flags. No shop was added at Fugitive Camp.

The B24E table at `0xD49E0` supplies 15 bank messages per mode. The amount prompts are at `0xD49C0` and `0xD49D0`, and the balance labels at `0xDB724` and `0xDB72C`. The browser spells out Poké for the currency glyph and adapts the window positions to the realm canvas. The sleepy lines are available to the counter during the fugitive storyline. The existing camp map only offers storage.

The B24E pointer table at `0xD5404` supplies 20 messages each for Pokémon Square and Fugitive Camp. The scene builder decodes the two shoulder icons as L and R. The Square uses the normal dialogue portrait. Camp uses the sleepy script without a portrait. The browser groups items by type and retains quantity selection for stacks. Run `node tests/browser/rescue-storage.js` for the two counters.

The reference is the supplied B24E image with SHA-256 `ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68`. The ROM is excluded from this change.

Run `python tools/trace-rescue-inventory.py /path/to/B24E.gba` with Unicorn installed. Then run `node tests/rescue-inventory-test.js`. The Python tool executes the native Thumb routines with prepared RAM and unmodified instructions.

- At `0x08001248`, every slot gets a town RNG roll from 0 to 99, including empty slots. Rolls below 50 delete the entire slot. The routine compacts survivors, clears held items on active team members and zeros carried money. The test compares 64 seeds across three bag sizes. Its digest covers ordered survivors and quantities, final RNG state, cash, savings and active versus standby held items.
- At `0x080917B8`, a deposit adds the full quantity for projectile IDs 1 through 8 and one for other ordinary items. The trace checks IDs 1 through 239 and the saturation limit. The storage menu limits the selected quantity to the space available.
- The item order bytes come from the 32-byte records at ROM offset `0x30CC28`. Rebuild with `node tools/build-rescue-square.js /path/to/B24E.gba`.

Entry, reward fallback and partner rules were cross-checked against the corresponding pmd-red routines in run_dungeon.c, dungeon_info.c, code_801B60C.c and dungeon_misc.c. The integration checks also cover save migration, job rewards, temporary recruits, sticky duplicates, equipment, restricted entry and Escape Orbs.

## Scope

The native comparison starts at the defeat routine with a known RNG state. The campaign does not replay every preceding cartridge RNG call. The game's ordinary save and reload flow does not emulate cartridge quicksave penalties, link rescue or awaiting rescue. Existing campaign flags still control HMs, and individual move and item effects belong to audit step 5. The menus use the project's existing controls.

Legacy saves recover the stored Oran Berry count and equipped leader item. Original slot order is unavailable for saves containing only counters. These load in catalog order. Existing property set aside by an older in-progress expedition is returned on exit. Over-limit legacy bag counts remain available for deposit.

During regression testing, the randomized four-direction reachability check in `tests/rescue-dungeons-test.js` intermittently found an object outside the connected walkable tiles on zone 26 floor 54 and zone 46 floor 25. The stair check passed in both cases. A separate traversal passed all 1,491 floors. The failing seeds were not recorded, so the cause is unconfirmed.

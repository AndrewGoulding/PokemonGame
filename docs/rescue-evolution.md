# Luminous Cave and the postgame team

After clearing Sky Tower, go north from Pokémon Square to Whiscash Pond. Granbull and Whiscash explain the new cave. Return to the base, open **START → Team** or choose a dungeon to hear the partner's proposal. In a Friend Area, ask a resident to join the team before choosing **Make Leader**.

To evolve, choose a leader and send the others home with **Stand By**. Both original team members can stay in their Friend Areas. The current leader must be replaced before going on standby. Return alone to the island, face the opening to the left of Whiscash and interact. Select **Evolve** and offer up to two items. All offered items are consumed on success. Failed attempts leave them intact.

The team keeps the original base design. To protect character identities, the realm's quiz shortcut retires once the cave opens. Existing postgame saves can trigger the discovery by revisiting the pond or speaking with Whiscash. In-dungeon leader switching belongs to audit step 4.

## Individual progression

Evolution keeps level, stats, IQ and skills, moves, links, PP, Gummi bonuses and Friend Bow ownership. EXP moves to the start of the current level on the new growth curve. Future stat gains use the evolved species. Earlier species and evolution levels are retained for move recall. The name shown for each individual follows its species, with a number for duplicates.

The target habitat must be owned and have space. An individual already in that habitat can reuse its own slot. All 183 routes with a playable source in this roster share the source's habitat. The ROM also contains Munchlax → Snorlax. Munchlax is outside the playable roster. Nincada can leave a separate Shedinja when there is an extra slot. That copy has no held item.

## Evolution supplies

| Destination | Floor | Item |
|---|---|---|
| Solar Cave | B10F | Dive, replaced by a Link Cable if already owned |
| Wyvern Hill | 20F | Sun Ribbon |
| Northwind Field | 20F | Lunar Ribbon |
| Western Cave | B59F | Beauty Scarf |
| Grand Sea | B15F and B25F | Deepseascale and Deepseatooth |

For locked rooms, approach from the south with a Key. The room stays open on reload. The six floors above use the ROM floor generator's door, terrain and item positions. A duplicate prize yields a Link Cable. The existing bag and story flags represent ownership. The cartridge also checks general storage and other Pokémon's held items, which this realm does not yet model fully.

## Verification and limits

- Run `node tools/build-rescue-evolution.js B24E.gba` to regenerate the 184 evolution rules and T01P07 cave background. The extractor checks the ROM digest. Monster records begin at 0x08357B98 with evolution fields at offset 0x34.
- Run `python tools/trace-rescue-evolution.py B24E.gba` with Unicorn installed to reproduce the reference digest. It executes the Thumb routine at 0x0808F468 with six inputs for each record. The habitat query is held constant at owned and empty. The 1,104 target decisions match `node tests/rescue-evolution-test.js`. Habitat refusal, capacity, progression, party behavior and save reloads have separate application tests.
- `tests/browser/rescue-evolution.js` checks that a solo Bulbasaur can enter, evolve into Ivysaur, save and return as leader. The pond and office route is covered by `tests/browser/rescue-locations.js`.
- The pret/pmd-red disassembly helped identify the two successive scenario gates, the party menu, the evolution record copy at 0x0808F798 and the room data. The realm condenses the original story triggers and dialogue. The cave uses the extracted background with a static palette. Cutscene timing, the complete town RNG sequence that determines Wurmple's branch and frame-by-frame effects have not been matched to a full playthrough.

An optional B24E battery save after the credits but before visiting Whiscash Pond would help check event order. A save immediately before evolving Wurmple with the input sequence would help test town RNG synchronization.

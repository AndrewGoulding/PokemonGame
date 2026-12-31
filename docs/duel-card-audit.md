# Duel Monsters card audit

The original 24 boosters contain 1,968 cards. The new **Duel Memories** booster adds 143 at duelist level 15, for **2,111 obtainable cards**. Its price and nine-card pull rules match the other level 15 boosters. It contains 63 Common, 43 Rare, 20 Super Rare, 11 Ultra Rare and 6 Secret Rare cards.

In the [per-card results](duel-card-audit.csv), filter Status by **added** to see the new cards with their game IDs, print dates and episode references. **Existing** marks cards that were already obtainable. Availability checks cover every booster card. The tests exercise selected printed effects and interactions. They do not certify every ruling or verify the complete behavior of all legacy cards.

## How the list was checked

* Compared normalized booster names with [YGOPRODeck release data](https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes). Used the earlier available OCG or TCG date through the Japanese finale on September 29, 2004. All 1,952 named matches in that date range already had a booster. Excluded tokens, skills and an unnamed placeholder. Dates are reported as supplied and can reflect reprints.
* The other 16 original entries include three prize cards without database matches (Masahiro, Tomohiro and Yasushi), three Rise of Destiny cards with later recorded dates (The Creator, Mokey Mokey King and Ballista of Rampart Smashing), and ten with original-series episode links.
* Scanned links and deck lists across [episode 1](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Episode_001) through [episode 224](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Episode_224). Followed anime pages to their main card pages for additional names. For example, Absorb Spell maps to Spell Absorption. Checked Silent Swordsman LV5 and LV7 and Holactie separately. Spider Web, Card Guard and Dark Illusion have misleading same-name matches. Black Illusion is the relevant printing for the last one.
* Episode references are leads. A link may be a cameo or mention, and missing links or alternate names can hide cards. Phantom Gryphon appears as a character in episode 147 and was not counted as a duel card. Excluded unprinted anime effects, movies and spin-offs. The Konami ID can be used to look up a [printed rule](https://www.db.yugioh-card.com/yugiohdb/card_search.action?request_locale=en).
* The new pack reuses three catalog IDs for Spell Absorption and both Silent Swordsmen. New IDs are appended to preserve saves. Newly drawn cards use original monogram crests. Run `node tests/duel-memories-test.js` and `node tests/duel-pack-balance-test.js` to verify pack integration.

## Using the new effects

Select your Graveyard with A to use eligible Main Phase effects. Response prompts cover triggers such as Electromagnetic Turtle. For a Special Summon from the Extra Deck using a monster on the field, select that monster and choose the summon in its menu.

The engine resolves some triggered effects directly and handles grouped summons one monster at a time. Response ordering, simultaneous triggers, copying effects and unusual immunity combinations may differ from tournament rulings.

## Verification

* `node tests/duel-memories-test.js` checks every CSV entry against its game ID, booster and playability, then exercises selected effects, including multi-card sequences and end conditions.
* `node tests/duel-battle-timing-test.js` checks Battle Phase menus and response timing. `node tests/duel-pack-balance-test.js` checks unlocks, rarity and pack behavior.
* `node tests/duel-memories-simulation.js` runs 100 seeded AI duels using the new booster. This is a crash and loop check. It cannot prove that every possible ruling is correct.

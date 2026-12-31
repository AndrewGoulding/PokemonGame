# Dungeon controls and action timing

Open **Start → Moves** to choose a move, register it, face a direction, attack, wait or switch to an eligible teammate. The gold arrow shows the current direction. Dungeon actors use the eight-direction AX animations where available.

Use **Team** for tactics and IQ skills. **Others** includes game options, Quicksave or Give Up, the message log, mission objectives, hints, rules and unlocked jobs. **Ground** reopens the stairs or the item underfoot. On Tiny Woods B3F, take the stairs and choose **Proceed** to reach Caterpie in the clearing.

| Input | Dungeon action |
| --- | --- |
| Arrow keys or WASD | Move in eight directions. Hold two perpendicular directions to move diagonally. |
| Hold R with directions | Wait for a diagonal input. |
| Hold C with directions | Turn without spending a turn. |
| Z or A button | Attack ahead, speak to an adjacent teammate or check the tile for a trap. |
| L + Z or V | Use this leader's set move or linked group. |
| X + Z or period | Wait while the leader has Belly remaining. |
| Hold X while moving | Run while the leader has Belly remaining. |
| Start → Items | Select a projectile or Blast Seed to use it in the direction shown. |

Wild enemies occupy their tiles during combat. The leader can move away, attack or choose another action on the next input. Movement, attacks and waiting share the team and enemy turn scheduler. Leader changes require the campaign's team formation unlock and the dungeon's switch flag. The camera moves to the new leader's tile. HP, effects and held items stay with the individual.

## Checks against the supplied B24E ROM

Run `python tools/trace-rescue-actions.py /path/to/B24E.gba` with Python Unicorn. Run `node tests/rescue-actions-test.js` for the corresponding runtime checks.

- The native input decoder at `0x0805DFCC` was executed for all 16 direction masks. The table at `0x08109D30` supplies the switch permission byte at offset 8 of each 16-byte dungeon record. Eighteen of the 98 entries allow switching.
- The five speed rows at `0x080F6860` cover 24 fractional turns. The prior scheduler first diverged in the second phase of turn zero, when the double-speed actor was missing. The test compares every phase of the six-turn cycle. Wind counts leader actions independently of completed cycles.
- At seeds 1, 43, 98765 and 123456789, single-target Tackle knockouts with no remaining actors match the neutral, unarmored hit RNG fixtures in `tests/rescue-rom-trace-test.js`. The test compares draw limits and final RNG state. This isolates one action from later AI decisions.
- The gameplay tests cover corner blocking, ranged targeting, occupied tiles, projectile use, PP, EXP, waiting, recovery of a selected move on reload, and leader changes. The Chromium input test is `tests/browser/rescue-actions.js`.

## Step 9 dungeon turns

Run `node tools/audit-rescue-rom.js /path/to/B24E.gba` to compare the live calculations with the supplied revision. The ROM is only needed for the audit.

- Attack plus move power and defense use the 21 stage entries at `080F504C` and `080F50A0`. The base damage calculation uses 16 fractional bits, a quadratic term and a 1–999 clamp. The team bonus uses level times `0xAAAA`. The enemy bonus uses a third of adjusted attack. A regular attack halves damage. The older JSON examples supply stat inputs only.
- Entering a wall costs the leader five additional Belly points. B24E checks the terrain type and leader flag at `0806A664` and subtracts five at `0806A67C`. The Mobile Scarf also permits attacks through walls. Super Mobile digs out the tile.
- Belly drain uses the multipliers at `080F54F4`. Stamina Band and Energy Saver each reduce the normal rate to 75% and together reduce it to 50%. Chains of two, three and four moves spend another 1, 2 and 4 Belly respectively, even with Tight Belt.
- Leaders, teammates and roaming enemies share species terrain permissions. A delayed teammate first checks the preceding teammate’s last four tiles. If that trail no longer helps, followers can search up to 12 steps for a route beside their target. They recheck terrain, occupied tiles and IQ restrictions each turn. A diagonal blocked by a corner does not count as being beside the target. The search limit is a gameplay approximation. The minimap saves explored rooms and corridor squares per floor. Enemy and pickup markers depend on current visibility and detection effects.
- Uproar Forest B9F repairs missing reachable Chestnuts before replaying collected items. Seed 440 covers the empty roll. This is a gameplay safeguard.

### Enemy and partner turns

Both sides use the move records at `083679A0` and the regular attack weights at `080F4E22`. The usual order is to draw a slot, check eligible directions and fall back to a regular attack if allowed. Weak-Type Picker evaluates move types against reachable targets first. PP Checker protects linked moves with one use left. Status Checker avoids redundant effects, and Keep your distance suppresses attacks.

Quick Attack can reach a foe through a teammate. False Swipe leaves 1 HP. Recoil uses the attacker's maximum HP. Flail and Reversal become stronger at lower HP, while Water Spout and Eruption lose power. The ROM audit checks all four HP bands at `080F51A4`, the charge and Facade modifiers at `080F4F48`, and the low-HP ability multiplier at `08106F0C`.

- `node tests/rescue-enemy-test.js` compares seeded slot selection and random draws with recorded B24E results. These comparisons use controlled visibility and terrain.
- `node tests/rescue-ai-test.js`, `node tests/rescue-iq-test.js` and `node tests/rescue-effects-test.js` exercise targeting, tactics, move conditions and damage.
- `node tests/browser/rescue-regroup.js` uses keyboard waits and movement to check that a separated partner rounds a hairpin, stops beside the leader and resumes following.
- `node tests/browser/rescue-ai-combat.js` uses two controlled corridor encounters. A keyboard command triggers False Swipe and the partner's Quick Attack. The second seed exercises a miss and Struggle recoil.

The tests cover selected interactions. Exp. Go-Getter uses the game's reward estimate, and partner movement around obstacles, simultaneous status conditions and ability interactions can still differ from B24E.

### Status combinations and abilities

The B24E routine at `0806ABAC` checks separate actor fields for sleep (`A8`), burns, poison or paralysis (`AC`), freezing or petrification (`B0`), and confusion, cringing or infatuation (`BC`). The game preserves the original save fields for the first condition. Additional conditions use independent timers in `fx.extra`. Waking up, thawing and targeted cures leave unrelated conditions active.

A floor change clears temporary conditions on the leader and allies. Loading a save on the same floor preserves them. B24E describes the floor transition cure for bad poison, poison and burns at `0x111637`, `0x11170B` and `0x1117AF`. The leader keeps the HP already lost and can regenerate again once poison clears.

The burn, poison, bad poison and paralysis routines check Synchronize at `0807634E`, `08076530`, `08076700` and `08077860`. Each scans eight neighbors and checks for opponents. The game applies immunities to each recipient and prevents a second propagation. Trace, Role Play and Skill Swap recheck status immunities when abilities change.

Guts, Marvel Scale and Shed Skin use the status check at `08070A58`. The game recognizes harmful timers such as Taunt, binding and Perish Song. Beneficial screens and Ingrain alone do not trigger these abilities. The ROM checks establish field locations, selected durations and ability branches. The browser still approximates turn timing, especially secondary effects without a duration roll, and does not reproduce every interaction between movement restrictions.

- `node tools/audit-rescue-rom.js /path/to/B24E.gba` compares selected Thumb instructions and duration tables against the game without running the ROM.
- `node tests/rescue-effects-test.js` covers simultaneous conditions, save reload, immunities, ability changes and recovery.
- `node tests/browser/rescue-status.js` uses the set-move and wait keys to poison a sleeping Abra, check Synchronize, and verify that poison persists after waking.

### Chromium playthroughs

Run each command from the project root with the same Playwright and Chromium setup as the other browser tests.

```sh
node tests/browser/rescue-walkthrough.js 0 1
node tests/browser/rescue-walkthrough.js 1 1
node tests/browser/rescue-walkthrough.js 2 1
node tests/browser/rescue-walkthrough.js 3 2
node tests/browser/rescue-walkthrough.js 4 1
node tests/browser/rescue-walkthrough.js 5 6
node tests/browser/rescue-walkthrough.js 7 20
node tests/browser/rescue-fugitives.js 7 20
node tests/browser/rescue-walkthrough.js 8 24
node tests/browser/rescue-fugitives.js 8 24
node tests/browser/rescue-walkthrough.js 9 12
node tests/browser/rescue-fugitives.js 9 12
node tests/browser/rescue-walkthrough.js 11 14
node tests/browser/rescue-fugitives.js 11 14
node tests/browser/rescue-walkthrough.js 13 4
```

Each dungeon walkthrough starts from a separate first-floor save with Charmander and Squirtle. The first argument selects the dungeon and the second sets the seed. The test reads the board to plan a route and sends keyboard input for movement, combat, waits and prompts. Screenshots go to `/tmp/rescue-route-<zone>-<seed>`.

| Dungeon | Starting level | Floors | Checks |
| --- | ---: | ---: | --- |
| Tiny Woods | 5 | 3 | Clear flag and confirmed team name after reload |
| Thunderwave Cave | 7 | 5 | Clear flag |
| Mt. Steel | 12 | 9 | Skarmory |
| Sinister Woods | 18 | 13 | Team Meanies and access to Silent Chasm |
| Silent Chasm | 18 | 9 | Jumpluff and access to Mt. Thunder |
| Mt. Thunder | 24 | 10 + 3 | Peak floor numbering, Zapdos and access to Great Canyon |
| Great Canyon | 24 | 12 | Xatu, return to base and Lapis Cave still locked |
| Lapis Cave | 24 | 14 | Return to camp and access to Mt. Blaze |
| Mt. Blaze | 28 | 12 + 3 | Peak floor numbering, Moltres and access to Frosty Forest |
| Frosty Forest | 29 | 9 + 5 | Articuno, Absol joining and access to Mt. Freeze |
| Mt. Freeze | 30 | 15 + 5 | Absol on every floor, Ninetales and return to base |

The saves include the earlier story milestones. Sinister Woods and Mt. Thunder start with two Reviver Seeds each. The walkthroughs from Great Canyon through Mt. Freeze start with four each. Squirtle leads on Mt. Blaze. Magnemite stays behind during the escape and returns to the party after Mt. Freeze. Absol joins after Articuno and accompanies the team up Mt. Freeze.

For zones 7, 8, 9 and 11, run `rescue-fugitives.js` after the walkthrough with the same arguments. It reloads the resulting `finish.json` from the screenshot directory. After Great Canyon it walks to Whiscash Pond, hears the legend, returns to Pokémon Square for Gengar's accusation and follows the team to camp. Each continuation uses the north trail and checks the first floor and active party of the next dungeon. The full dungeon runs use independent entrance saves.

At the north trail or under START → Dungeons, answer the partner’s readiness question, then choose the main route or the detour. “Not yet” returns to camp. Run `node tests/browser/rescue-camp.js` to decline, take Rock Path, give up, check the retry conversation and enter Lapis Cave.

### Uproar Forest and base construction

Run `node tests/browser/rescue-uproar.js` after the Mt. Freeze walkthrough. An optional first argument supplies a different Mt. Freeze completion save. The test starts at the Post Office with two active Tiny Woods jobs and one new listing. It rescues all three clients, accepts Wynaut’s notice, clears the Mankey room and visits the builders. It checks refusal, both deliveries and the finished team room. Screenshots and checkpoints go to `/tmp/rescue-uproar`. For example, `node tests/browser/rescue-uproar.js checkpoint jobs` continues after the rescue jobs.

The three Mankey occupy tiles 401, 403 and 458 of fixed room 11. On the first visit, defeating the last one completes the dungeon. Subsequent visits let the team gather more Chestnuts on B9F without repeating the fight.

### Magma Cavern and the rescue of Team ACT

Run `node tests/browser/rescue-magma.js` after the Uproar Forest walkthrough. The optional first argument is a completed base save. The fixture credits the four jobs needed for the first meeting and prepares two active Tiny Woods jobs. The browser walks to both meetings, rescues both clients, plays through Magma Cavern and the Pit, then checks for the Teleport Gem and access to Sky Tower.

The test saves screenshots and JSON in `tests/browser/out/magma` or `MAGMA_OUT`. To resume, run `node tests/browser/rescue-magma.js checkpoint ready` for the unlocked departure, or replace `ready` with a saved floor such as `floor23`. Floor numbers count all 23 cavern floors followed by the three Pit floors. A checkpoint taken after entering a floor skips that floor’s opening dialogue on reload. Use `node tests/browser/rescue-magma.js checkpoint magma` after a clear to reload the completed save and confirm Sky Tower is offered.

The test keeps the starting save’s party and supplies. Results depend on the dungeon seed and team strength. The verified clear used level 38 Charmander and Squirtle, level 30 Magnemite and 12 Reviver Seeds at departure. The level 30 starters reached Groudon on a retry and lost the fight.

### Sky Tower and the first postgame morning

Run `node tests/browser/rescue-sky.js` after the Magma Cavern walkthrough. The first argument can supply another Magma Cavern completion save with Charmander as leader and Ember available. The test keeps that team’s levels and inventory. It checks the 25 main floors and nine Summit floors, fights Rayquaza, exits the credits viewer and accepts the save prompt. It then reloads the page, continues the saved game, visits Whiscash Pond and returns to the base to unlock leader selection.

The verified party left base with level 38 Charmander and Squirtle, level 30 Magnemite and 11 Reviver Seeds. After a loss, the team retried Summit 9F with Smokescreen and regular attacks. The ROM uses tileset 35 for the climb and the fixed b71emap0 map for Rayquaza’s arena.

Screenshots and checkpoints go to `tests/browser/out/sky` or `SKY_OUT`. Use `node tests/browser/rescue-sky.js checkpoint floor25` to resume the climb. With a Summit 9F save, `checkpoint floor34` runs the Rayquaza fight and checks that the reunion and END card appear in order before the save prompt. Use `checkpoint credits` to test the epilogue save, or `checkpoint ending` to start from the base after the morning conversation.

### Stormy Sea and the Buried Relic lead

Run `node tests/browser/rescue-sea.js` with the Sky Tower walkthrough’s postgame save, or pass a path to a comparable save as the first argument. The route uses Charmander with Scratch and Smokescreen. It talks to Medicham, Lombre and Whiscash, takes the south trail, descends all 40 floors, fights Kyogre and checks the mailbox and both conversations needed to open Buried Relic.

Screenshots and checkpoints go to `tests/browser/out/sea` or `SEA_OUT`. Use `node tests/browser/rescue-sea.js checkpoint floor35` to resume a descent. Other checkpoints include `dive` before departure and `sea` after a clear.

The ROM uses tileset 0 through B15F and 49 from B16F through B39F. B40F uses fixed room 22 and the 24 × 24 cell map b74emap0. The ROM audit checks the floor count, tilesets, spawn and 600 HP. Rebuild the sheets with `node tools/build-rescue-cells.js B24E.gba --cells-only`.

### Buried Relic and Mew

Run `node tests/browser/rescue-relic.js` with the Stormy Sea route’s `relic.json`, or pass another first-visit save as the first argument. The walkthrough expects Charmander with Ember and Smokescreen, and enough supplies to survive 99 floors. It pursues Mew when present. For a full descent use a team without Final Island so that recruiting Mew cannot end the run early.

To reproduce the endurance run, use `node tests/browser/rescue-relic.js path/to/relic.json --seeded` with Charmander, Squirtle and Magnemite. This starts at B1F with a copy of the save, the trio at level 70, 17 Reviver Seeds and dungeon seed 14. The B37F spawn check still requires the Music Box.

The route writes checkpoints in `tests/browser/out/relic` or `RELIC_OUT`. Resume with `node tests/browser/rescue-relic.js checkpoint floor35` to replay Registeel and assembly. Use Select to examine the quest items in the bag. They do not take up regular slots. The Music Box replaces the individual parts in that list.

Run `node tests/browser/rescue-mew.js` to check both answers to the recruitment prompt in Chromium. Its starting save uses dungeon seed 14, B37F, level 100 Charmander, Final Island and the Friend Bow. It places the team beside the generated Mew with the random stream set to 2 for a repeatable offer. Declining keeps the party in the dungeon. Accepting keeps Mew and returns the party to base.

### Solar Cave, Northern Range and Pitfall Valley

Run `node tests/browser/rescue-solar.js path/to/buried.json` from the base after the Buried Relic walkthrough. The fixture makes Squirtle the leader of the level 70 trio, packs two Keys and 12 Reviver Seeds and sets the purse to 11,000 Poké on a copy. The route uses Chromium keyboard input to recover the B10F Link Cable, Waterfall and Surf, buy Southern Island, hear the theft report, fight Latios and rescue Latias. It declines the first two offers to check the warning, accepts on the third prompt and checks both recruits after serialization and reload. Set `SOLAR_ACCEPT=1` to accept immediately.

Screenshots and checkpoints go to `tests/browser/out/solar` or `SOLAR_OUT`. Resume with `node tests/browser/rescue-solar.js checkpoint north25` or substitute a stage such as `solar10`, `island`, `robbery`, `north` or `valley25`. Use `checkpoint recover` for a separate B10F replay with Dive removed from a copy of the checkpoint. This checks that the missing HM replaces the duplicate reward and consumes one Key.

### Legendary birds and Silver Trench

Run `node tests/browser/rescue-birds.js path/to/valley.json` from the base after the Pitfall Valley walkthrough. A copy starts with Squirtle alone at level 100 holding a Friend Bow, 12 Reviver Seeds and six Apples. This leaves room for a four-star recruit. The browser accepts boss offers and declines ordinary recruits. A missed bird roll sends the team back up the mountain. With this setup each bird has a 640 in 1,000 chance to offer to join after an eligible victory.

Screenshots and saves go to `tests/browser/out/birds` or `BIRDS_OUT`. Resume with `node tests/browser/rescue-birds.js checkpoint Zapdos13`, substituting another checkpoint such as `Moltres15`, `Articuno`, `briefing`, `island` or `Lugia75`. A boss checkpoint retains the dungeon random state. Set `BIRDS_WAIT=1` to spend one turn waiting at the start of a resumed floor.

Silver Trench has single-room Monster Houses on B15F, B35F, B55F and B75F. The route heads for the stairs when the path is clear. If traps spoil the Apples, Grimy Food restores 30 Belly but can poison, immobilize, burn, paralyze or lower both attacking stats.

### Meteor Cave

Run `node tests/browser/rescue-meteor.js path/to/Lugia.json` from the Silver Trench walkthrough. The test replaces the bag in a copy with three Reviver Seeds and retains the held Friend Bow. It talks to Blastoise, hunts the mirage before seeking the stairs on each of B1F through B19F and accepts a recruitment offer at B20F. After recruitment, a team carrying the Clear Wing returns to Xatu in Great Canyon and checks access to Fiery Field.

Screenshots and saves go to `tests/browser/out/meteor` or `METEOR_OUT`. Resume with `node tests/browser/rescue-meteor.js checkpoint briefing` or substitute `Deoxys15`, `Deoxys20` or `Deoxys`. The B20F checkpoint preserves the dungeon random state. Set `METEOR_STEP=Right` to open with a step to the right on resuming a floor. Use `METEOR_WAIT=1` to wait a turn if Belly is above zero. An eligible win with the level 100 leader and Friend Bow has a 24% recruitment chance. To try a new expedition after a missed offer, resume from the returned team's `Deoxys` save after storing excess items.

### Rainbow Wing and Mt. Faraway

Run `node tests/browser/rescue-wing.js path/to/Xatu.json` from the Great Canyon return after the Meteor Cave walkthrough. A copy starts with Squirtle leading and 14 Reviver Seeds, four Apples and two Keys. The walkthrough checks each first victory, the next destination, the wing changes and Spinda’s farewell after Mt. Faraway. Recruitment requires later visits.

Set `WING_OUT` to override `tests/browser/out/wing`. Resume with `node tests/browser/rescue-wing.js checkpoint Entei25` or another saved floor or return such as `Raikou`, `Suicune30` or `Ho-Oh`.

### Western Cave and Mewtwo

Run `node tests/browser/rescue-western.js path/to/Ho-Oh40.json` with a summit checkpoint from the Rainbow Wing test. The fixture prepares a rematch with Rainbow Peak, Cryptic Cave, Spinda’s farewell and a stocked bag. Keyboard controls recruit Ho-Oh, hear Charizard’s report and depart from the base. Set `WESTERN_OUT` to change the save and screenshot directory.

Use `node tests/browser/rescue-western.js checkpoint NAME` with one of these saves.

- `Mewtwo25` or another numbered checkpoint resumes the descent.
- `treasure` uses the report save with a Key to check the Beauty Scarf on B59F.
- `report` starts a shorter first visit on B98F using the unlocked destination.
- `Mewtwo` uses the first clear, adds Sky Blue Plains to the fixture, and starts the rematch on B98F. After recruitment the team visits Whiscash Pond.
- `recruited` checks the empty room and automatic return to base.
- `pond` continues the meetings, with Tiny Woods trips between days, through acceptance of the Wish Cave rescue.

### Wish Cave

Run `node tests/browser/rescue-wish.js "tests/browser/out/western/Save Medicham.json"` from the accepted SOS. The test prepares supplies and training, checks the level and money reset, then plays through B20F with keyboard input. Use `node tests/browser/rescue-wish.js checkpoint Medicham10` to resume a saved floor. Set `WISH_OUT` to change the output directory for both tests.

Run `node tests/browser/rescue-jirachi.js` after the rescue. The test prepares a level 90 leader and Mt. Moonview, then starts on B50F for the replacement stone and B98F for the final encounter. To repeat individual branches, pass one or more of `stone recruit empty sleep 0 1 2 3 4` in that order. The empty room uses the save from recruitment. The numbered routes decline recruitment and select wishes in menu order.

These are checkpoint tests. They do not measure the difficulty of reaching B99F from level 1.

### Gengar and Gardevoir

Run `node tests/browser/rescue-gengar.js path/to/recruit.json` from the Jirachi recruitment save. The test supplies Reviver Seeds and Apples to the existing team. It uses the bulletin, clears Tiny Woods twice to advance the days and visits the Square between outings. It checks Gengar’s guest slot on both sections of Mt. Freeze and all 19 floors of Murky Cave. After the judgment it checks the Mobile Scarf, declines Gardevoir’s invitation once and accepts it on the next conversation. It reloads the serialized roster to check for duplicates.

Set `GENGAR_OUT` to change the output directory. Use `node tests/browser/rescue-gengar.js checkpoint summit15` to resume at the Mt. Freeze checkpoint approach. Other saves include `notice`, `day1`, `day2`, `Escort`, `summit`, `"Murky escort"`, `curse10` and `curse`. These runs use the high-level leader from the preceding route.

## Optional postgame browser checks

Use a level 100 Gardevoir route save and the browser test dependencies.

```sh
CHROMIUM=/usr/bin/chromium node tests/browser/rescue-forest.js path/to/Gardevoir.json 62
CHROMIUM=/usr/bin/chromium node tests/browser/rescue-forest.js path/to/Gardevoir.json 58
CHROMIUM=/usr/bin/chromium node tests/browser/rescue-postgame.js path/to/Gardevoir.json
```

The first two checks prepare supplies and a companion, depart from the base, check the level, party, money and inventory restrictions, and climb to 2F. A separate 98F checkpoint uses a temporary level 90 leader. Keyboard input handles the final stairs and events. Purity Forest checks refusal, reconsideration, recruitment, a return visit and the saved roster. These are partial runs of the 99-floor dungeons.

The third check prepares the required Friend Areas and invitations and plays the last two floors of each remaining optional route and postgame Dojo maze. Append numeric dungeon IDs to run a subset. Set `FOREST_OUT` or `POSTGAME_OUT` to redirect screenshots and saves.

In a dungeon, selecting a new piece of equipment from the bag returns the previous item to the bag, even with all 20 slots full. A sticky held item must be cleansed first. Swapping out a Mobile Scarf immediately removes its wall access.

### Continuous 99-floor runs

Start from a postgame save at the base entrance (17, 22) with an unlocked, uncleared destination. The following examples use an Alakazam already on the roster. Omit the last argument to use the current leader.

```sh
CHROMIUM=/usr/bin/chromium node tests/browser/rescue-endurance.js path/to/base.json 62 Alakazam
CHROMIUM=/usr/bin/chromium node tests/browser/rescue-endurance.js path/to/base.json 58 Alakazam
```

The test uses the game's random expedition seed and the save's supplies. It accelerates browser animation and timers, sends keyboard events, and routes through terrain revealed on the minimap. The player can use ordinary bag items and moves. A defeat ends the attempt. Each run must visit 1F through 99F in order, return to the base with the original level and earn the clear flag. Purity Forest also requires Celebi on the roster. Use a separate `ENDURANCE_OUT` directory for each attempt to keep its screenshots and any successful `clear.json`.

The continuous Chromium checks used separate pre-departure saves with a solo level 16 Alakazam. Both runs began at level 1 with zero money. Joyous Tower allowed 14 Reviver Seeds, four Apples and a Pass Scarf. Purity Forest started with an empty bag. On the successful Forest run, the leader replaced a Zinc Band with a Pass Scarf found on 39F and accepted Celebi on 99F. Reloading the two results confirmed each clear and the leader’s original level. The Forest save contained one level 45 Celebi in Healing Forest. These are observed outcomes. Random floors and drops can result in defeat even with the same starting roster.

## Campaign boss rooms

On Sinister Woods 13F, Medicham, Gengar and Ekans appear from left to right. Defeating the last opponent starts the story sequence. Earlier saves retain each enemy’s HP, PP and defeat state. The ROM audit decodes the room data independently using the repeat counts from `080511F0` and the species table at `080F6D20`.

Skarmory, Zapdos, Moltres, Articuno, Groudon and Rayquaza fight on the floor grid. Face the boss and use the normal attack or set move keys. Moving, waiting and using items give the other actors their turns. A knockout advances the story after the turn resolves, including when an ally finishes the fight during a step.

The B24E fixed-room spawn call at `08051998` gives the species ID and tile. Matching the encounter species keeps Diglett and Alakazam out of the enemy list. Skarmory has its normal level 10 HP. The other five have 300, 400, 450, 500 and 600 HP respectively. The ROM audit reads the HP arguments passed to `08086A70`. These overrides apply only to the boss on that floor.

- `node tests/rescue-campaign-bosses-test.js` checks positions, HP, saved damage, PP, status and an ally defeating Skarmory.
- `node tests/browser/rescue-bosses.js` starts separate boss-room saves with level 40 Squirtle and Pikachu. It uses keyboard input and checks each clear flag. These fixtures test progression, not recommended party levels.
- `node tests/browser/rescue-walkthrough.js 2 1` plays Mt. Steel from the first floor with a level 12 party and checks that the summit fight stays on the grid.

## Postgame boss rooms

The same grid controls apply to 13 postgame encounters. The B24E audit checks the boss HP values against the arguments passed to `08086A70`.

| Boss | HP |
| --- | ---: |
| Jirachi | 350 |
| Regirock, Regice, Registeel | 450 |
| Kyogre, Latios, Entei | 600 |
| Suicune, Raikou | 650 |
| Lugia, Ho-Oh | 800 |
| Mewtwo | 900 |
| Deoxys | 950 |

The Regis guard B15F, B25F and B35F in Buried Relic. Each victory advances one floor. Defeating Jirachi with a Wish Stone and declining recruitment opens the wish menu. When prizes land on the floor, collect them before taking the warp. Reloading a saved wish preserves the remaining prizes.

- `node tests/rescue-postgame-bosses-test.js` checks the 13 encounters, Kyogre recruitment, Jirachi rewards and compatibility with older wish saves.
- `node tests/browser/rescue-bosses.js 19 20 21 23 26 27:15 27:25 27:35 29 34 35 37 60` uses independent level 75 boss-room saves to test combat and progression. This skips the approach floors and overrides temporary levels.

## Remaining differences

The comparisons cover the input decoder, schedule, switch flags and selected combat draws. They do not establish an identical multi-turn cartridge replay for every party, status, move and enemy. Other group encounters still have a separate exit. Full move, item, trap and fixed-room effects are tracked under step 5. The project uses its own menu layout, keyboard shortcuts and camera transitions.

## Dungeon sprites and move playback

Run `node tools/build-rescue-sprites.js /path/to/B24E.gba` with the US/Australian Red Rescue Team ROM from the project root. The compiler checks the revision, reads the monster and effect archives and writes the individual atlas scripts in `assets/world/rescue/actors`. The browser loads these on demand. It does not need the ROM.

The renderer uses AX direction order, variable frame durations, per-pose offsets, and launch and impact flags. The move table at 0x080BDBC4 and species overrides at 0x080C183C select the attack animation. Object effects use 0x080B9CC4 and the EFO archives. The field camera maps 16 logical pixels to 24 screen pixels per cell. Sprites are drawn at their native resolution after that transform. Movement history stays off the save file.

- `node tests/rescue-sprites-test.js` checks the generated frame references, atlas dimensions, effect links and dungeon species.
- `node tests/browser/rescue-sprites.js` exercises browser decoding, directional poses and move effects.
- `node tests/browser/rescue-turn.js` checks follower motion history, damage and EXP ordering.
- `node tests/browser/rescue.js` and `node tests/browser/rescue-dungeons.js` exercise Tiny Woods and Thunderwave Cave with scripted positioning near encounters and exits.

Run `node tools/build-rescue-presentation.js /path/to/B24E.gba` to rebuild the display tables, HUD tiles, status graphics, pose anchors and eight EFB backgrounds. The same ROM revision is required. The browser loads the anchors in groups of 32 species and decodes each background on first use.

- The move table references five backgrounds across 17 moves. Slot zero runs before the attack and slot one starts at launch. The weather table at 0x080F67EC selects backgrounds for sand, rain, hail and snow plus a sun object effect.
- The two AX position sets for status icons follow each pose. The overhead symbols rotate every 61 frames and the ice overlay plays separately. The atlas includes all 29 status entries. Only conditions produced by the simulation appear during normal play.
- The HUD uses the dungeon floor, level and HP tiles with a 96-pixel maximum gauge. The quiz choice selects the palette on new saves. Older saves use the default palette. Belly appears when low or during weather.
- Story actors use the ground pose table at 0x08117F64 and the seven reaction tracks in FX1. The director still depends on the cues extracted for each scene.
- `node tests/browser/rescue-presentation.js` checks move and weather backgrounds, icon visibility, reaction tracks, HP scaling, reduced motion and staged Psychic playback in Tiny Woods.

The browser extends the 160-line effects into the 192-line viewport. Canvas blending, the minimap, message boxes, projectile paths, faint fades and some scene timing still differ from the cartridge. The automated checks do not compare every scene frame or play every floor.

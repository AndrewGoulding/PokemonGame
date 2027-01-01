"""Rebuild the verified Timed Duels from an extracted USA Duel Academy GBA file.

Run from the repository root. Only board data is exported, never game code.
"""
import json
import struct
import sys
from pathlib import Path

from duel_puzzle_data import catalog

rom = Path(sys.argv[1]).read_bytes()
assert rom[172:176] == b'BYGE'
BASE = 0x08000000
TABLE = 0x17E3AB8

# Exclude GX printings even if the engine happens to know the name. The
# original series used Gearfried the Swordmaster, Release Restraint and
# Re-Fusion before their later releases. Lightning Vortex has an early ID.
def gx_card(number):
    return number == 5217 or (number >= 6233 and number not in {6251, 6270, 6273})


# No verified turn-one win under the realm's normal rules. Keep original
# board numbers so adding a solution later never renumbers saved clears.
unverified = {
    21: 'Toon summoning and attack restrictions',
    35: 'requires the opponent to open with Scapegoat',
    52: 'Ring of Destruction',
    59: 'Catapult Turtle',
    64: 'Des Dendle leaves before its token trigger',
    70: 'Catapult Turtle',
    71: 'Ring of Destruction',
    78: 'Catapult Turtle',
    82: 'Ring of Destruction',
    83: 'Catapult Turtle',
    91: 'field spell coexistence and Catapult Turtle',
    96: 'revival links and Special Hurricane',
    99: 'no verified lethal line against Master of Oz',
}

# Card numbers used by the retained boards, independent of realm ordering.
names = {
    4007: 'Blue-Eyes White Dragon',
    4008: 'Mystical Elf',
    4010: 'Baby Dragon',
    4011: 'Ryu-Kishin',
    4012: 'Feral Imp',
    4015: 'Shadow Specter',
    4016: 'Blackland Fire Dragon',
    4023: 'Right Leg of the Forbidden One',
    4024: 'Left Leg of the Forbidden One',
    4025: 'Right Arm of the Forbidden One',
    4026: 'Left Arm of the Forbidden One',
    4027: 'Exodia the Forbidden One',
    4028: 'Summoned Skull',
    4030: 'Skull Servant',
    4064: 'Kuriboh',
    4101: 'Crass Clown',
    4103: 'Dragon Zombie',
    4120: 'White Magical Hat',
    4172: 'Mysterious Puppeteer',
    4223: 'Black Skull Dragon',
    4310: 'Axe of Despair',
    4317: 'Black Pendant',
    4340: 'Umi',
    4342: 'Dark Hole',
    4354: 'Swords of Revealing Light',
    4368: 'Millennium Shield',
    4374: 'Shadow Ghoul',
    4386: 'Blue-Eyes Ultimate Dragon',
    4421: 'Mechanicalchaser',
    4426: 'Cyber-Stein',
    4431: 'Thunder Dragon',
    4434: 'Magician of Faith',
    4507: 'Man-Eater Bug',
    4518: 'Cannon Soldier',
    4529: 'The Bistro Butcher',
    4533: 'Milus Radiant',
    4538: 'Gemini Elf',
    4547: 'Hane-Hane',
    4557: 'Dark Elf',
    4608: 'Penguin Soldier',
    4655: 'Hibikime',
    4663: 'Megamorph',
    4716: 'Crab Turtle',
    4719: 'Meteor Black Dragon',
    4737: 'Relinquished',
    4740: 'Thousand-Eyes Restrict',
    4753: 'Gazelle the King of Mythical Beasts',
    4757: 'Gear Golem the Moving Fortress',
    4758: 'Jinzo',
    4761: 'The Fiend Megacyber',
    4766: 'Dark Magician Girl',
    4772: 'Pinch Hopper',
    4788: 'Total Defense Shogun',
    4795: 'Copycat',
    4802: 'Black Illusion Ritual',
    4812: 'Graceful Charity',
    4818: 'Scapegoat',
    4821: 'Card Destruction',
    4842: 'Monster Reborn',
    4856: 'Tribute to the Doomed',
    4860: 'Change of Heart',
    4880: 'Wall of Illusion',
    4887: 'Mirror Force',
    4891: 'Heavy Storm',
    4898: 'Snatch Steal',
    4901: 'Delinquent Duo',
    4905: 'Rush Recklessly',
    4909: 'Mystical Space Typhoon',
    4910: 'Giant Trunade',
    4911: 'Painful Choice',
    4915: 'Giant Rat',
    4917: 'UFO Turtle',
    4921: 'Giant Germ',
    4924: 'Shining Angel',
    4926: 'Mother Grizzly',
    4929: 'Sonic Bird',
    4930: 'Mystic Tomato',
    4936: 'Luminous Spark',
    4937: 'Mystic Plasma Zone',
    4951: 'DNA Surgery',
    4953: 'Backup Soldier',
    4954: 'Attack and Receive',
    4956: 'Ceasefire',
    4961: 'Skull Invitation',
    4963: 'Nobleman of Crossout',
    4965: 'The Shallow Grave',
    4966: 'Premature Burial',
    4989: 'Call of the Haunted',
    5004: 'Vorse Raider',
    5005: 'Ring of Destruction',
    5015: 'Luminous Soldier',
    5026: 'Maiden of the Aqua',
    5031: 'Injection Fairy Lily',
    5033: 'Arsenal Bug',
    5037: 'Slate Warrior',
    5059: 'Gearfried the Iron Knight',
    5110: 'Lightning Blade',
    5114: 'Torrential Tribute',
    5116: 'Multiplication of Ants',
    5129: 'Limiter Removal',
    5134: 'Gravity Bind',
    5137: 'Hayabusa Knight',
    5145: 'Goblin Attack Force',
    5147: 'Wingweaver',
    5164: 'Spring of Rebirth',
    5195: 'Amazoness Archer',
    5203: 'Empress Mantis',
    5208: 'St. Joan',
    5209: 'Darklord Marie',
    5212: 'United We Stand',
    5213: 'Mage Power',
    5214: 'Offerings to the Doomed',
    5219: "The Portrait's Secret",
    5225: 'The Dark Door',
    5231: 'Temple of the Kings',
    5242: 'Mystical Beast of Serket',
    5245: 'Zombyra the Dark',
    5251: 'Soul of Purity and Light',
    5256: 'Gilasaurus',
    5284: 'Amazoness Swords Woman',
    5311: 'Fatal Abacus',
    5317: 'Throwstone Unit',
    5318: 'Marauding Captain',
    5323: 'Exiled Force',
    5330: 'The Warrior Returning Alive',
    5334: 'Spear Dragon',
    5349: 'Luster Dragon #2',
    5350: 'Emergency Provisions',
    5353: 'Kaiser Glider',
    5411: 'Gora Turtle',
    5414: 'Dark Dust Spirit',
    5420: 'Giant Axe Mummy',
    5422: 'Guardian Sphinx',
    5423: 'Pyramid Turtle',
    5426: 'Don Zaloog',
    5427: 'Des Lacooda',
    5431: 'Book of Taiyou',
    5432: 'Book of Moon',
    5484: 'Newdoria',
    5501: 'Dragon Master Knight',
    5502: 'Five-Headed Dragon',
    5504: 'X-Head Cannon',
    5509: "Gravekeeper's Spy",
    5512: "Gravekeeper's Spear Soldier",
    5516: "Gravekeeper's Cannonholder",
    5542: 'Curse of Aging',
    5552: 'Y-Dragon Head',
    5555: 'Z-Metal Tank',
    5556: 'XYZ-Dragon Cannon',
    5562: 'Drillago',
    5578: 'People Running About',
    5579: 'Oppressed People',
    5580: 'United Resistance',
    5581: 'Dark Blade',
    5582: 'Pitch-Dark Dragon',
    5584: 'Decayed Commander',
    5585: 'Zombie Tiger',
    5586: 'Giant Orc',
    5594: 'Spell Canceller',
    5606: 'Autonomous Action Unit',
    5612: 'Kishido Spirit',
    5615: 'Huge Revolution',
    5657: 'Magical Scientist',
    5660: 'Tribe-Infecting Virus',
    5661: 'Des Koala',
    5669: 'Big Bang Shot',
    5695: 'Granadora',
    5697: 'Shinato, King of a Higher Plane',
    5701: 'Exodia Necross',
    5713: 'Gyaku-Gire Panda',
    5719: 'D.D. Warrior Lady',
    5721: "Shinato's Ark",
    5723: 'Contract with Exodia',
    5762: 'Archfiend Soldier',
    5769: 'Iron Blacksmith Kotetsu',
    5780: 'Tsukuyomi',
    5781: 'Legendary Flame Lord',
    5783: 'Incandescent Ordeal',
    5816: 'Crimson Ninja',
    5821: 'Sasuke Samurai #3',
    5830: 'Fenrir',
    5872: 'Mad Dog of Darkness',
    5876: 'Blazing Inpachi',
    5883: 'Sacred Crane',
    5886: 'Balloon Lizard',
    5887: 'Dark Driceratops',
    5893: 'Amphibious Bugroth MK-3',
    5898: 'Mataza the Zapper',
    5905: 'Smashing Ground',
    5908: 'Salvage',
    5909: 'Ultra Evolution Pill',
    5919: 'DNA Transplant',
    5922: 'Invader of Darkness',
    5950: 'Metal Armored Bug',
    5964: 'Blowback Dragon',
    5968: 'Piranha Army',
    6000: 'Marshmallon',
    6025: 'Theban Nightmare',
    6043: "Man-Thro' Tro'",
    6047: 'Order to Charge',
    6079: 'Pyramid of Light',
    6087: 'Andro Sphinx',
    6088: 'Sphinx Teleia',
    6089: 'Theinen the Great Sphinx',
    6115: 'Element Dragon',
    6118: 'Masked Dragon',
    6123: 'Enraged Muka Muka',
    6124: 'Hade-Hane',
    6125: 'Penumbral Soldier Lady',
    6138: 'Fusion Weapon',
    6139: 'Ritual Weapon',
    6142: 'Spirit Barrier',
    6150: 'The Tricky',
    6174: 'Bokoichi the Freightening Car',
    6176: 'The Creator',
    6177: 'The Creator Incarnate',
    6212: 'Back to Square One',
    6213: 'Monster Reincarnation',
    6223: 'Chain Burst',
    6251: 'Gearfried the Swordmaster',
    6270: 'Release Restraint',
}
ids = {k: catalog.index(name) for k, name in names.items()}


def read_board(number):
    address, = struct.unpack_from('<I', rom, TABLE + (number - 1) * 20)
    lp, foe, _, _, cards, count, links, nlinks = struct.unpack_from(
        '<HHHHIIII', rom, address - BASE)
    records = [struct.unpack_from('<HBBHH', rom, cards - BASE + i * 8)
               for i in range(count)]
    if any(gx_card(k) for k, *_ in records) or number in unverified:
        return None

    players = [dict(lp=v, zones=[], hand=[], deck=[], grave=[], banished=[], fusion=[])
               for v in (lp, foe)]
    locations = {}
    counts = [0, 0]
    for k, area, pos, flags, unused in records:
        assert unused == 0
        owner = area & 1
        ref = owner * 128 + counts[owner]
        counts[owner] += 1
        if area < 22:
            side = pos & 1
            slot = area // 2 + pos // 2
            locations[ref] = [side, slot]
            zone = [slot, ids[k], flags & 1, (flags >> 1) & 1]
            if owner != side:
                zone.append(owner)
            players[side]['zones'].append(zone)
        else:
            pile = {22: 'fusion', 24: 'deck', 26: 'grave', 30: 'hand'}[area & ~1]
            # The GBA record puts Cyber-Stein's Fusion in the main deck.
            if number == 37 and k == 4386:
                pile = 'fusion'
            players[owner][pile].append(ids[k])

    equips = []
    for i in range(nlinks):
        kind, source, target, _ = struct.unpack_from('<4H', rom, links - BASE + i * 8)
        assert kind == 72
        equips.append(locations[source] + locations[target])
    tier = 'begin' if number <= 40 else 'inter' if number <= 80 else 'advance'
    return dict(id=f'gx_{number}', tier=tier, players=players, equips=equips)


boards = [board for i in range(1, 101) if (board := read_board(i))]
Path('data/duel-gx.js').write_text(
    '// Generated by tools/import-gx-puzzles.py\nwindow.DUEL_PUZZLES.push(\n'
    + ',\n'.join(json.dumps(board, separators=(',', ':')) for board in boards)
    + '\n);\n')

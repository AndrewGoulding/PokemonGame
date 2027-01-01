"""Build Nightmare Troubadour puzzles from the supplied USA .nds (requires ndspy)."""
import json
import struct
import sys
from pathlib import Path

import ndspy.rom
from duel_puzzle_data import catalog, parse_puzzle

rom = ndspy.rom.NintendoDSRom.fromFile(sys.argv[1])
assert rom.idCode == b'AYGE'
props = rom.getFileByName("bin/CARD_Prop.bin")
index = rom.getFileByName("bin/CARD_Indx_E.bin")
strings = rom.getFileByName("bin/CARD_Name_E.bin")
names = {}
for i in range(len(props)//8):
    cid = struct.unpack_from('<H', props, i*8)[0] & 8191
    offset = struct.unpack_from('<I', index, i*8)[0]
    names[cid] = strings[offset:].split(b'\0')[0].decode('cp1252')

# Modern print names and references absent from NT's own internal index.
# Match by Konami ID, including cases where an unrelated alias also exists.
names.update({
    4051: 'Wattkid',
    4088: 'Red-Eyes Black Dragon',
    4176: 'Spirit of the Harp',
    4223: 'Black Skull Dragon',
    4262: 'D.D. Warrior',
    4586: 'Patrol Robo',
    4630: 'High Tide Gyojin',
    4667: 'Crush Card Virus',
    4727: 'Black Magic Ritual',
    4778: 'Spikebot',
    4792: 'Gamma the Magnet Warrior',
    4834: 'Magical Arm Shield',
    4892: 'Gryphon Wing',
    4916: 'Senju of the Thousand Hands',
    4918: 'Flash Assailant',
    4919: 'Karate Man',
    4923: 'Spear Cretin',
    4929: 'Sonic Bird',
    4973: 'Darkfire Soldier #1',
    4975: 'Darkfire Soldier #2',
    4977: 'Cyber Falcon',
    4979: 'Flying Kamakiri #2',
    4980: 'Sky Scout',
    4981: 'Oni Tank T-34',
    4982: 'Overdrive',
    5034: 'Cipher Soldier',
    5044: 'Rigorous Reaver',
    5136: 'Girochin Kuwagata',
    5137: 'Hayabusa Knight',
    5138: 'Bombardment Beetle',
    5139: '4-Starred Ladybug of Doom',
    5143: 'Skull Mariner',
    5144: 'The All-Seeing White Tiger',
    5146: 'Island Turtle',
    5147: 'Wingweaver',
    5196: 'Crimson Sentry',
    5203: 'Empress Mantis',
    5204: 'Cure Mermaid',
    5223: 'Magic Formula',
    5226: 'Earthbound Spirit',
    5231: 'Temple of the Kings',
    5251: 'Soul of Purity and Light',
    5253: 'Aqua Spirit',
    5254: 'The Rock Spirit',
    5257: 'Tornado Bird',
    5260: 'Maryokutai',
    5285: 'Makyura the Destructor',
    5355: 'Shrink',
    5367: 'Silent Doom',
    5680: 'Hidden Spellbook',
    5719: 'D.D. Warrior Lady',
    5752: 'Magical Dimension',
    6003: 'Shield Crush',
    6006: 'Legacy of Yata-Garasu',
})
used = set()


def lookup(cid):
    used.add(cid)
    return catalog.index(names[cid])


def puzzle(file):
    return parse_puzzle(file, rom.getFileByName(file), lookup)


rows = [puzzle(f'deck/{tier}_{n:02}.ydq') for tier in ('begin','inter','advance') for n in range(1,13)]
assert len(used) == 453

# Keep the source IDs and LP. Adapt only the starting cards where NT's
# historical rulings or this realm's Toon rules would block a solution.
states = {row['id']: row['players'][0] for row in rows}


def replace_zone(state, old, new, *, face=None):
    zone = next(z for z in state['zones'] if z[1] == catalog.index(old))
    zone[1] = catalog.index(new)
    if face is not None:
        zone[2] = face


def set_card(state, slot, name, *, from_hand=False):
    assert all(z[0] != slot for z in state['zones'])
    no = catalog.index(name)
    if from_hand:
        state['hand'].remove(no)
    state['zones'].append([slot, no, 0, int(slot < 5)])
    state['zones'].sort()


# Combine ATK instead of activating Ring during the player's own turn.
replace_zone(states['begin_06'], 'Ring of Destruction', 'Gift of the Martyr')
# Preserve a WATER monster with 1600 DEF for Shield & Sword and Star Boy.
replace_zone(states['begin_08'], 'Toon Alligator', 'Unshaven Angler')
# Contract requires exactly one Level for Relinquished. Move the original
# Dark Magician to the GY for Dark Magician Girl and draw the deck's Copycat.
player = states['inter_04']
player['hand'].remove(catalog.index('Dark Magician'))
player['grave'].append(catalog.index('Dark Magician'))
player['deck'].remove(catalog.index('Copycat'))
player['hand'].append(catalog.index('Copycat'))
# Toon Gemini Elf was Set on a previous turn with Toon World active.
# Ultimate Offering can now provide a single high-ATK tribute for Turtle.
set_card(states['inter_08'], 2, 'Toon Gemini Elf', from_hand=True)
replace_zone(states['inter_08'], 'Toon World', 'Toon World', face=1)
# Makyura can enable Rope of Life. Both revivals are already Set.
set_card(states['advance_07'], 7, 'Call of the Haunted', from_hand=True)
states['advance_07']['deck'].remove(catalog.index('Call of the Haunted'))
set_card(states['advance_07'], 8, 'Call of the Haunted')
# Leave room to play Book of Moon before Temple enables The Spell Absorbing
# Life. Cemetary Bomb was already Set, so it needs no second Temple use.
player = states['advance_10']
player['zones'].remove([9, catalog.index('Temple of the Kings'), 1, 0])
player['hand'].append(catalog.index('Temple of the Kings'))
set_card(player, 9, 'Cemetary Bomb', from_hand=True)

Path('data/duel-puzzles.js').write_text('// Generated by tools/import-duel-puzzles.py\nwindow.DUEL_PUZZLES=[\n' +
    ',\n'.join(json.dumps(row, separators=(',', ':')) for row in rows)+'\n];\n')

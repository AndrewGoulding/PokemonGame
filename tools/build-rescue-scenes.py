"""Extract selected single-player message runs from the supplied US B24E cartridge.
Usage: python3 tools/build-rescue-scenes.py B24E.gba [--check]
Offsets identify the first message operand. Indices count message commands,
including unselected branches. Actor slots are local to each cutscene.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

rom = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(rom).hexdigest() != 'ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68':
    sys.exit("Expected the US/Australia Red Rescue Team ROM (B24E)")

scenes = {}


def messages(start):
    for i in range(start, start + 60000, 16):
        op, high, actor = rom[i-12:i-9]
        if high or op not in (0x32, 0x33, 0x34, 0x35, 0xd0):
            continue
        p = int.from_bytes(rom[i:i+4], 'little') - 0x8000000
        if not (i < p < i+60000 and p % 4 == 0):
            continue
        msg = rom[p:rom.index(0, p)].decode('latin1').strip().replace('\n', ' ')
        if len(msg) > 1 and msg.isprintable():
            yield op, actor, msg


def add(key, offset, ranges, names='', unknown=''):
    actors = ['@hero', '@partner', *names.split()]
    actors[1] = {'Whiscash':'Whiscash', 'Medicham':'Medicham', 'Lombre':'Lombre',
                 'Dive':'Whiscash', 'Legendary Island':'Moltres',
                 'Shiftry':'Shiftry', 'Relic rumor':'Lombre', 'Alakazam':'Alakazam',
                 'Save Medicham':'Ekans', 'Gardevoir':'Gardevoir', 'noRoom':'Gardevoir', 'beforeMagma':'Gardevoir'}.get(key, actors[1])
    commands = messages(offset)
    lines = scenes.setdefault(str(key), [])
    indices = []
    for part in ranges.split():
        a, *z = map(int, part.split('-'))
        indices.extend(range(a, (z or [a])[0]+1))
    for j, (op, actor, msg) in enumerate(commands):
        if j in indices:
            who = {0x33: '@hero', 0xd0: '@partner'}.get(op, '')
            if op == 0x33 and offset in (0x26ac5c, 0x2169d0, 0x26c2f4):
                who = 'Judge'
            if op == 0x34:
                who = unknown if actor == 255 else actors[actor]
            msg = re.sub(r'~([0-9a-fA-F]{2})', lambda m: bytes.fromhex(m[1]).decode('cp1252'), msg)
            msg = re.sub(r'#C.|#(?:R|\+|W|P)', '', msg)
            msg = re.sub(r'\$[mn](\d)', lambda m: '@species' if m[0]=='$m0' else actors[int(m[1])], msg)
            msg = msg.replace('$t', '@team')
            assert who != '-', (key, j, msg)
            line = ' '.join(((who + ': ' if who else '') + msg).split())
            assert not re.search(r'[~#$]', line), (key, j, line)
            lines.append(line)
        if j == indices[-1]:
            return
    raise ValueError(key)


add('awake', 0x22c690, '0-2 4 8-9 12-14 22 24-25 27-29 34', 'Butterfree Caterpie', 'Butterfree')
add(0, 0x22fe8c, '0-4', 'Caterpie')
add(0, 0x22eab4, '0-4 6-19', 'Butterfree Caterpie')
add(0, 0x1a0628, '0-3 12-18 34-35 42-43', 'Caterpie')
add(0, 0x1a24b8, '10-17')
add(0, 0x1a49a4, '1-8')
add(1, 0x2310fc, '0-4', 'Magnemite Magnemite Magnemite Magnemite')
add(1, 0x20fec0, '0-6')
add('Dugtrio', 0x21021c, '0-8')
add('Dugtrio', 0x1e8110, '4-15', 'Dugtrio Diglett Skarmory', 'Dugtrio')
add(2, 0x233458, '0-12', 'Diglett Skarmory Magnemite', 'Magnemite')
add(2, 0x1a799c, '1-7 12-17 20-25 30-32 34-36 51-52 55-64', 'Diglett Magnemite Dugtrio')
add('friends', 0x210604, '0-5')
add('friends', 0x13f6b0, '0-34', 'Wigglytuff Magnemite Magnemite')
add('friends', 0x141338, '0-11 16-19', 'Jumpluff Shiftry Lombre Alakazam')
add('Team Meanies', 0x1acdb0, '1-11 14-24 26-29', 'Gengar Ekans Medicham', 'Gengar')
add('Caterpie', 0x1aeeb4, '1-7 10-11 13-24 27 29', 'Gengar Ekans Medicham Caterpie','Caterpie')
add(3, 0x234e30, '1-8', 'Metapod', 'Metapod')
add(3, 0x1b0d24, '0-12 15-19', 'Caterpie Metapod')
add(3, 0x1b25dc, '3-6 9-19 21 23-25', 'Jumpluff Shiftry')
add(4, 0x237db8, '1-21', 'Jumpluff Shiftry - - Zapdos', 'Zapdos')
add(5, 0x23ac94, '4-13 18-29 32-42 49-53', 'Zapdos Alakazam Charizard Tyranitar Shiftry')
add(7, 0x23f004, '37-40 44-64 66-78', 'Xatu Gengar', 'Xatu')
add('Whiscash', 0x182fc4, '0-12 15-24', 'Ninetales @partner Gardevoir')
add('Whiscash', 0x210d24, '0-17', 'Gardevoir', 'Gardevoir')
add('Whiscash', 0x1ea150, '0-9', 'Gardevoir Whiscash')
add('Fugitives', 0x1485a0, '14-32 34-50 53-61', 'Gengar Lombre Bellsprout Snubbull Townsfolk Xatu Gardevoir')
add('Fugitives', 0x1bb7a8, '29-49 52-55 65-72 75-77', 'Alakazam - - Caterpie')
add('departure', 0x1c0378, '0-8 12-20 23-27', 'Caterpie - Diglett - Magnemite','Caterpie')
add(8, 0x24625c, '0-4')
add(9, 0x24991c, '2-3 6-10 27-29 32-36 41-43 47-55', 'Moltres')
add(11, 0x24fd30, '12-17 29-46 48-51 53-62', 'Articuno Absol', 'Absol')
add(11, 0x21eee0, '0-12', 'Gardevoir')
add(13, 0x2596e4, '0-28 35-37 40-49 56-57 61-77 79-85', 'Alakazam Charizard Tyranitar Ninetales Gardevoir','Ninetales')
add(13, 0x14dca0, '31-32 38-41 44-53 58-60 70 74-82 84-92', 'Gengar Diglett Lombre Bellsprout Caterpie - - Pelipper')
add(13, 0x21195c, '0-42', 'Gardevoir')
add('Punish bad Mankey', 0x18c82c, '5-13', 'Wynaut Wobbuffet')
add(42, 0x1cb9b0, '2-9 21-28 34-41 49-58 61-64 67-78', 'Wynaut Wobbuffet Mankey - - Caterpie')
add(42, 0x1d0518, '0-16', 'Wynaut Wobbuffet Mankey - - Caterpie')
add('base', 0x1d20d8, '1-8', 'Mankey')
add('base', 0x1d3dd0, '0-2 5-9', 'Wynaut Wobbuffet Mankey - - Caterpie')
add('Rescue party', 0x154890, '4-13 21-27 34-41 47 52-59', 'Lombre Shiftry Blastoise Octillery Golem - Alakazam Groudon')
add('Underground', 0x15a85c, '6-19 26-36 40-44 55 57-59 63-64 67-70 79-86 95-100', 'Lombre Shiftry Gengar Blastoise Octillery Golem Alakazam Groudon')
add('beforeMagma', 0x2130e8, '0-9 18-31')
add(15, 0x25ed34, '1-11', 'Groudon Alakazam Charizard Tyranitar')
add('star', 0x166cdc, '0-4 6-14 18-19 22-24', '- - - - - Rayquaza Alakazam Xatu')
add('dream', 0x2145c8, '0-43', 'Gardevoir')
add('gem', 0x22018c, '3-18', 'Alakazam Xatu')
add(17, 0x262fe8, '0-3 5-13', 'Rayquaza')
add('limbo', 0x22a2d4, '3-9 12-29', '- - Gengar')
add('saved', 0x221f6c, '7-9 13-16 21-23', '- Xatu')
add('farewell', 0x223dfc, '10-19 21-23 26-30 33-40 42 47', '- - - Gardevoir', 'Gardevoir')
add('loss', 0x228000, '12-14 17-25', 'Alakazam')
add('evolution', 0x186068, '2-24 27-32 36 38-39', 'Caterpie Metapod Whiscash Granbull Lombre')
add('formation', 0x1c8dfc, '0-7 25-28')
add('Smeargle', 0x18d824, '0-12', 'Smeargle')
add(53, 0x1d5d8c, '0-22 24-29', 'Smeargle Smeargle')
add('Medicham', 0x1d8308, '2-5')
add('Lombre', 0x16bcb0, '0-14')
add('Dive', 0x17e8c0, '0-11 13-15')
add('Kecleon robbery', 0x1da478, '0-6')
add('Clear Wing', 0x1e2f3c, '0-2 5-41', 'Spinda', 'Spinda')
add('Relic mail', 0x19c434, '2-9')
add('Relic rumor', 0x177b88, '0-5')
add('Shiftry', 0x1780c8, '0-5')
add('Alakazam', 0x16c58c, '0-4 6-7')
add('Kecleon robbery', 0x171dc4, '1-5 11-22', 'Kecleon - Persian Kangaskhan Alakazam')
add(29, 0x173410, '9-13 17-26 34-36 40-50', 'Kecleon - Alakazam Latios')
add(28, 0x175894, '0-15 25-31', 'Kecleon - Alakazam Latios Latias')
add('Legendary Island', 0x20d658, '0-13', 'Articuno Zapdos')
add('Meteor report', 0x1d8844, '10-28 31-42', 'Xatu Blastoise')
add('Red Hill', 0x23e3f8, '1-4 8-20', 'Xatu')
add(34, 0x264b14, '2-14', 'Entei')
add(37, 0x265930, '2-15', 'Raikou')
add(35, 0x2667b0, '2-18', 'Suicune')
add('Farewell', 0x16d9ac, '0-6 9-14', 'Spinda')
add('Western expedition', 0x16eab4, '28-39 42-50 59-60', 'Lombre Bellsprout Wynaut Wobbuffet Charizard Blastoise')
add('Pond', 0x17f9ac, '2-13', 'Medicham Ekans')
add('Pond plan', 0x180710, '0-8', 'Medicham Ekans')
add('Ekans', 0x181368, '0-7', 'Ekans')
add('Save Medicham', 0x18e110, '0-9')
add('Wish Stone', 0x1daa74, '0-9', 'Medicham Ekans')
add('Gengar missing', 0x18ec28, '3-11', 'Medicham Ekans')
add('Escort', 0x1dbc70, '2-7 12-13', 'Gengar')
add('9-Tail Crest', 0x2567b4, '0-18 22-37 40-42', 'Gengar Ninetales')
add('Murky escort', 0x1dc8b4, '1-5 8-12', 'Gengar')
add('dais', 0x26ac5c, '0-4 14-42', 'Gengar Gardevoir')
add('trial', 0x2169d0, '0-6', 'Gengar Gardevoir')
add('protect', 0x2169d0, '12-13', 'Gengar Gardevoir')
add('abandon', 0x2169d0, '16-18', 'Gengar Gardevoir')
add('curse', 0x2169d0, '14-15', 'Gengar Gardevoir')
add('understand', 0x2169d0, '29-30', 'Gengar Gardevoir')
add('caring', 0x2169d0, '31-36', 'Gengar Gardevoir')
add('hatred', 0x2169d0, '41-44', 'Gengar Gardevoir')
add('verdict', 0x2169d0, '55', 'Gengar Gardevoir')
# Menu prompts and answer strings are separate from message commands.
for name, offsets in {
    'motive': [0x217c5c, 0x217c44, 0x217c2c],
    'sacrifice': [0x217bb8, 0x217ba0, 0x217b80],
    'feelings': [0x217860, 0x217850, 0x217840],
}.items():
    scenes[name] = [' '.join(rom[i:rom.index(0, i)].decode('latin1').replace('#+', '')
                    .replace('~27', "'").replace('$n2', 'Gengar').replace('$n3', 'Gardevoir').split())
                    for i in offsets]
add(40, 0x26c2f4, '0-36', 'Gengar Gardevoir @hero Ninetales')
add(40, 0x1dd47c, '0-13', 'Gengar Gardevoir')

add('Gardevoir', 0x16b84c, '0-1')
add('noRoom', 0x16b84c, '3-5')
# Dungeon encounters use a different table. Each message header has
# the actor species ID at -8 and a ROM string pointer at -4.
def encounter(zone, boss, first, last, slots=None):
    names = ['@hero', '@partner', *(slots or [boss])]
    lines = scenes.setdefault('encounter' + str(zone), [])
    for i in range(first-4, last, 4):
        p = int.from_bytes(rom[i:i+4], 'little') - 0x8000000
        if not (first <= p <= last and i < p < i+600 and p % 4 == 0) or rom[i-2]:
            continue
        actor = int.from_bytes(rom[i-4:i-2], 'little')
        speaker = {426:'@partner', 50:'Diglett', 23:'Ekans', 65:'Alakazam',
                   333:'Medicham'}.get(actor, boss)
        line = rom[p:rom.index(0,p)].decode('latin1')
        line = re.sub(r'~([0-9a-fA-F]{2})', lambda m: bytes.fromhex(m[1]).decode('cp1252'), line)
        line = line.replace('\x81\x60\x81\xf4', '♪')
        line = re.sub(r'#C.|#(?:R|\+|W)', '', line).replace('#P',' ')
        line = re.sub(r'\$m(\d)', lambda m: names[int(m[1])], line)
        assert not re.search(r'[~#$]', line), (zone, line)
        line = ' '.join(line.split())
        assert line.isprintable(), line
        lines.append(line if zone == 62 else speaker + ': ' + line)
    assert lines, zone


encounter(2, 'Skarmory', 0x100774, 0x100b8c, ['Diglett', 'Skarmory'])
encounter(3, 'Gengar', 0x100dc8, 0x1010dc, ['Metapod', 'Gengar', 'Caterpie'])
encounter(6, 'Zapdos', 0x1014c8, 0x1017c0, ['Shiftry', 'Zapdos'])
encounter(10, 'Moltres', 0x101d98, 0x102114)
encounter(12, 'Articuno', 0x1025c0, 0x1028c4)
encounter(16, 'Groudon', 0x102e88, 0x103158, ['Groudon', 'Alakazam'])
encounter(18, 'Rayquaza', 0x10350c, 0x10382c)
encounter(42, 'Mankey', 0x103be4, 0x103d5c)
encounter(23, 'Mewtwo', 0x103eb0, 0x104014)
encounter(34, 'Entei', 0x10415c, 0x104204)
encounter(37, 'Raikou', 0x10445c, 0x1045bc)
encounter(35, 'Suicune', 0x10479c, 0x104920)
encounter(60, 'Ho-Oh', 0x104ae0, 0x104cc0)
encounter(29, 'Latios', 0x104e6c, 0x104f3c)
for depth, guard in [(15,'Regirock'), (25,'Regice'), (35,'Registeel')]:
    encounter('27-' + str(depth), guard, 0x104fe0, 0x104fe0)
encounter(26, 'Jirachi', 0x105444, 0x105518)
encounter(20, 'Lugia', 0x105e94, 0x105fe4)
encounter(19, 'Kyogre', 0x1060c8, 0x106288, ['Kyogre', 'Groudon'])
encounter(21, 'Deoxys', 0x1062c0, 0x10639c)
encounter(62, 'Celebi', 0x1063dc, 0x106448)

# 3C/2C grants a single item. Dive and Wish Stone are handled as quest
# flags by the existing HM and wish systems, not duplicate bag items.
rewards = {}
for zone, commands in {
    0: [0x22ee38, 0x22ee58, 0x22ee78], 1: [0x231310, 0x231320],
    2: [0x1a8630, 0x1a8640], 40: [0x1dd5a0],
}.items():
    rewards[zone] = []
    for i in commands:
        assert rom[i:i+4] == bytes.fromhex('3c2c0000')
        rewards[zone].append(int.from_bytes(rom[i+4:i+8], 'little'))
out = Path(__file__).resolve().parents[1] / 'data/rescue-scenes.js'
data = '// Generated by tools/build-rescue-scenes.py from B24E.\nwindow.RescueScenes=' + json.dumps(scenes, ensure_ascii=False, indent=2) + ';\n'
data += 'window.RescueSceneRewards=' + json.dumps(rewards) + ';\n'
if '--check' in sys.argv:
    if out.read_text() != data:
        sys.exit('Scene data differs from ROM extraction')
else:
    out.write_text(data)
print(len(scenes), 'events,', sum(map(len, scenes.values())), 'messages')

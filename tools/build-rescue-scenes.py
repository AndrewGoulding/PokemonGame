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


import struct
from bisect import bisect_right


def word(i):
    return struct.unpack_from('<I', rom, i)[0]


def ptr(i):
    return word(i) - 0x8000000


def point(i):
    return [None if rom[i+j+2] & 4 else rom[i+j]*8 + (rom[i+j+2] & 2)*2 for j in (0, 1)]


# GroundScriptHeader -> groups -> sectors -> GroundLivesData / station script.
# Keep each actor's own script address so cues can run concurrently.
sources = {}
tracks = {}
for map_id in range(229):
    header = ptr(0x11e258 + map_id*4)
    if header < 0:
        continue
    assert word(header) < 256
    for group in range(word(header)):
        g = ptr(header+4) + group*8
        players, stations = [], []
        for sector in range(word(g)):
            row = ptr(g+4) + sector*40
            for j in range(word(row)):
                a = ptr(row+4) + j*24
                kind = rom[a]
                species = word(0x11e63c+12*kind) >> 16
                if kind in (0, 1, 3, 6, 8, 33, 35):
                    species = -1
                elif kind in (2, 7, 34) or (kind==4 and (map_id in (196,199,202) or (map_id==1 and group in (43,46)))):
                    species = -2
                players.append([species, rom[a+1], *point(a+4), ptr(a+8), sector, kind])
                for slot in range(4):
                    script = ptr(a+8+slot*4)
                    if script > 0:
                        stations.append((script, len(players)-1))
            # Invisible camera controllers have their own position, movement
            # script and cue handlers, independent of the speaking actors.
            for j in range(word(row+16)):
                effect = ptr(row+20)+12*j
                if rom[effect]==0:
                    script=ptr(effect+8)
                    if script<0:
                        script=ptr(0x12f200+58*12)  # NORMAL_CAMERA
                    tracks.setdefault(f'{map_id}/{group}',[]).append(
                        [*point(effect+4),sector,script,ptr(header+8)])
            if word(row+32):
                stations.append((ptr(ptr(ptr(row+36))+8), -1))
        for script, index in stations:
            sources[script] = (map_id, group, players, index, ptr(header+8))

starts = sorted(sources)
sets = {}
beats = {}
exits = {}
voices = {}
# Two pairs of species share a style, so don't key the table by style.
talk = {species: style for style, species in struct.iter_unpack('<II', rom[0xb6994:0xb69bc])}
assert talk == {7:1, 158:1, 280:3, 152:3, 0:2}


def command(i):
    return struct.unpack_from('<BBhii', rom, i)


def movement(i, links):
    op, speed, arg, x, y = command(i)
    # Both SELECT_ENTITIES and the alternate entrance opcode run a sector.
    if op in (0x0c,0x0d) and arg == -1 and 0 < speed < 255:
        return ['enter', speed]
    if op == 0xdb and 0 < arg < 900:
        return ['wait', arg]
    if op in (0x22,0x23) and speed in (0,1) and -1 <= arg <= 600:
        return ['fade', 30 if arg < 0 else arg, op == 0x22, 0, speed]
    if op in (0x27,0x28) and arg in (1,5) and speed in (0,1) and -1 <= x <= 600:
        return ['fade', 30 if x < 0 else x, op == 0x27, y & 0xffffff, speed]
    if op == 0x97 and arg in (0,1,2):
        return ['shake', arg, x, y]
    if 0x98 <= op <= 0xa3 and not speed and (op <= 0x9a or arg > 0):
        # Groups of three select a moving actor, fixed point, or leader.
        return ['camera', (op-0x98)%3, (op-0x98)//3, arg]
    if op == 0x91 and 0 <= x < 8:
        return ['turn', x, speed, arg]
    if op == 0x92 and 0 <= x <= 5:
        return ['rotate', x, speed, arg]
    if op in (0x8e,0x93,0x94) and 0 <= x < 256 and y == 0:
        return ['look', x, speed, arg, op == 0x8e]
    if op in (0x90,0x95) and links > 0 and 0 <= x < 256:
        return ['lookAt', point(links+x*8), speed, arg, op == 0x90]
    if op == 0x8b:
        return ['face', arg, speed]
    if op == 0x88 and arg>0:
        return ['track',x,arg]
    if op == 0x6c and links>0 and 0<=x<256 and arg>0:
        return ['to',*point(links+x*8),arg,False,speed]
    if op == 0x89 and 0 <= x < 8 and 0 < arg <= 4096:
        return ['stride', x, speed, arg]
    if op == 0x58:
        return ['place',x,y,speed]
    if op == 0x59:
        return ['offset',arg,x,speed]
    if op == 0x60:
        return ['elevate',x,speed]
    if op in (0x5b,0x63,0x6b,0x7a,0x86) and links > 0 and 0 <= x < 256:
        dest = point(links+x*8)
        if op == 0x5b:
            return ['place', *dest, speed]
        if op in (0x7a,0x86):
            return ['glide', *dest, arg, op == 0x86]
        return ['to', *dest, arg, op == 0x63]
    if op in (0x61,0x62,0x69,0x6a) and 0 < arg <= 5120:
        return ['walk' if op in (0x62,0x6a) else 'to', x, y, arg, op < 0x69]
    # At Mt. Freeze both opponents move for the duration of the whiteout.
    if op == 0x72 and i in (0x2586d8,0x259050):
        return ['drift',x,y,arg,True]
    if op in (0x7e,0x84) and arg > 0:
        return ['slide',x,y,arg,op == 0x7e]
    if op in (0x68,0x70) and arg > 0:
        return ['height', x, arg]
    if op == 0x54:
        return ['pose', arg]
    if op == 0x56 and (x==0 or 88<=x<=94):
        return ['reaction',x]
    if op == 0xde:
        return ['endReaction']
    if op == 0xe8 and (32<=arg<=49 or arg==53):
        return ['call', arg]
    if op == 0xe3:
        return ['await', arg]
    if op == 0xe4 or (op == 0xe5 and i in (0x1d89a8,0x1d8cf8,0x1bbf3c,0x1bbf4c,0x1bc14c,0x258568,0x2585a8,0x259dc8,0x259df8,0x259e98)):
        return ['cue', arg]


def actor_actions(start, links, sector):
    # Cue handlers start at AWAIT_CUE. Stop at the next wait for a cue,
    # return, or another script, never interpret arbitrary following data.
    cues = {}
    actions = None
    if start <= 0:
        return cues
    if sector:
        # A newly loaded sector executes the actor's entry path before
        # its first AWAIT_CUE, including signals sent to the main script.
        actions = []
        cues['entry'] = [actions]
    for i in range(start+16, min(start+8192, len(rom)-16), 16):
        op, _, arg, _, _ = command(i)
        if op in (0xf6, 0xf0, 0xf1, 0xee, 0xef) or op == 0:
            break
        if op in (0xe3,0xe5):
            actions = []
            cues.setdefault(arg, []).append(actions)
        elif actions is not None:
            step = movement(i, links)
            if step:
                actions.append(['signal', arg] if op == 0xe4 else step)
    return cues


# Shared ground functions for turns, jumps and reactions. Each row of the
# function table contains its script pointer at +8.
functions = {}
for index in range(33,50):
    script = ptr(0x12f200+index*12)
    end = ptr(0x12f200+(index+1)*12)
    assert rom[end-16]==0xee
    functions[index] = [step for i in range(script+16,end-16,16) if (step:=movement(i,0))]


def variants(at, actors):
    if rom[at] != 0xd0:
        return
    first = at
    while rom[first-16] in (0xd0, 0xd1):
        first -= 16
    op, _, var, speaker, other = command(first-16)
    if not ((op == 0xcf and var == 38) or (op == 0xd8 and other == 38)) or speaker != 1:
        return
    rows = {}
    i = first
    while rom[i] in (0xd0, 0xd1):
        style = command(i)[2]
        p = ptr(i+12)
        msg = rom[p:rom.index(0,p)].decode('latin1')
        rows.setdefault(style, []).append(clean(msg, actors))
        i += 16
    return first, rows


def clean(msg, actors):
    msg = msg.replace('\x81\x60\x81\xf4', '♪')
    msg = re.sub(r'~([0-9a-fA-F]{2})', lambda m: bytes.fromhex(m[1]).decode('cp1252'), msg)
    msg = re.sub(r'#C.|#(?:R|\+|W|P)', '', msg)
    msg = re.sub(r'\$[mn](\d)', lambda m: '@species' if m[0]=='$m0' else actors[int(m[1])], msg)
    return ' '.join(msg.replace('$t','@team').split())


# Message face anchors are tile coordinates and a direction flag.
face_positions = [struct.unpack_from('<hhh',rom,0x107544+i*8) for i in range(21)]
portraits = {}
def portrait(key, n, at, start):
    op, _, slot, _, _ = command(at)
    if op in (0xd0,0xd1):
        slot = 1
    elif op == 0x33:
        slot = 0
    elif op == 0xd5:
        slot = command(at)[3]
    elif op != 0x34 or slot < 0:
        return
    expression = None
    for i in range(at-16,start-1,-16):
        code, mode, actor, value, _ = command(i)
        if code != 0x2e or actor != slot:
            continue
        if mode == 21:
            if expression is None:
                expression = value
        elif mode < len(face_positions):
            # A placement supplies an initial expression. Mode 21 updates
            # only that expression, including -2 to suppress the portrait.
            if expression is None:
                expression = value
            if 0 <= expression < 128:
                portraits.setdefault(str(key),{})[n] = [mode,expression]
            return


def stage(key, n, at, prev, actors):
    start = starts[bisect_right(starts, at)-1]
    map_id, group, players, index, links = sources[start]
    # Mailbox text belongs over the live yard. Group 101/0 contains the
    # alternative map entrances, not actors for the newspaper.
    if key in ('Relic mail','checkMail','firstRequest','askAgain','acceptFirst') or (at-start)%16 or not players:
        return
    portrait(key,n,at,start)
    ident = str(map_id)+'/'+str(group)
    if ident not in sets:
        sets[ident] = [[*a[:4], a[5], actor_actions(a[4], links, a[5]), a[6]] for a in players if a[0]]
    # Preserve the original waits and turns between consecutive messages.
    actions = []
    begin = prev+16 if prev is not None and prev >= start else start
    for i in range(begin, at, 16):
        if rom[i] in (0x32,0x33,0x34,0x35,0xd0,0xd1):
            actions.clear()
        else:
            step = movement(i, links)
            if step:
                actions.append(step)
    owner = sum(1 for a in players[:index] if a[0]) if index >= 0 and players[index][0] else -1
    beats.setdefault(str(key), {})[n] = [ident, owner, actions]
    # Capture the outgoing transition after the last line. Stop before a
    # choice, jump, another message, or a different actor script.
    tail = []
    for i in range(at+16, at+16*65, 16):
        op = rom[i]
        if i in sources or op == 0 or 0x32 <= op <= 0x39 or 0xb9 <= op <= 0xda or op >= 0xee:
            break
        step = movement(i, links)
        if step and step[0] in ('wait','fade','shake','camera'):
            tail.append(step)
        if step and step[0]=='fade' and not step[2]:
            exits.setdefault(str(key),{})[n] = tail
            break


def messages(start,notes=False):
    for i in range(start, start + 60000, 16):
        op, high, actor = rom[i-12:i-9]
        if high or op not in (0x32, 0x33, 0x34, 0x35, 0xd0):
            continue
        p = int.from_bytes(rom[i:i+4], 'little') - 0x8000000
        if not (i < p < i+60000 and p % 4 == 0):
            continue
        msg = rom[p:rom.index(0, p)].decode('latin1').strip().replace('\n', ' ')
        if notes:
            msg=msg.replace('\x81\x60\x81\xf4','♪')
        if len(msg) > 1 and msg.isprintable():
            yield op, actor, msg, i-12


# The ground director keeps one movement/portrait cue per message.
# Preserve the waits inside a message without splitting that cue.
groundSpeech = {}
partnerSpeech = {}
def formatted(text, actors):
    assert '#P' not in text, text
    return '\n'.join(clean(row.replace('#W','{wait}'), actors).replace('{wait}', '#W')
                     for row in text.strip().split('\n')).strip()

def ground_speech(key, index, at, actors, speaker):
    beat = beats.get(str(key), {}).get(index)
    if not beat and key not in ('roomPrompt','roomReady','noRoom','stillFull','spirit','towerView'):
        return
    start = ptr(at)
    text = rom[start:rom.index(0,start)].decode('latin1')
    prefix = speaker + ': ' if speaker else ''
    groundSpeech.setdefault(str(key), {})[index] = prefix + formatted(text, actors)
    # Partner lines have independent timings, even when the words match.
    if index in voices.get(str(key), {}):
        rows = partnerSpeech.setdefault(str(key), {})[index] = {}
        while rom[at-12] in (0xd0,0xd1):
            style = command(at-12)[2]
            p = ptr(at)
            rows.setdefault(style, []).append(formatted(rom[p:rom.index(0,p)].decode('latin1'), actors))
            at += 16


def add(key, offset, ranges, names='', unknown='', cries=None, prev=None):
    actors = ['@hero', '@partner', *names.split()]
    actors[1] = {'retellYes':'Whiscash', 'noChestnut':'Mankey', 'Whiscash':'Whiscash', 'Medicham':'Medicham', 'Lombre':'Lombre', 'seaStory':'Lombre',
                 'Dive':'Whiscash', 'Legendary Island':'Moltres',
                 'Freeze rumor':'Medicham', 'Ninetales rumor':'Ekans', 'Shiftry':'Shiftry', 'Relic rumor':'Lombre', 'Alakazam':'Alakazam',
                 'Save Medicham':'Ekans', 'Gardevoir':'Gardevoir', 'noRoom':'Gardevoir', 'beforeMagma':'Gardevoir'}.get(key, actors[1])
    commands = messages(offset,notes=key in ("Pond plan","Save Medicham","Wish Stone"))
    lines = scenes.setdefault(str(key), [])
    indices = []
    for part in ranges.split():
        a, *z = map(int, part.split('-'))
        indices.extend(range(a, (z or [a])[0]+1))
    for j, (op, actor, msg, at) in enumerate(commands):
        if j in indices:
            if cries and j in cries:
                prev = cries[j]
                assert command(prev)[0]==0x36 and prev<at
                raw(key,prev+12)
            who = {0x33: '@hero', 0xd0: '@partner'}.get(op, '')
            if op == 0x33 and offset in (0x26ac5c, 0x2169d0, 0x26c2f4):
                who = 'Judge'
            if op == 0x34:
                who = unknown if actor == 255 else actors[actor]
            msg = clean(msg, actors)
            choice = variants(at, actors)
            if choice and choice[0] == at:
                first, rows = choice
                voices.setdefault(str(key), {})[len(lines)] = rows
            stage(key, len(lines), at, prev, actors)
            ground_speech(key, len(lines), at+12, actors, who)
            prev = at
            assert who != '-', (key, j, msg)
            line = ' '.join(((who + ': ' if who else '') + msg).split())
            assert not re.search(r'[~#$]', line), (key, j, line)
            lines.append(line)
        if j == indices[-1]:
            return
    raise ValueError(key)


# Some scripts share earlier strings. Follow their operands directly.
questions, cards = {}, {}
def operand(at, actors):
    p = ptr(at)
    assert 0 <= p < len(rom)
    return clean(rom[p:rom.index(0, p)].decode('latin1'), actors)


def raw(key, at, speaker='', actors=('@hero','@partner','Gengar'), prev=None):
    lines = scenes.setdefault(str(key), [])
    if rom[at-12] == 0x39:
        # Preserve the preceding WAIT instruction between narration cards.
        prev = command(at-28)
        cards.setdefault(str(key), {})[len(lines)] = prev[2] if prev[0] == 0xdb else 0
    else:
        stage(key, len(lines), at-12, prev, actors)
        ground_speech(key, len(lines), at, actors, speaker)
    lines.append((speaker + ': ' if speaker else '') + operand(at, actors))


def narrate(key, at, count, actors=('@hero','@partner','Mankey','Wobbuffet','Mankey')):
    for i in range(at, at+count*16, 16):
        assert rom[i-12] == 0x39, hex(i)
        raw(key, i, actors=actors)


def menu(key, at, refusal=None, accept=None, actors=()):
    assert rom[at-12] == rom[at+4] == 0xd9
    choices = [operand(i, actors) for i in (at, at+16)]
    questions.setdefault(str(key), {})[len(scenes[str(key)])-1] = [choices, [accept, refusal]]


def question(key, at, refusal, speaker, accept=None):
    assert rom[at-12] == 0xd5
    raw(key, at, speaker, ('@hero','@partner','Gengar','Wobbuffet','Mankey','Caterpie','Townsfolk','Golem','Alakazam'))
    menu(key, at+16, refusal, accept)


narrate('awake', 0x22c33c, 5)
add('awake', 0x22c690, '0-2 4 6 8-9 12-18 20 22-34', 'Butterfree Caterpie', 'Butterfree')
add(0, 0x22fe8c, '0-4', 'Caterpie')
add(0, 0x22eab4, '0-4 6-19', 'Butterfree Caterpie')
add(0, 0x1a0628, '0-3 12-18 26', 'Caterpie')
invite = len(scenes['0'])-1
add('refuse', 0x1a0628, '28 30 32', 'Caterpie')
add(0, 0x1a0628, '34-35 42-43', 'Caterpie')
# B01P01 groups 18-20. The player regains control at the mailbox.
add(0, 0x1a24b8, '0-2 5-31')
add('checkMail',0x1a4178,'0-1')
scenes['mailTag']=[operand(i,[]) for i in (0x1a4310,0x1a4320)]
scenes['checkLetter']=[operand(0x1a42c0,['@hero'])]
add('firstRequest',0x1a49a4,'0-9')
menu('firstRequest',0x1a4ae4)
add('askAgain',0x1a49a4,'10-11')
add('acceptFirst',0x1a49a4,'12')
# First visits and repeat attempts use separate ground groups. Some retry
# operands point backwards to first-visit strings, so read each script in
# order instead of scanning for new strings with messages().
def entrance(key, first, last, names, floor=None):
    actors = ['@hero','@partner',*names.split()]
    lines = scenes.setdefault(key, [])
    prev = None
    for at in range(first-12,last,16):
        op,_,slot,_,_ = command(at)
        if op not in (0x33,0x34) and not (op==0xd0 and slot==1):
            continue
        speaker = '@partner' if op==0xd0 else actors[2 if slot==-1 else slot]
        stage(key,len(lines),at,prev,actors)
        prev = at
        choice = variants(at,actors)
        if choice and choice[0]==at:
            voices.setdefault(key,{})[len(lines)] = choice[1]
        ground_speech(key,len(lines),at+12,actors,speaker)
        lines.append(speaker+': '+operand(at+12,actors))
    if key.startswith(('entry','return','cloudArrival')) and last!=0x2361f4:
        # Keep moving after the final speech, including across partner
        # variants of different lengths. The station owns the next map.
        ident,owner,_ = beats[key][0]
        _,_,players,_,links = sources[starts[bisect_right(starts,last)-1]]
        # Partners walk in from outside the initial viewport alongside
        # the hero. Their first cue assumes their entry offset was applied.
        for j,actor in enumerate(players[1:],1):
            if actor[0]:
                sets[ident][j][5] = actor_actions(actor[4],links,True)
        exit_steps = []
        for i in range(last+4,last+640,16):
            if rom[i]>=0xee:
                break
            if step:=movement(i,links):
                exit_steps.append(step)
        assert ['cue',3] in exit_steps
        beats[key]['departure'] = [ident,owner,exit_steps]
    if floor:
        for i, text in groundSpeech.get(key,{}).items():
            groundSpeech[key][i]=text.replace('$d0',str(floor))
        for group in [lines]+[row for table in (voices,partnerSpeech) for variants_ in table.get(key,{}).values() for row in variants_.values()]:
            group[:] = [line.replace('$d0',str(floor)) for line in group]

# Ordinary returns. Group 6 uses separate pair and solo sectors.
entrance('ordinaryLoss',0x19f0c4,0x19f0d4,'')
entrance('ordinaryEvening',0x19f434,0x19f444,'')
raw('soloEvening',0x19f600)
raw('nextMorning',0x1e2550)
# NEXT_SAVE2_FUNC defaults to No. B01P02A group 3 calls INIT_SLEEP_FUNC
# and WAKEUP_FUNC. Use the common south-facing wake for all leaders.
raw('ordinarySave',0x120d08)
scenes['ordinaryOptions']=[operand(i,[]) for i in (0x120d18,0x120d28)]
assert scenes['ordinaryOptions']==['Yes','*No']
scenes['ordinaryOptions'][1]='No'
stage('ordinaryWake',0,0x1e2648,None,['@hero'])
wake_steps=beats['ordinaryWake'][0][2]
assert ['call',53] in wake_steps
wake_steps.extend([movement(0x11ff30,0),movement(0x1e2648,0),movement(0x11ff50,0)])
raw('ordinaryMorning',0x19f820,'@partner')
for key,start,sector in [('ordinaryLoss',0x19f048,0),('ordinaryEvening',0x19f3a8,1),
                         ('soloEvening',0x19f594,2),('ordinaryMorning',0x19f7c4,0)]:
    ident=beats[key][0][0]
    name=ident+'-solo' if key=='soloEvening' else ident
    # These stations select one cast before any conversation starts.
    sets[name]=[[-2 if kind==4 else species,d,x,y,0,{},kind]
                for species,d,x,y,_,part,kind in sources[start][2] if part==sector]
    beats[key][0][:2]=[name,0]

# Post Office group 11 uses special text 0x23. The client and companion
# are chosen by the job, so retain the sector, actor kind and position.
job_cast=[[part,kind,d,x,y] for _,d,x,y,_,part,kind in sources[0x18f840][2]]
assert command(0x18f8b0)[:2]==(0x3c,0x23)
# Keep the original window controls alongside the plain transcript.
client_faces=[int(rom[ptr(p)+3:ptr(p)+6]) for p in range(0x510d50,0x510d50+57*8,8)]
def window_text(text):
    return re.sub(r'~([0-9a-fA-F]{2})', lambda m: bytes.fromhex(m[1]).decode('cp1252'), text.strip()).replace('$t','@team')

thanks=[]
windows=[]
addr=0xe0184
for i in range(5):
    end=rom.index(0,addr)
    text=clean(rom[addr:end].decode('latin1'),['','@first']).replace('$i0','@first')
    assert text.startswith('Thank you')
    windows.append(window_text(rom[addr:end].decode('latin1').replace('$m1','@first').replace('$i0','@first')))
    thanks.append(text)
    addr=(end+4)&~3
scenes['jobThanks']=[thanks[i] for i in (0,1,2,4,3)]
# Gulpin's Link Shop, two banks of 25 dialogue pointers.
link_full=rom[0xdc164:rom.index(0,0xdc164)].decode('ascii')
link_keys="welcome more broke invalid separate last again bye who recall remembered replace replaceGroup replaced replacedGroup none special forget forgetGroup forgot forgotGroup help setting linking remembering".split()
link_dialogue=[]
for mode in range(2):
    group={}
    for i,key in enumerate(link_keys):
        start=ptr(0xd8888+4*(mode*25+i))
        data=rom[start:rom.index(0,start)].replace(b'\x83\xbf\x83\xc4',b'Pok~e9')
        data=data.replace(b'\x87t',b'L').replace(b'\x87P',b'A').replace(b'\x84\x86',b'R').replace(b'\x87R',b'the D-pad')
        text=re.sub(r'#C.|#R','',window_text(data.decode('latin1')))
        group[key]=text.replace('$m0','@new').replace('$m1','@old').replace('$m4','@leader').replace('$m5','@name')
        assert '$' not in group[key] and not re.search(r'#[^PW]|[\x80-\x9f]',group[key]),group[key]
    link_dialogue.append(group)
assert '150 Poké' in link_dialogue[0]['welcome']

# gCommonWigglytuff and the parallel Friend Area name, description and
# settings tables. Keep the area IDs in cartridge order (zero is unused).
def club_text(offset):
    start=ptr(offset)
    data=rom[start:rom.index(0,start)].replace(b'\x83\xbf\x83\xc4',b'Pok~e9')
    text=window_text(data.decode('latin1').replace('\x81\x60','～').replace('\x81\xf4','♪'))
    text=text.replace('$m6','Wigglytuff').replace('$m0','@species').replace('$h','@area').replace('$d0','@price')
    text=re.sub(r'#C.|#R','',text)
    assert '$' not in text and not re.search(r'#[^PW]|[\x80-\x9f]',text),text
    return text

club_keys="welcome more bye buy again quote chant unlocked unavailable broke empty short check another home owned later mission legendary info".split()
club_dialogue=[{key:club_text(0xd79a4+4*(mode*20+i)) for i,key in enumerate(club_keys)} for mode in range(2)]
club_areas={}
for i in range(1,58):
    name=club_text(0x1139d0+i*4)
    capacity,unlock,price=struct.unpack_from('<HHI',rom,0x10aa90+i*8)
    club_areas[name]=dict(description=club_text(0x113e30+i*4),capacity=capacity,unlock=unlock,price=price)
assert len(club_areas)==57 and club_areas['Mt. Deepgreen']['price']==130

# gCommonKecleonBros: Shop then Wares, each awake then asleep.
shop_keys="welcome more bye buy moreBuy buyOne bought sell moreSell sellOne sellAll sold empty broke wallet noSale nothing full last short invalid overflow info".split()
shop_dialogue=[]
for mode in range(4):
    group={}
    for i,key in enumerate(shop_keys):
        addr=ptr(0xd5ec8+4*(mode*23+i))
        shop_raw=rom[addr:rom.index(0,addr)].replace(b'\x83\xbf\x83\xc4',b'Pok~e9')
        line=window_text(shop_raw.replace(b'\x81\x60\x81\xf4','～♪'.encode()).decode())
        group[key]=line.replace('$m6','Kecleon').replace('#C4$i0#R','@item').replace('#C5$d0#R','@amount')
        assert '$' not in group[key] and not re.search(r'#[^PW]',group[key]),group[key]
    shop_dialogue.append(group)
assert 'Kecleon Shop' in shop_dialogue[0]['welcome'] and 'Kecleon Wares' in shop_dialogue[2]['welcome']
# gCommonFelicity, two rows of fifteen pointers. The two currency tiles
# are rendered as Poké in the browser's single-character font.
bank_keys="welcome emptyMenu menu cancel emptyBye bye deposit broke full deposited withdraw empty wallet withdrawn info".split()
bank_dialogue=[]
for mode in range(2):
    group={}
    for i,key in enumerate(bank_keys):
        addr=ptr(0xd49e0+4*(mode*15+i))
        bank_raw=rom[addr:rom.index(0,addr)].replace(b'\x83\xbf\x83\xc4','Poké'.encode('latin1'))
        group[key]=window_text(bank_raw.decode('latin1')).replace('#C5$d0#R','@amount')
        assert '$' not in group[key] and not re.search(r'#[^PW]',group[key])
    bank_dialogue.append(group)
assert bank_dialogue[0]['welcome'].endswith('Felicity Bank.')
bank_labels={key:rom[a:rom.index(0,a)].decode('ascii') for key,a in
             [('deposit',0xd49c0),('withdraw',0xd49d0),('money',0xdb724),('savings',0xdb72c)]}
# gCommonKangStorage: two sets of twenty dialogue pointers (awake/asleep).
storage_keys="welcome else bye store moreStore storeOne storeMany stored take moreTake takeOne takeMany taken nothing full empty invalid tooMany storageFull info".split()
storage_dialogue=[]
for mode in range(2):
    group={}
    for i,key in enumerate(storage_keys):
        addr=ptr(0xd5404+4*(mode*20+i))
        storage_raw=rom[addr:rom.index(0,addr)].replace(b'\x87t',b'L').replace(b'\x84\x86',b'R')
        line=window_text(storage_raw.decode('ascii')).replace('$m6','Kangaskhan').replace('$i0','@item')
        group[key]=line.replace('#C4','').replace('#R','')
        assert '$' not in group[key]
    storage_dialogue.append(group)
assert storage_dialogue[0]['welcome'].startswith('Hello, there!')
reward_actions=rom[0xdbd58:0xdbd90].strip(b'\0').decode('ascii')
reward_actions=re.split(r'\x00+',reward_actions)
assert reward_actions==['Trash Toolbox Item','Trash Received Item','Storage','Trash']
receipts={'jobThanks':[windows[i] for i in (0,1,2,4,3)]}

# MR_InitStateDialogue and the Toolbox item receipts use inline strings
# rather than station commands. Keep the page breaks and amount slots.
for key,addr in [
    ('cashOffer',0xe0434),('cashSolo',0xe045c),('cashTeam',0xe0484),
    ('areaOffer',0xe04b4),('duplicateArea',0xe04f4),('areaSolo',0xe05c0),('areaTeam',0xe05fc),
    ('itemOffer',0xe0640),('points',0xe0670),('promotion',0xe06a8),
    ('itemSolo',0xdbaa0),('itemTeam',0xdbad0),('extraItem',0xdbb08),
    ('statue',0xdbb38),('duplicateStatue',0xdbb9c),('stored',0xdbc28),
    ('full',0xdbc60),('discard',0xdbc98),('discarded',0xdbcc4),
    ('storeSwap',0xdbce8),('trashSwap',0xdbd24)]:
    text=rom[addr:rom.index(0,addr)].replace(b'\x83\xbf\x83\xc4',b'Pok~e9').decode('latin1')
    text=text.replace('$m0','@first').replace('$m2','@first').replace('$m3','@second')
    text=text.replace('$i1','@first' if key.endswith('Swap') else '@second')
    for token in ('$i0','$d0','$h'):
        text=text.replace(token,'@second')
    receipts['reward_'+key]=[window_text(line) for line in text.split('#P')]
    scenes['reward_'+key]=[clean(line,[]) for line in text.split('#P')]
    assert all('$' not in page for page in scenes['reward_'+key])

# B01P01A result 11/12 dispatch, labels 58-63. Both sections of
# Mt. Thunder use the same dungeon entrance in the return script.
for index,(zone,entrance_id,first,last) in enumerate([
        (1,1,0x1a5414,0x1a5484),(2,2,0x1a798c,0x1a799c),
        (3,4,0x1b0a6c,0x1b0a7c),(4,6,0x1b3b48,0x1b3b48),
        (5,7,0x1b66ac,0x1b66ac),(7,9,0x1b792c,0x1b793c)]):
    key='failed'+str(zone)
    entrance(key,first,last,'Magnemite' if zone==1 else '')
    # Check the entrance number, branch target and substation against
    # the dispatcher, not just the order of the dialogue in the ROM.
    op,_,label,dungeon,_=command(0x19bc38+16*index)
    assert (op,dungeon)==(0xcc,entrance_id)
    target=0x19bce8+48*index
    op,_,dest,_,_=command(target)
    assert (op,dest)==(0xf4,label)
    op,_,group,base,_=command(target+16)
    assert (op,base)==(0x1e,9)
    ident=beats[key][0][0]
    assert ident=='101/'+str(group)
    if zone in (1,2):
        # The partner starts 96 pixels down the trail before cue 6.
        _,_,players,_,links=sources[starts[bisect_right(starts,first)-1]]
        sets[ident][1][5]=actor_actions(players[1][4],links,True)

raw('woodsDefeat',0x22decc,'Butterfree')
entrance('woodsDefeat',0x22e0dc,0x22e36c,'Butterfree Caterpie')
entrance('entry1',0x230568,0x230588,'Magnemite',5)
entrance('return1',0x230be0,0x230c30,'Magnemite')
entrance('entry2',0x2322f4,0x2324e4,'Dugtrio Diglett',9)
entrance('return2',0x232a84,0x232c74,'Dugtrio Diglett',9)
# Dugtrio calls from offscreen before sector 1 activates at the peak hint.
for key,at in [('entry2',0x232374),('return2',0x232b04)]:
    assert command(at-12)[:3]==(0x0c,1,-1)
    assert ['enter',1] in beats[key][3][2]
entrance('entry3',0x2344c4,0x2344e4,'Metapod Gengar')
entrance('return3',0x2348bc,0x2348dc,'Gengar')
entrance('entry4',0x235c34,0x2361f4,'Jumpluff')
menu('entry4',0x236214,'feelFine','playAlong')
entrance('playAlong',0x236304,0x2364f4,'Jumpluff')
entrance('feelFine',0x236554,0x2367a4,'Jumpluff')
entrance('entry4',0x236844,0x236a34,'Jumpluff',9)
# At D05P01 the partner and Jumpluff have their own conditional
# jumps. Skip the unused handlers, then rejoin at the common walk-in.
assert command(0x237650)[0]==command(0x237a00)[0]==0xb4
assert command(0x2378a0)[:3]==(0xf4,0,1)
assert len(sets['186/1'][1][5][6])==19
beats['feelFine'][0][2].insert(0,['resume',1,6,11])
beats['entry4'][20][2][:0] = [['resume',1,6,16],['resume',2,7,4]]
entrance('entry5',0x239398,0x2394d8,'Zapdos Alakazam Shiftry')
entrance('return5',0x239afc,0x239b0c,'Shiftry')
entrance('entry7',0x23d98c,0x23da3c,'Alakazam Xatu',12)
entrance('return7',0x23de78,0x23de98,'Alakazam Xatu')
add(1,0x231e20,'0','Magnemite')
add(1, 0x2310fc, '0-4', 'Magnemite Magnemite Magnemite Magnemite')
add(1, 0x20fec0, '0-6')
add('Dugtrio', 0x21021c, '0-8')
add('Dugtrio', 0x1e8110, '4-15', 'Dugtrio Diglett Skarmory', 'Dugtrio')
add(2, 0x233458, '0-12', 'Diglett Skarmory Magnemite', 'Magnemite')
# The family says goodbye before paying, then the partner asks about
# recruiting the Magnemite. All four choice paths rejoin at message 51.
def steel(key, indices):
    add(key, 0x1a799c, indices, 'Diglett Magnemite Dugtrio Diglett', 'Dugtrio')
steel(2, '1-17 20-32 34-37')
menu(2, 0x1a894c, 'steelWhy')
steel('steelWhy', '38')
menu('steelWhy', 0x1a8a0c, 'steelTwo', 'steelJoke')
steel('steelJoke', '39')
steel('steelTwo', '40-42 46')
menu('steelTwo', 0x1a8c2c, 'steelShow', 'steelShow')
steel('steelShow', '48')
menu('steelShow', 0x1a8ccc, 'steelSorry', 'steelSorry')
steel('steelSorry', '49')
steel(2, '51-52 55-64')
add('friends', 0x210604, '0-5')
add('friends', 0x13f6b0, '0-34', 'Wigglytuff Magnemite Magnemite')
# Team ACT interrupts Shiftry. The unassigned voices are the call from
# off-screen, the crowd, and the hidden speaker after the team leaves.
act_start=len(scenes['friends'])
add('friends', 0x141338, '0-44 47', 'Jumpluff Shiftry Lombre Alakazam Charizard Tyranitar','Crowd')
# P01/10's station, rather than the speaker, selects the next sector
# on each release of cue 3. Bring the actors in before the camera tracks them.
for index,sector in [(13,1),(45,2)]:
    steps=beats['friends'][act_start+index][2]
    assert steps[0]==['cue',3]
    steps.insert(1,['enter',sector])
for table in (scenes,groundSpeech):
    table['friends'][act_start+12]=table['friends'][act_start+12].replace('Crowd:', 'Alakazam:')
    table['friends'][len(scenes['friends'])-1]=table['friends'][len(scenes['friends'])-1].replace('Crowd:', '???:')
add('Team Meanies', 0x1acdb0, '1-11 14-24 26-30', 'Gengar Ekans Medicham', 'Gengar')
add('Caterpie', 0x1aeeb4, '1-11 13-27 29', 'Gengar Ekans Medicham Caterpie','Caterpie')
for table in (scenes,groundSpeech):
    table['Caterpie'][7]=table['Caterpie'][7].replace('Caterpie:', 'Gengar:')
add(3, 0x234e30, '0-8', 'Metapod Gengar Ekans Medicham', 'Metapod')
add(3, 0x1b0d24, '0-12 15-19', 'Caterpie Metapod')
add(3, 0x1b25dc, '0-6 9-19 21 23-25', 'Jumpluff Shiftry', 'Jumpluff')
add(4, 0x237db8, '0-21', 'Jumpluff Shiftry - - Zapdos', 'Zapdos')
# Shiftry rescue briefing. All three stomachache replies jump to label 16.
briefing = 'Jumpluff Jumpluff Alakazam Tyranitar Charizard'
add(4, 0x1b3e6c, '0-21 23-25 27', briefing, 'Alakazam')
menu(4, 0x1b459c, 'stomach', 'electric')
add('electric', 0x1b3e6c, '28', briefing)
question('electric', 0x1b463c, 'stomach', 'Charizard', 'snack')
add('snack', 0x1b3e6c, '29', briefing)
question('snack', 0x1b46dc, 'stomach', 'Tyranitar', 'brave')
add('brave', 0x1b3e6c, '30-31', briefing)
add('stomach', 0x1b3e6c, '34-35 38-39', briefing)
add(4, 0x1b3e6c, '42-49', briefing)
add(5, 0x23ac94, '0-53', 'Zapdos Alakazam Charizard Tyranitar Shiftry')
add(7, 0x23f004, '0-11', 'Xatu Gengar', 'Xatu')
# The question uses a shared D1 line, outside the regular voice groups.
raw(7,0x23f484,'@partner')
wake = len(scenes['7'])-1
# Xatu's shout (0x36) falls between his pose change and the partner's
# startled jump. Preserve the wait on each side without replaying the cry.
for key, indices, shout, reply in [('tickle','12-26',0x23fab8,0x23fb38),
                                   ('attack','28-33 35',0x23fe88,0x23ff18)]:
    add(key,0x23f004,indices,'Xatu Gengar','Xatu')
    assert command(shout)[0]==0x36
    raw(key,shout+12)
    stage(key,len(scenes[key]),reply,shout,[])
    ground_speech(key,len(scenes[key]),reply+12,[],'@partner')
    scenes[key].append('@partner: '+operand(reply+12,[]))
# Variable 57 switches both actor scripts to their attack handlers.
# Partner label 0 is inside a handler, so start at the jump reaction.
assert command(0x23fba8)[2:4]==(57,1)
assert command(0x241bd0)[2:]==(0,57,1) and command(0x242570)[2:]==(0,57,1)
partner = sets['192/2'][1][5][6]
assert partner[19]==[['call',38],['call',43],['signal',5]]
partner.append(partner[19][1:])
beats['attack'][0][2]=[['wait',10],['resume',1,6,len(partner)-1],['cue',6],['await',5],
                       ['resume',1,6,20],['resume',2,7,4]]
add(7, 0x23f004, '37-78', 'Xatu Gengar', 'Xatu')
# Both branches rejoin after the attack-specific handler at label 1.
assert command(0x242120)[:3]==(0xf4,0,1)
beats['7'][wake+1][2].insert(0,['resume',1,6,24])
# Gengar slips away before the next morning.
assert command(0x2408c8)[:3]==(0xe4,0,8)
exits.setdefault('7',{})[len(scenes['7'])-1]=[movement(i,0) for i in range(0x2408b8,0x2408e8,16)]
# Morning after Great Canyon. The greeting reuses an earlier string.
balance = 'Pelipper Xatu'
raw(7, 0x1b7bec, '@partner')
voices['7'][len(scenes['7'])-1] = variants(0x1b7be0, ['@hero','@partner','Pelipper','Xatu'])[1]
add(7, 0x1b793c, '1-2', balance)
menu(7, 0x1b7c7c, 'unconcerned', 'worried')
add('worried', 0x1b793c, '3-6', balance)
add('unconcerned', 0x1b793c, '7-14 19', balance)
add(7, 0x1b793c, '20-21', balance)
question(7, 0x1b80ac, 'unknownBalance', '@partner', 'knowBalance')
add('knowBalance', 0x1b793c, '22-23', balance)
menu('knowBalance', 0x1b81dc, 'takeBack', 'space')
add('space', 0x1b793c, '24-26', balance)
menu('space', 0x1b833c, 'takeBack', 'goThere')
add('goThere', 0x1b793c, '27-28', balance)
menu('goThere', 0x1b843c, 'guts', 'carryUs')
add('carryUs', 0x1b793c, '29 31-32 35', balance)
question('carryUs', 0x1b870c, None, '@partner')
add('carryUs', 0x1b793c, '36-38', balance)
add('guts', 0x1b793c, '39-41', balance)
add('takeBack', 0x1b793c, '42-44', balance)
add('unknownBalance', 0x1b793c, '45', balance)
add(7, 0x1b793c, '46-49', balance)
# On entering the square, the partner overhears the Ninetales rumor.
rumor = 'Lombre Bellsprout Snubbull Whiscash Ninetales'
add(7, 0x146710, '0-3', rumor)
# The greeting points backwards to a shared string.
raw(7, 0x146910, '@partner')
voices['7'][len(scenes['7'])-1] = variants(0x146904, ['@hero','@partner'])[1]
add(7, 0x146710, '4-17', rumor)
# Pond conversations, separate from the story cutscene and dream.
for key, start, prompt, accept, decline in [
    ('legend', 0x182acc, 0x182afc, 0x182b4c, 0x182b9c),
    ('retell', 0x183d80, 0x183db0, 0x183df0, 0x183e30),
]:
    raw(key, start, 'Whiscash')
    raw(key, prompt, 'Whiscash', ['@hero','Whiscash','Ninetales'])
    raw(key+'Yes', accept, 'Whiscash')
    for at in (decline, decline+16):
        raw(key+'No', at, 'Whiscash')
    menu(key, prompt+16, key+'No', key+'Yes')
add('retellYes', 0x182fc4, '0-24', 'Ninetales @partner Gardevoir')
for key, start, count, speaker in [
    ('quake',0x1847a0,3,'Whiscash'), ('resolve',0x184e90,3,'Whiscash'),
    ('united',0x185260,3,'Whiscash'), ('cavernNews',0x185438,5,'Caterpie'),
    ('cavernNews',0x185604,1,'Metapod'), ('starWarning',0x185720,3,'Whiscash'),
    ('clouds',0x185ddc,3,'Whiscash'), ('skySupport',0x185afc,3,'Caterpie'),
    ('skySupport',0x185bf8,2,'Butterfree'), ('skySupport',0x185cf0,1,'Metapod'),
    ('evolveAdvice',0x188690,2,'Whiscash'),
    ('evolveFriends',0x188400,1,'Caterpie'), ('evolveFriends',0x188488,1,'Metapod'),
    ('silk',0x184938,2,'Caterpie'),
    ('silk',0x184a2c,3,'Metapod'), ('scared',0x184ce8,1,'Caterpie'),
    ('scared',0x184d74,1,'Metapod'), ('takeCare',0x185088,2,'Caterpie'),
    ('takeCare',0x18514c,1,'Metapod'), ('cleared',0x1845b4,1,'Caterpie'),
    ('cleared',0x184648,2,'Metapod'),
]:
    for at in range(start,start+16*count,16):
        raw(key, at, speaker, ['@hero','@partner','@partner'])
add('Whiscash', 0x182fc4, '0-24', 'Ninetales @partner Gardevoir')
raw('Whiscash', 0x183344, 'Whiscash')
raw('Whiscash', 0x183394, '@partner')
for at in (0x1833c4,0x1833d4,0x1833e4,0x1833f4,0x183444):
    raw('Whiscash', at, 'Whiscash')
add('Whiscash', 0x147b80, '0-1')
add('Whiscash', 0x210d24, '0-17', 'Gardevoir', 'Gardevoir')
add('Whiscash', 0x1ea150, '0-9', 'Gardevoir Whiscash')
add('Fugitives', 0x148028, '0-3')
crowd = 'Gengar Caterpie Lombre Bellsprout Snubbull Xatu Gardevoir'
add('Fugitives', 0x1485a0, '0', crowd)
raw('Fugitives', 0x148610, '@partner')
voices['Fugitives'][len(scenes['Fugitives'])-1] = variants(0x148604,['@hero','@partner'])[1]
add('Fugitives', 0x1485a0, '1-13', crowd)
add('Fugitives', 0x1485a0, '14-32 34-50', crowd)
question('Fugitives', 0x1495e0, None, 'Townsfolk')
add('Fugitives', 0x1485a0, '51-61', crowd)
# The team flees the square together. Both greetings go to label 1.
# Labels 2 and 3 have separate reactions, then rejoin at label 4.
yard_cast = 'Alakazam Charizard Tyranitar Caterpie Ninetales Gardevoir'
add('Fugitives', 0x1bb7a8, '0-5', yard_cast)
menu('Fugitives',0x1bb918,actors=['@hero','@partner'])
add('Fugitives', 0x1bb7a8, '6', yard_cast)
menu('Fugitives',0x1bb9a8,'teamTired','teamDoubt')
add('teamDoubt', 0x1bb7a8, '7-9', yard_cast)
add('teamTired', 0x1bb7a8, '10-13', yard_cast)
add('Fugitives', 0x1bb7a8, '14-20 24-25 28-55 61 63-70', yard_cast)
for addr, ident in [(0x1bb6cc,'101/48'),(0x23ac18,'190/1'),(0x23ef68,'192/2')]:
    _,_,actors,_,links = sources[addr]
    for actor, source in zip(sets[ident],(a for a in actors if a[0])):
        if source[0] != -1 and not source[5]:
            actor[5] = actor_actions(source[4],links,True)
question('Fugitives', 0x1bc898, None, '@partner')
add('Fugitives', 0x1bb7a8, '71-72 75-77', 'Alakazam - - Caterpie')
sendoff = 'Caterpie Metapod Diglett Jumpluff Jumpluff'
add('departure', 0x1c0378, '0-8', sendoff, 'Caterpie')
add('departure', 0x1c0378, '9-24', sendoff, 'Diglett')
add('departure', 0x1c0378, '25-27', sendoff)
# Pelipper arrives above the group. His flyover and landing each release
# six actors before signaling completion to the hero on cue 5.
_,_,actors,_,links=sources[0x1c02fc]
postman=sets['101/53'][4]
assert postman[0]==304 and actors[4][4]==0x1c1a94
postman[5]=actor_actions(actors[4][4],links,True)
delivery,fly_away=postman[5][10]
assert [v for op,v,*_ in delivery if op=='signal']==[6,7,8,9,11,12,5]*2+[5]
for action in delivery:
    if action[0]=='signal' and action[1]!=5:
        action[0]='broadcast'
fly_away.append(['hide'])
# Both teammates run south as the camera follows and the scene fades.
beats['departure']['departure']=['101/53',0,[movement(i,links) for i in range(0x1c0e6c,0x1c0eac,16)]]
narrate('departure', 0x218224, 3)
narrate('departure', 0x218674, 1)
narrate('departure', 0x218714, 2)
# D08-D11: each campsite has its own readiness prompt and two routes.
# Read choice labels directly, including Not yet's default marker.
entrance('lapisArrival',0x2431d8,0x243498,'Pursuers')
for zone,ready,wait,end,route,go,last,side in [
    (8,0x2440e4,0x244144,0x244144,0x2441a4,0x244204,0x244204,0x2443a4),
    (9,0x246c3c,0x246c9c,0x246cac,0x246d1c,0x246d7c,0x246d8c,0x246f4c),
    (11,0x24c840,0x24c8a0,0x24c8b0,0x24c920,0x24c980,0x24c990,0x24cb50),
    (13,0x25397c,0x2539cc,0x2539dc,0x253a2c,0x253a8c,0x253a9c,0x253c6c)]:
    prefix = 'camp'+str(zone)
    entrance(prefix,ready,ready,'')
    menu(prefix,ready+32,prefix+'Wait',prefix+'Route')
    questions[prefix][0][0][1] = questions[prefix][0][0][1].lstrip('*')
    entrance(prefix+'Wait',wait,end,'')
    question(prefix+'Route',route,prefix+'Side','@partner',prefix+'Go')
    entrance(prefix+'Go',go,last,'')
    entrance(prefix+'Side',side,side,'')
    # The interactive ground actor stands in for the scripted partner.
    ident = beats[prefix][0][0]
    assert [a[0] for a in sets[ident]]==[-2,-1,-2]
    sets[ident].pop(0)
    for suffix in ('','Wait','Route','Go','Side'):
        for beat in beats[prefix+suffix].values():
            assert beat[1]==1
            beat[1]=0
    beats[prefix][0][2].insert(0,['enter',1])

for key,first,last in [
    ('failed8',0x243b64,0x243c04),('failed9',0x247598,0x2478e8),
    ('failed10',0x249290,0x2492d0),('failed11',0x24d16c,0x24d1fc),
    ('failed12',0x24ef60,0x24f010),('failed13',0x254258,0x2542c8),
    ('failed14',0x255fac,0x25601c),('forestBird',0x24d5bc,0x24d62c),
    ('grottoBird',0x24f3f8,0x24f488),('rockLapis',0x2448d0,0x244990),
    ('failedRockLapis',0x244ddc,0x244e6c),('failedRockBlaze',0x2482dc,0x24836c),
    ('snowForest',0x24da3c,0x24dafc),('snowFreeze',0x2546a8,0x254768),
    ('failedSnowForest',0x24df90,0x24e010),('failedSnowFreeze',0x254ba4,0x254c24)]:
    entrance(key,first,last,'Articuno' if key.endswith('Bird') else 'Pursuers')

entrance('8',0x245830,0x245940,'Pursuers')
entrance('8',0x245608,0x245648,'Pursuers')
add(8, 0x24625c, '0-5')
entrance('8',0x2466a0,0x2467d0,'')
add(47, 0x24625c, '12-15')
add(9, 0x24991c, '0-3 6-10 16-18 21-29 32-39 41-43 47-58', 'Moltres',
    cries={25:0x249d20,39:0x24a090,50:0x24a340,55:0x24a500})
narrate(9, 0x219914, 7)
entrance('9',0x24c2fc,0x24c3ac,'')
add(11, 0x24fd30, '0-2 6-10 12-17 19-22 27-62', 'Articuno Absol', 'Absol')
narrate(11,0x24fb58,5)
add(11, 0x21eee0, '0-12', 'Gardevoir')
add(11, 0x2525e4, '0-8', 'Gardevoir Ninetales')
menu(11, 0x252804)
add(11, 0x2525e4, '9-13', 'Gardevoir Ninetales')
question(11, 0x252934, None, '@partner')
add(11, 0x2525e4, '14-20 26 28-29', 'Gardevoir Ninetales')
entrance('13',0x257f94,0x2582d4,'Alakazam Charizard Tyranitar Ninetales')
assert command(0x258074-12)[:3]==(0x0c,1,-1)
assert ['enter',1] in beats['13'][5][2]
# The normal exit scanner stops at the first two-frame flash, midway
# through the fight. Continue to the station change before Ninetales speaks.
assert command(0x2586f8)[:3]==(0xe4,0,3)
links=sources[0x257ee8][4]
clash=[step for i in range(0x2582e8,0x2586f8,16) if (step:=movement(i,links))]
assert [a[1] for a in clash if a[0]=='fade']==[2,3,2,3,90]
exits['13'][len(scenes['13'])-1]=clash
add(13, 0x2596e4, '0-29 31-37 40-54 56-77 79-85', 'Alakazam Charizard Tyranitar Ninetales Gardevoir','Ninetales')
narrate(13,0x25949c,5,('@hero','@partner','Ninetales','Groudon'))
narrate(13, 0x14da68, 1)
# The group 23 actor scripts bind slots 2 through 9. Shiftry reports
# turning back at Mt. Blaze, then Medicham runs in with news of the team.
crowd='Gengar Shiftry Lombre Snubbull Caterpie Medicham Ekans Pelipper'
arrival=len(scenes['13'])
add(13, 0x14dca0, '0-92', crowd)
# SELECT_ENTITIES(-1,1) brings Pelipper in for the extra edition.
steps=beats['13'][arrival+70][2]
assert steps[0]==['wait',30]
assert steps[1]==['enter',1]
for table in (scenes,groundSpeech):
    table['13'][arrival+21]='Medicham: '+table['13'][arrival+21]
add(13, 0x21195c, '0-42', 'Gardevoir')
# The Uproar Forest opening is a notice at the Post Office. The next
# specific dialogue is the gang's B10F encounter (and its own retry).
# Shared dungeon faint message for the two mandatory party members.
assert ptr(0xf9cf0)==0xf9cf4
for key,who in [('faintedHero','@hero'),('faintedPartner','@partner')]:
    scenes[key] = [operand(0xf9cf0,['',who])]
add('wynautVisit',0x1ca724,'0-14','Wynaut Wobbuffet','Wynaut')
add('Punish bad Mankey', 0x18c82c, '1-15', 'Wynaut Wobbuffet')
builders = 'Wynaut Wobbuffet Mankey - - Caterpie'
add(42, 0x1cb9b0, '0-11 14 16-42', builders, 'Mankey')
question(42, 0x1cc7e0, 'refuseDeal', '@partner')
add('refuseDeal', 0x1cb9b0, '43-45', builders)
narrate('refuseDeal', 0x1cca80, 3)
add('refuseDeal', 0x1cb9b0, '46-52', builders)
question('refuseDeal', 0x1cce50, 'refuseDeal', '@partner')
add(42, 0x1cb9b0, '53-58 61-80', builders)
narrate(42, 0x1d01e8, 4)
add(42, 0x1d0518, '0-16', 'Wynaut Wobbuffet Mankey - - Caterpie')
take, threshold = command(0x1d2b5c), command(0x1d2b6c)
assert take[0] == 0x41 and threshold[:4] == (0xb8,7,4,30)
construction = dict(item=take[2], deliveries=threshold[4])
add('noChestnut', 0x1d1c50, '0-4')
add('handover', 0x1d20d8, '1-2', 'Mankey')
# The refusal branch ends at E9. Only label 3 proceeds to item removal.
assert command(0x1d286c)[0] == 0xe9 and command(0x1d287c)[:3] == (0xf4,0,3)
question('handover', 0x1d2538, 'keepChestnut', 'Mankey', 'giveChestnut')
for at in (0x1d25d8, 0x1d2628, 0x1d2678):
    raw('keepChestnut', at, 'Mankey')
narrate('keepChestnut', 0x1d26f8, 3)
for at in (0x1d27b8, 0x1d27c8):
    raw('keepChestnut', at, 'Mankey')
add('giveChestnut', 0x1d20d8, '3-8', 'Mankey')
narrate('progress', 0x1d2be8, 5)
narrate('base', 0x1d37d0, 5, ['Mankey'])
add('base', 0x1d3dd0, '0-2 5-19', builders)
narrate('base', 0x1d38d0, 6, ['Mankey','@partner','Wynaut','Wobbuffet','Mankey'])
add('Rescue party', 0x154890, '0-59', 'Lombre Shiftry Blastoise Octillery Golem - Alakazam Groudon')
rescuers = 'Lombre Shiftry Gengar Blastoise Octillery Golem Alakazam Groudon'
add('Underground', 0x15a85c, '2-36', rescuers)
question('Underground', 0x15b85c, 'refuseRescue', '@partner')
add('refuseRescue', 0x15a85c, '40', rescuers)
question('refuseRescue', 0x15b85c, 'refuseRescue', '@partner')
add('Underground', 0x15a85c, '41-44 46-55 57-59 63-64 67-100', rescuers)
# Gengar waits on cue 6 at 15e838. The simultaneous release of 9
# during Blastoise's recovery is for the crowd. Consume no Gengar turn.
assert command(0x15e838)[2]==6 and command(0x15c210)[2]==9
gengar = next(a for a in sets['1/28'] if a[0]==94)
turns = gengar[5][9]
assert turns[-2]==[['to',512,172,768,False]]
turns.insert(14, [])
add('beforeMagma', 0x2130e8, '0-31')
entrance('magmaMorning',0x1c50fc,0x1c52dc,'Alakazam')
entrance('entry15',0x25d2f4,0x25d3c4,'Groudon')
entrance('return15',0x25d8b4,0x25d8b4,'Alakazam')
entrance('failed15',0x1c5730,0x1c5790,'')
entrance('failed16',0x25e3f0,0x25e430,'')
add(15, 0x25ed34, '0-11', 'Groudon Alakazam Charizard Tyranitar', cries={0:0x25ec28})

# The rescue team flees the pit, then the station fades out. Likewise
# finish the summit reactions before cutting to each meteor panorama.
def finish_station(key, start, stop):
    assert command(stop)[:3]==(0xe4,0,3)
    exits.setdefault(str(key),{})[len(scenes[str(key)])-1]=[
        step for i in range(start,stop,16) if (step:=movement(i,0))]
finish_station(15,0x25f0b8,0x25f118)
# Xatu speaks by telepathy. The following station reuses slot 7 for Rayquaza.
add('homecoming', 0x164224, '0-16 19-30', 'Lombre Caterpie Shiftry Blastoise Octillery Golem Alakazam Xatu')
add('star', 0x166cdc, '0-14 16-19 22-27', '- - - Blastoise - Rayquaza Alakazam Xatu')
# Departure is optional until the player has finished saying goodbye.
raw('skyReady', 0x167e18, '@partner')
voices['skyReady'] = {0:variants(0x167e0c,['@hero','@partner'])[1]}
add('skyReady', 0x167e18, '0')
menu('skyReady', 0x167e78, 'skyWait', 'skyGo')
add('skyWait', 0x167e18, '1-2')
add('skyGo', 0x167e18, '3-6')
add('dream', 0x2145c8, '0-43', 'Gardevoir')
add('gem', 0x22018c, '0-18', 'Alakazam Xatu')
entrance('cloudArrival',0x2601f8,0x260368,'')
entrance('entry17',0x2609b0,0x260a40,'Rayquaza')
entrance('return17',0x260ea4,0x260f24,'')
entrance('failed17',0x1c60c8,0x1c6108,'')
entrance('failed18',0x261c40,0x261c80,'')
raw('towerView',0x2299c8,'@partner')
add('towerFarewell',0x221468,'0-3','Alakazam Xatu')
raw('impact',0x263b08,'@partner')
# D13P03 group 1 is the shock wave before the first view of the star.
# Each cry has its own movement interval. Don't replay the first flash.
assert rom[0x26227c]==rom[0x26238c]==0x36
raw('shockWaves',0x262288)
raw('shockWaves',0x262398,prev=0x26227c)
add('shockWaves',0x262518,'0-3','Rayquaza',prev=0x26238c)
finish_station('shockWaves',0x26264c,0x2626ac)
add(17, 0x262fe8, '0-3 5-13', 'Rayquaza')
finish_station(17,0x2632dc,0x26333c)
add('limbo', 0x22a2d4, '0-29', '- - Gengar')
summit = 'Alakazam Xatu Lombre Gardevoir Caterpie Snubbull Octillery'
add('saved', 0x221f6c, '0-16', summit, cries={15:0x222390})
add('oneSafe', 0x221f6c, '17-18', 'Alakazam Xatu - - - - @first')
add('bothSafe', 0x221f6c, '19-20', 'Alakazam Xatu - - - - @first @second')
add('peace', 0x221f6c, '21-23', summit)
# The speaker in slot 9 changes whenever the script rebinds it with 0x2D.
for selection, guest in [('0-1','Charizard'), ('2-3','Blastoise'), ('4-6','Shiftry'),
                         ('7-9','Charizard'), ('10-25','Bellsprout'), ('26-40 42','Tyranitar'),
                         ('43','Jumpluff'), ('44','Charizard'), ('45-47','Bellsprout')]:
    add('farewell', 0x223dfc, selection, summit+' '+guest, 'Gardevoir' if selection=='10-25' else '')
add('loss', 0x228000, '0-1', summit+' Charizard')
add('loss', 0x228000, '2-14 17-25', summit+' Shiftry')
add('evolution', 0x186068, '2-36 38-39', 'Caterpie Metapod Alakazam Granbull Whiscash')
# Luminous Cave's voice uses separate page strings outside GroundScript.
caveDialogue={}
for key,at in dict(intro=0xdca34,repeat=0xdcab8,info=0xdcad0,leave=0xdcd5c,
                   offer=0xdcd90,another=0xdcdb8,begin=0xdce38,change=0xdce68,
                   evolved=0xdceb0,alone=0xdcedc,final=0xdcf88).items():
    msg=rom[at:rom.index(0,at)].decode('latin1')
    assert msg.startswith('#+')
    caveDialogue[key]=[clean(page,['@name','@target']) for page in msg.split('#P') if page]
assert len(caveDialogue['intro'])==3 and len(caveDialogue['change'])==2
# The pond actors bind slots 4 and 6 independently of their positions.
assert command(0x187f78)[:3]==(0x2d,7,4) and command(0x1882d8)[:3]==(0x2d,7,6)
assert [a[0] for a in sets['3/29'][4:]]==[65,235,365]
finish_station('evolution',0x1870dc,0x1870ec)
entrance('formation',0x1c8a38,0x1c8a48,'')
entrance('formation',0x1c8dfc,0x1c8fac,'')
menu('formation', 0x1c8fdc, 'formationNo')
entrance('formationNo',0x1c906c,0x1c913c,'')
menu('formationNo', 0x1c916c, 'formationNo')
entrance('formation',0x1c91fc,0x1c92ec,'')
finish_station('formation',0x1c9360,0x1c9370)
add('Smeargle', 0x18d824, '0-12', 'Smeargle')
# The interjection reuses an earlier string, outside messages()'s forward scan.
add(53, 0x1d5d8c, '0-3', 'Smeargle Smeargle')
raw(53, 0x1d5e8c, 'Smeargle')
add(53, 0x1d5d8c, '4-37', 'Smeargle Smeargle')
add('smeargleFull', 0x1d5d8c, '38-40', 'Smeargle Smeargle')
assert command(0x1d6a50)[:3]==(13,1,79)
steps=beats['53'][34][2]
# Sector 1 moves actor 124 to the flag, replacing its yard position.
yard=sets['101/79']
flag=yard.pop()
assert flag[6]==yard[2][6]==124 and flag[4]==1
yard[2][5][10]=[[['place',*flag[2:4],0],*flag[5]['entry'][0]]]
yard[2][5][7].extend(flag[5][7])
steps.insert(steps.index(['cue',4]),['cue',10])
exits.setdefault('53',{})[38]=[movement(0x1d6c30,0)]
add('Medicham', 0x1d8308, '0-5')
# Label 3 exits the conversation. Only label 2 sets the story variable.
assert command(0x16bd64)[:3] == (0xf4,0,3)
assert command(0x16bdb4)[:3] == (0xf4,0,2)
assert command(0x16bdc4)[:4] == (0xa6,0,57,1)
add('Lombre', 0x16bcb0, '0-1')
question('Lombre',0x16bd40,'declineLombre','Lombre','seaStory')
raw('declineLombre',0x16bd90,'Lombre')
add('seaStory',0x16bcb0,'3-14')
# Whiscash hands over Dive between two 20-frame pauses.
assert command(0x17ea24)[:4] == (0x3c,0x2c,0,231)
add('Dive', 0x17e8c0, '0-17')
assert beats['Dive'][12][2]==[['wait',20],['wait',20]]
beats['Dive'][12][2].pop(0)
beats['diveGift']={0:['3/3',0,[movement(0x17ea14,0)]]}
add('Kecleon robbery', 0x1da478, '0-6')
add('spindaArrival',0x16cfc8,'0-5','Makuhita Bellsprout Spinda','Spinda')
exits['spindaArrival']={5:[movement(i,0) for i in range(0x16d1bc,0x16d1fc,16)]}
add('Clear Wing', 0x1e2f3c, '0-2 5-41', 'Spinda', 'Spinda')
add('Relic mail', 0x19c434, '2-9')
add('Relic rumor', 0x177b88, '0-5')
add('Shiftry', 0x1780c8, '0-5')
add('Alakazam', 0x16c58c, '0-4')
question('Alakazam', 0x16c64c, 'declineIsland', 'Alakazam')
raw('declineIsland', 0x16c68c, 'Alakazam')
question('declineIsland', 0x16c69c, 'declineIsland', 'Alakazam')
add('Alakazam', 0x16c58c, '6-7')
add('Kecleon robbery', 0x171dc4, '0-23', 'Kecleon - Persian Kangaskhan Alakazam')
# Northern Range and Pitfall Valley both have a separate ground station
# between the last dungeon turn and the return to Pokémon Square.
add('fallenLatios',0x269954,'0-3','Latios')
add('rescueLatias',0x26a164,'0-4','Latias','???')
for key, last, start, stop in [
    ('Kecleon robbery',6,0x1da6cc,0x1da6ec),
    ('fallenLatios',3,0x2699d8,0x269a38),
    ('rescueLatias',4,0x26a248,0x26a338),
]:
    links=sources[starts[bisect_right(starts,start)-1]][-1]
    exits.setdefault(key,{})[last]=[step for i in range(start,stop+16,16) if (step:=movement(i,links))]
add(29, 0x173410, '0-50 53', 'Kecleon - Alakazam Latios')
siblings = 'Kecleon - Alakazam Latios Latias'
add(28, 0x175894, '0-15', siblings)
# Both negative replies lead to Alakazam's warning. The last No loops to label 11.
menu(28, 0x175d94, 'reconsider')
add('reconsider', 0x175894, '16', siblings)
question('reconsider', 0x175ec4, 'rareFriends', '@partner')
add('rareFriends', 0x175894, '17-24', siblings)
menu('rareFriends', 0x1761b4, 'reconsider')
add(28, 0x175894, '25-31', siblings)
add('Legendary Island', 0x20d658, '0-13', 'Articuno Zapdos')
# The two style-3 introductions are alternatives to the style-1 lines.
# variants() supplies them and the default answers at playback.
add('Meteor report', 0x1d8844, '0-1 3 5-42', 'Xatu Blastoise')
# The partner listens for two of Xatu's broadcasts only while Blastoise
# walks in and speaks. Ignore the other broadcasts during that interval.
partnerCues=sets['101/81'][1][5]
assert len(partnerCues[6])==9 and len(partnerCues[7])==2
partnerCues[7][:0]=[[],[],[]]
partnerCues[6][4:4]=[[],[]]
# The unlock fanfare is followed by a pause before station cue 3.
assert movement(0x1d9318,0)==['cue',3]
exits['Meteor report']={40:[movement(0x1d9308,0)]}
# Each cry releases Xatu's second pose handler before the team resumes.
for at in (0x1d89a8,0x1d8cf8):
    assert command(at)[0:3]==(0xe5,0,7)

add('Red Hill', 0x23e3f8, '0-20', 'Xatu')
add(34, 0x264b14, '0-14', 'Entei')
add(37, 0x265930, '0-15', 'Raikou')
add(35, 0x2667b0, '0-18', 'Suicune')
add('Farewell', 0x16d9ac, '0-6 9-14', 'Spinda')
# Ground switch 0x23 returns 2 for a Ho-Oh leader (080A1B36).
add('FarewellHoOh', 0x16d9ac, '0-8 15-26', 'Spinda')
# Opcode 2D binds the actors to the live conversation in the square.
# Use the visitor's station and put the leader one step below it.
visitor,leader,guest=sets['1/45']
assert command(0x16d960)[0]==command(0x16e34c)[0]==0x2d
leader[1:5]=[4,visitor[2],visitor[3]+24,0]
leader[5]={}
visitor[5]=guest[5]
sets['1/45']=[visitor,leader]
# Switch 0x23 skips recognition and the faint/recovery handlers for a
# regular leader. Give this shorter sequence its own release number.
handlers=visitor[5][7]
visitor[5][8]=[handlers[i] for i in (0,1,3,4,8)]
for key,release in [('Farewell',8),('FarewellHoOh',7)]:
    if release==8:
        for _,_,steps in beats[key].values():
            for step in steps:
                if step==['cue',7]:
                    step[1]=release
        # The jump past the recognition line retains both following releases.
        beats[key][7][2]=[['cue',8],['await',5]]
    exits[key]={len(beats[key])-1:[['cue',release]]+
        [movement(i,0) for i in range(0x16ddd0,0x16de50,16)]}
# The square debate rejoins at label 8, whatever answer the leader gives.
western='Western expedition'
crowd_names='Lombre Bellsprout Wynaut Wobbuffet Charizard Blastoise'
add(western,0x16eab4,'0-8',crowd_names)
# Wynaut reuses a string from an earlier scene, outside messages()'s range.
raw(western,0x16ede4,'Wynaut')
add(western,0x16eab4,'9-15',crowd_names)
assert command(0x16f018)[0]==0xd5
raw(western,0x16f024)
choices=[]
branches=[]
for label,span in enumerate(('16-17','18-19','20-26'),5):
    at=0x16f028+16*(label-5)
    assert command(at)[:3]==(0xd9,0,label)
    choices.append(operand(at+12,[]))
    branch='westernAnswer'+str(label)
    branches.append(branch)
    add(branch,0x16eab4,span,crowd_names)
questions[western]={17:[choices,branches]}
add(western,0x16eab4,'27-60',crowd_names)
# Switch 57 in each onlooker's script chooses a different reaction.
# The next common release follows the last handler for that answer.
for actor,cue,at,other in [(2,7,0x170aac,0x170b9c),(3,8,0x170e5c,0x170ebc),
                           (4,9,0x17122c,None),(5,10,0x1716ec,None)]:
    assert command(at+16)[0:3]==(0xc0,0,57)
    handlers=sets['1/46'][actor][5][cue]
    first=12 if cue==10 else 4
    if other:
        handlers[first]=[['call',40],['signal',5]]
    else:
        handlers[first]=[]
    other_index=len(handlers)
    if other:
        handlers.append([movement(other,0),movement(other+16,0)])
    me_index=len(handlers)
    handlers.append([['call',42]])
    for j,branch in enumerate(branches):
        if j==2 or (other and j!=cue-7):
            beats[branch][0][2].insert(0,['resume',actor,cue,me_index if j==2 else other_index])
    beats[western][18][2].insert(0,['resume',actor,cue,first+(2 if other else 1)])

add('Pond', 0x17f9ac, '0-13', 'Medicham Ekans')
add('Pond plan', 0x180710, '0-10', 'Medicham Ekans')
# Both denials reuse the earlier pond conversation's strings.
for at,speaker in [(0x180a14,'Medicham'),(0x180a44,'Ekans'),(0x180a54,'Ekans')]:
    raw('Pond plan',at+12,speaker)
add('Ekans', 0x181368, '0-7', 'Ekans')
add('Save Medicham', 0x18e110, '0-10')
add('Wish Stone', 0x1daa74, '0-14', 'Medicham Ekans')
question('Gengar missing', 0x18eb98, 'notSeen', 'Medicham', 'joking')
add('joking', 0x18ec28, '0-1', 'Medicham Ekans')
add('notSeen', 0x18ec28, '2', 'Medicham Ekans')
# Ekans's second sector replaces the stationary visitor for the jump.
station,leader,snake=sets['3/9']
station[5]=snake[5]
leader[4]=0
leader[5]={}
sets['3/9']=[station,leader]
exits['Ekans']={7:[movement(0x1814cc,0)]}
add('Gengar missing', 0x18ec28, '3-13', 'Medicham Ekans')
add('Freeze rumor', 0x178b54, '0-1')
add('Ninetales rumor', 0x178c5c, '0-1')
add('Escort', 0x1dbc70, '0-7', 'Gengar')
question('Escort', 0x1dbd10, 'refuseFreeze', 'Gengar')
add('refuseFreeze', 0x1dbc70, '9-13', 'Gengar')
question('refuseFreeze', 0x1dbea0, 'refuseFreeze', 'Gengar')
add('Escort', 0x1dbc70, '8 14-17', 'Gengar')
add('freezeReturn', 0x1dc730, '0-2', 'Gengar')
add('9-Tail Crest', 0x2567b4, '0-42', 'Gengar Ninetales')
raw('Murky escort', 0x1dcaa4, 'Gengar')
question('Murky escort', 0x1dcab4, 'refuseMurky', 'Gengar')
add('refuseMurky', 0x1dc8b4, '6-10', 'Gengar')
question('refuseMurky', 0x1dccd4, 'refuseMurky', 'Gengar')
add('Murky escort', 0x1dc8b4, '1-5', 'Gengar')
raw('Murky escort', 0x1dcd44)
for at in (0x1dcda4, 0x1dcdb4, 0x1dcdc4):
    raw('Murky escort', at, 'Gengar')
add('spirit', 0x22b160, '0-6')
for at in range(0x22bbcc, 0x22bc50, 32):
    narrate('voices', at, 1)
for at in range(0x22b46c, 0x22b4d0, 32):
    narrate('wishBack', at, 1)
narrate('epilogue', 0x22bf5c, 5)
# End card, yes/no prompt and the save command in the Yes branch.
assert command(0x22c000)[0] == 0xd3
assert [command(i)[:3] for i in (0x22c010,0x22c020)] == [(0xd9,0,0),(0xd9,0,1)]
assert command(0x22c050)[:2] == (0x3c,14)
raw('saveAdventure', 0x22c00c)
narrate('postgame', 0x1ec2e8, 8)
add('postgame', 0x1ec638, '0-4')
entrance('postgame',0x1c8208,0x1c8408,'Caterpie Metapod')
# The four walk to the square together as the camera fades.
finish_station('postgame',0x1c841c,0x1c848c)
add('dais', 0x26ac5c, '0-42', 'Gengar Gardevoir')
add('trial', 0x2169d0, '0-6', 'Gengar Gardevoir')
# Compile the judge's label, question, choice and jump commands. Keep
# backward edges so the judge can challenge an answer or repeat a question.
trial = {}
trial_names = {4:'protect', 12:'curse', 13:'understand', 15:'abandon',
               24:'caring', 25:'hatred', 10:'verdict'}
line = 7
for i in range(0x216ab4, 0x217600, 16):
    op, _, label, _, _ = command(i)
    if op == 0xf4:
        if trial and not node.get('choices') and 'jump' not in node:
            node['jump'] = label
        node = trial[label] = {'key': trial_names.get(label, 'judge'+str(label))}
    elif op == 0x33:
        add(node['key'], 0x2169d0, str(line), 'Gengar Gardevoir')
        line += 1
        if line == 56:
            break
    elif op in (0xd4,0xd9):
        p = ptr(i+12)
        text = clean(rom[p:rom.index(0,p)].decode('latin1'), ['@hero','@partner','Gengar','Gardevoir'])
        if op == 0xd4:
            node['prompt'] = text
            prompt = rom[p:rom.index(0,p)].decode('latin1')
            if '#W' in prompt:
                node['speech'] = clean(prompt.replace('#W','{wait}'), ['@hero','@partner','Gengar','Gardevoir']).replace('{wait}', '#W')
            node['choices'] = []
        else:
            node['choices'].append([text, label])
    elif op == 0xe7:
        node['jump'] = label
    else:
        raise ValueError(hex(i))
assert line == 56 and sum('choices' in n for n in trial.values()) == 12
add(40, 0x26c2f4, '0-36', 'Gengar Gardevoir @hero Ninetales')
verdict_length = len(scenes['40'])
add(40, 0x1dd47c, '0-13', 'Gengar Gardevoir')

# Initial invitation and the separate script after a full Friend Area.
for key, addresses in [
    ('invitation', [0x178d58,0x178d68]),
    ('joinPrompt', [0x178d78]),
    ('declined', [0x179008]),
    ('Gardevoir', [0x178de8,0x178e28]),
    ('areaFull', [0x178f78,0x178f98,0x178fa8,0x178fb8]),
    ('roomPrompt', [0x16b7ec]),
    ('roomReady', [0x16b84c,0x16b86c]),
    ('noRoom', [0x16b99c,0x16b9ac,0x16b9bc,0x16b9cc]),
    ('stillFull', [0x16b9fc,0x16ba0c,0x16ba1c,0x16ba2c]),
]:
    for at in addresses:
        raw(key, at, '' if rom[at-12]==0x32 else 'Gardevoir', ['@hero','Gardevoir'])
# T01P01 talk scripts. Read the actor bindings in each conversation
# separately because a single interaction can have several speakers.
add('squareTour',0x13d4e8,'0-6 10-15')
# P03/12 alternates partner voice blocks with the live bulletin board.
add('officeTour',0x18fd58,'0-3')
add('officeJobs',0x18ff38,'0-6 14-15')

square = {}
square_positions = {}
locals_by_id = {11:'Metapod',12:'Butterfree',365:'Whiscash',50:'Diglett',51:'Dugtrio',
    333:'Medicham',23:'Ekans',94:'Gengar',388:'Wynaut',227:'Wobbuffet',10:'Caterpie',300:'Shiftry',296:'Lombre',235:'Granbull',6:'Charizard',273:'Tyranitar',
    65:'Alakazam',81:'Magnemite',69:'Bellsprout',234:'Snubbull',189:'Jumpluff',
    380:'Kecleon',53:'Persian',341:'Gulpin',115:'Kangaskhan',40:'Wigglytuff',
    9:'Blastoise',249:'Octillery',76:'Golem',352:'Spinda'}
# T01P01 (Square), T01P02A (pond), T01P03 (post office), and the rescue base.
# Only compile linear interactions here. Questions and conditional runs
# are split into separate responses below.
local_groups = {
    1:(1,7,8,11,12,13,14,15,18,24,25,27,29,30,34,35,36,38,42,44,50),
    3:(1,4,10,11,12,13,14,15,16,20,25,26,27,30),
    4:(1,6,10,16,23,24,25,26,28),
    101:(32,37,53,77,84,87,88,90)
}
for start,(map_id,group,players,index,links) in sorted(sources.items()):
    if index < 0 or group not in local_groups.get(map_id,()):
        continue
    if map_id==1 and group==50 and index in (0,3):
        continue
    if map_id==3 and ((group==16 and index not in (1,2)) or
                      (group==20 and index!=0) or (group==25 and index!=1) or
                      (group==26 and index!=0) or (group==27 and index==0) or
                      (group==30 and index not in (2,3))):
        continue
    if map_id==3 and (group,index) in ((1,1),(15,2)):
        continue  # Same conversation from either participant.
    if map_id==4 and group==1 and index not in (1,2,9,10):
        continue
    if map_id==101 and group==77 and index<3:
        continue
    species = players[index][0]
    if species not in locals_by_id or start == 0x144938:
        continue
    name = locals_by_id[species]
    actors = ['@hero',name]+[None]*7
    if map_id==1 and group == 12:
        actors[:2] = ['Jumpluff','Shiftry']
    lines = []
    for i in range(start+16,start+4096,16):
        op,mode,arg,x,y = command(i)
        if op in (0,0xf6,0xf0,0xf1,0xef,0xee):
            break
        if op == 0x2d and mode == 7 and map_id==101 and group==53 and 0 < arg < len(actors):
            actors[arg] = name
        if op == 0x2d and mode == 9:
            actors[arg] = '@partner' if x == 34 else locals_by_id[word(0x11e63c+12*x)>>16]
        if op == 0x34:
            if (map_id,group)==(101,53):
                portrait('local101-53-'+str(index),len(lines),i,start)
            line = operand(i+12,actors)
            assert actors[arg] and not re.search(r'[~#$]',line), (hex(i),line)
            lines.append(actors[arg]+': '+line)
    if not lines:
        continue
    if map_id!=1:
        scenes['local%d-%d-%d'%(map_id,group,index)] = lines
        continue
    entries = square.setdefault(group,[])
    shared = next((key for _,key in entries if scenes[key]==lines),None)
    if shared:
        # Both halves of a conversation are interactive, with the same script.
        if name != 'Kecleon' and all(a!=name for a,_ in entries):
            entries.append([name,shared])
            square_positions[str(group)+'/'+name]=players[index][2:4]
        continue
    key = 'square'+str(group)+'-'+str(index)
    scenes[key] = lines
    entries.append([name,key])
    square_positions[key]=players[index][2:4]

# The purple counter opens a second sector, with both brothers speaking.
for group,start,count in [(24,0x153894,7),(29,0x162190,6),(30,0x163b24,6),(38,0x16b150,6)]:
    assert sources[start][:2]==(1,group)
    lines=[]
    for at in range(start+16,start+2048,16):
        op,mode,arg,x,y=command(at)
        if op==0x34:
            speaker={2:'Kecleon',3:'Purple Kecleon'}[arg]
            lines.append(speaker+': '+operand(at+12,['@hero','@partner','Kecleon','Kecleon']))
        if len(lines)==count:
            break
    assert len(lines)==count
    key='brothers'+str(group)
    scenes[key]=lines
    square[group].insert(1,['Purple Kecleon',key])
for group in (34,35,36,50):
    i=next(i for i,row in enumerate(square[group]) if row[1]=='square'+str(group)+'-'+str(5 if group==50 else 2 if group==34 else 1))
    square[group][i][0]='Purple Kecleon'
square_positions['rankTalk']=sources[0x144938][2][sources[0x144938][3]][2:4]
for group,who in [(39,'Smeargle joined'),(40,'Lombre'),(41,'Alakazam'),(50,'Relic rumor'),(51,'Freeze rumor'),(52,'Gardevoir')]:
    players=next(p for m,g,p,n,l in sources.values() if m==1 and g==group)
    square_positions[who]=players[0][2:4]
    if group==50:
        square_positions['Shiftry']=players[3][2:4]
square[11].append(['Snubbull','rankTalk'])
raw('rankTalk',0x144984,'Snubbull')
question('rankTalk',0x144994,'claimGold','Snubbull','humble')
for at in (0x1449d4,0x1449e4,0x1449f4):
    raw('humble',at,'Snubbull')
for at in (0x144a24,0x144a34):
    raw('claimGold',at,'Snubbull')

# Post Office questions and conditional rumors. Read the explicit
# operands so that backwards string references stay in script order.
def remarks(key, speaker, start, count):
    scenes[key] = []
    for at in range(start,start+16*count,16):
        assert rom[at-12]==0x34
        scenes[key].append(speaker+': '+operand(at,['@hero',speaker]))

remarks('swim','Diglett',0x1919d4,2)
question('swim',0x191a14,'cannotSwim','Diglett','canSwim')
remarks('canSwim','Diglett',0x191a54,2)
remarks('cannotSwim','Diglett',0x191ab4,3)
remarks('jobTip','Snubbull',0x191d68,1)
question('jobTip',0x191d78,'explainJobs','Snubbull','knowJobs')
remarks('knowJobs','Snubbull',0x191db8,1)
remarks('explainJobs','Snubbull',0x191de8,7)
remarks('skyBlueHint','Octillery',0x18ab68,5)
remarks('constrictor','Octillery',0x18abd8,2)
remarks('rareChansey','Bellsprout',0x18af58,4)
remarks('metChansey','Bellsprout',0x18afb8,4)
remarks('isChansey','Bellsprout',0x18b018,4)
remarks('recognition','Bellsprout',0x18b088,3)
scenes['isChansey'].extend(scenes.pop('recognition'))
remarks('happyChansey','Bellsprout',0x18b0e8,2)
remarks('lostDive','Whiscash',0x17eb90,7)
remarks('young','Whiscash',0x17ec30,2)

remarks('afterQuake','Whiscash',0x184bc8,3)
for key in ('cleared','silk','scared','takeCare','cavernNews','skySupport','evolveFriends'):
    for speaker,suffix in [('Caterpie','Child'),('Metapod','Metapod'),('Butterfree','Mother')]:
        lines=[line for line in scenes[key] if line.startswith(speaker+':')]
        if lines:
            scenes[key.replace('Friends','')+suffix]=lines

# T01P03. The father and son share a conversation initiated by either
# actor. Keep the short exclamations and offscreen calls in script order.
for group,start,count in [(16,0x191038,6),(19,0x192354,6),(20,0x192a0c,11),
                          (21,0x1938dc,13),(22,0x194820,10),(1,0x18b75c,18)]:
    assert sources[starts[bisect_right(starts,start)-1]][:2]==(4,group)
    lines=[]
    for at in range(start,start+4096,16):
        if rom[at-12]==0x34:
            speaker={2:'Dugtrio',3:'Diglett',255:'???'}[rom[at-10]]
            lines.append(speaker+': '+operand(at,['@hero','@partner','Dugtrio','Diglett']))
            if len(lines)==count:
                break
    assert len(lines)==count
    scenes['seaside'+str(group)]=lines
remarks('waitingDiglett','Diglett',0x194f08,1)

# HABITAT_TALK prints one observation chosen when a resident spawns.
scenes['areaMoods']=[operand(0x13237c+i*4,[]) for i in range(18)]
scenes['areaHello']=[operand(0x11f300,[])]
for key,address in [('release',0xdd388),('releaseRare',0xdd420),('join',0xdd4c4),
                    ('standby',0xdd4f4),('lead',0xdd534),('goodbye',0xdd564),
                    ('give',0xdd594),('swap',0xdd5b8),('take',0xdd60c),('store',0xdd63c)]:
    text=rom[address:rom.index(0,address)].decode('latin1')
    scenes['area_'+key]=[clean(page,['@hero','@first']).replace('$i0','@second').replace('$i1','@area')
                          for page in text.split('#P')]

# B01P02 groups 12-14. The wish recruit isn't added until the
# leader has accepted. Refusing twice ends the offer.
add('wishVisitor',0x1e5950,'0-6','@first')
add('wishAccepted',0x1e5950,'7','@first')
add('wishReconsider',0x1e5950,'8-10','@first')
add('wishDeclined',0x1e5950,'11-12','@first')
# The first line is shared by all three groups and points backwards.
for key,start in [('wishCrest',0x1e663c),('wishMoney',0x1e7088)]:
    raw(key,start,'@partner')
    voices[key]={0:variants(start-12,['@hero','@partner'])[1]}
add('wishCrest',0x1e664c,'0-9')
add('wishMoney',0x1e7098,'0-3')

# T01P05 construction sign and both ten-entry gCommonMakuhita tables.
assert command(0x199768)[:2]==(0x3b,14)
assert [command(0x199778+i*16) for i in range(5)]==[(0xcc,0,0,n,0) for n in range(1,6)]
assert command(0x1997e8)==(0x3c,44,0,73,0)
scenes['dojoClosed']=[operand(a,[]) for a in (0x199574,0x199584,0x199594)]
def dojo_notice(at):
    text = rom[at:rom.index(0,at)].decode('ascii')
    assert all(row.startswith('#+') for row in text.split('\n'))
    return formatted(text, [])

dojo_notices = [dojo_notice(ptr(a)) for a in (0x199574,0x199584,0x199594)]
dojo_dialogue=[]
dojo_doll=rom[0xe0778:rom.index(0,0xe0778)].decode('ascii').replace('$n0','@leader')
dojo_doll=re.sub(r'#C.|#R|#\+','',dojo_doll)
assert 'Bonsly Doll' in dojo_doll and rom[0xe07d8:0xe07e0]==b'Go Train'
assert rom[0xe081c:0xe0826]==b'Courses\0\x87B'
for i in range(20):
    address=ptr(0xd9fc8+4*i)
    assert 0xda018<=address<=0xdaa44
    msg=rom[address:rom.index(0,address)].decode('latin1')
    line=re.sub(r'#C.|#R','',window_text(msg)).replace('$m0','@maze')
    assert '$' not in line and not re.search(r'#[^PW]',line)
    dojo_dialogue.append(line)
    scenes['dojo'+str(i)]=['Makuhita: '+clean(page,[]).replace('@species','@first')
                            for page in msg.split('#P')]

dungeonVoices = {}
# Dungeon encounters use a different table. Each message header has
# the actor species ID at -8 and a ROM string pointer at -4.
# Messages shared with another encounter can point backwards or fall
# immediately outside the contiguous text range. Merge in operand order.
shared = {
    'wishSleep':[0x105554], 'wishAwake':[0x105670],
    'rematch12': [0x102a20], 'rematch16': [0x1033a8,0x103484],
    'retry18': [0x103900], 'retry42': [0x103d94,0x103e30],
    'rematch23': [0x10404c], 'retry34': [0x1042b4], 'rematch37': [0x104774],
    35: [0x10478c], 60: [0x104ce8],
}


centeredPages = {}
fieldPages = {}
wishPages = {}
def encounter(zone, boss, first, last, slots=None, pointers=None):
    names = ['@hero', '@partner', *(slots or [boss])]
    lines = scenes.setdefault(zone if isinstance(zone, str) and zone[0].isalpha() else 'encounter' + str(zone), [])
    # Preserve the cartridge page breaks for these postgame encounters.
    wing_boss = str(zone).removeprefix('retry').removeprefix('rematch').removeprefix('empty') in ('34','37','35','60')
    paged = str(zone).startswith('wish') or wing_boss or zone in ('empty53','empty62',26,'empty26','rescueMedicham',23,'rematch23','empty23','rematch6','rematch10','rematch12','empty6','empty10','empty12',
                     20,'empty20',21,'empty21',19, 'empty19', 29, 'retry29', 'empty29', 'musicBox') or str(zone).startswith(('27-', 'part'))
    def clean_page(line):
        line = re.sub(r'~([0-9a-fA-F]{2})', lambda m: bytes.fromhex(m[1]).decode('cp1252'), line)
        line = line.replace('\x81\x60\x81\xf4', '♪')
        line = re.sub(r'#C.|#(?:R|\+|W)', '', line).replace('#P',' ')
        line = re.sub(r'\$m(\d)', lambda m: names[int(m[1])], line)
        assert not re.search(r'[~#$]', line), (zone, line)
        line = ' '.join(line.split())
        assert line.isprintable(), line
        return line

    def pages(p):
        text = rom[p:rom.index(0,p)].decode('latin1')
        if str(zone).startswith('part') or zone == 'musicBox':
            for page in text.split('#P'):
                assert page.startswith('#+')
                centeredPages.setdefault(zone, []).append('#W'.join(
                    '\n'.join(clean_page(row) for row in part.split('\n')) for part in page.split('#W')))
        return [clean_page(page) for page in (text.split('#P') if paged else [text])]

    if pointers:
        assert ptr(pointers[0]) == first and ptr(pointers[-1]) == last
        for at in pointers:
            lines.extend(pages(ptr(at)))
        return
    extras = shared.get(zone, [])
    for i in sorted(set(range(first-4, last, 4)).union(extras)):
        p = int.from_bytes(rom[i:i+4], 'little') - 0x8000000
        if i in extras:
            assert 0x100000 <= p < 0x106450 and p % 4 == 0 and not rom[i-2]
        elif not (first <= p <= last and i < p < i+600 and p % 4 == 0) or rom[i-2]:
            continue
        actor = int.from_bytes(rom[i-4:i-2], 'little')
        speaker = {426:'@partner', 6:'Charizard', 273:'Tyranitar', 50:'Diglett', 23:'Ekans', 65:'Alakazam',
                   333:'Medicham'}.get(actor, boss)
        if (wing_boss or zone in (19,21,23,26,'rematch23')) and actor == 427:
            speaker = '???'
        if actor == 426:
            # Alternate records immediately precede their default in 12-byte
            # rows. Dungeon allow types differ from ground speech styles.
            j = i-12
            while word(j-4)&0xffff == 426 and word(j-4)>>16 in (7,1,280):
                style = {7:1,1:2,280:3}[word(j-4)>>16]
                choices = dungeonVoices.setdefault('encounter'+str(zone) if isinstance(zone,int) else zone,{})
                choices.setdefault(len(lines),{})[style] = pages(ptr(j))[0]
                j -= 12
        wish = zone in (26, 'rescueMedicham') or str(zone).startswith('wish')
        if wish or zone == 'rescueSmeargle' or ((wing_boss or zone in (23,'rematch23')) and not str(zone).startswith('empty')):
            key = 'encounter'+str(zone) if isinstance(zone,int) else zone
            raw = rom[p:rom.index(0,p)].decode('latin1')
            for part, plain in zip(raw.split('#P'), pages(p), strict=True):
                speech = '\n'.join(clean_page(row.replace('#W','{wait}')).replace('{wait}', '#W')
                                   for row in part.split('\n'))
                assert ' '.join(speech.replace('#W','').split()) == plain, (key,speech,plain)
                table = wishPages if wish else fieldPages
                table.setdefault(key, []).append((speaker + ': ' if actor else '') + speech)
        for page in pages(p):
            lines.append(('' if zone == 62 or actor == 0 else speaker + ': ') + page.strip())
    assert lines, zone


encounter(2, 'Skarmory', 0x100774, 0x100bd8, ['Diglett', 'Skarmory'])
encounter(3, 'Gengar', 0x100dc8, 0x1010dc, ['Metapod', 'Gengar', 'Caterpie'])
encounter(6, 'Zapdos', 0x1014c8, 0x1017c0, ['Shiftry', 'Zapdos'])
encounter(10, 'Moltres', 0x101aa8, 0x102114)
encounter(12, 'Articuno', 0x102490, 0x1028c4)
encounter('cavernPit', 'Groudon', 0x102b28, 0x102e60, ['Groudon', 'Alakazam'])
encounter(16, 'Groudon', 0x102e88, 0x103158, ['Groudon', 'Alakazam'])
encounter(18, 'Rayquaza', 0x10350c, 0x10382c)
encounter(42, 'Mankey', 0x103be4, 0x103d5c)
encounter(23, 'Mewtwo', 0x103eb0, 0x104014)
encounter(34, 'Entei', 0x10415c, 0x104204)
encounter(37, 'Raikou', 0x10445c, 0x1045bc)
encounter(35, 'Suicune', 0x10479c, 0x104920)
encounter(60, 'Ho-Oh', 0x104ae0, 0x104cc0)
# Both 0x8AB82 and 0x8ABF0 use the same last two challenge records.
for table, opening in [(0x8abcc,0x104e6c),(0x8ac30,0x104f70)]:
    assert [ptr(ptr(i)+8) for i in range(table,table+12,4)] == [opening,0x104f08,0x104f3c]
# Northern Range 25F. The retry jumps straight to the second speech.
assert word(0x8abc8)==0x1bd and word(0x8abc4)==0x007000fc
assert word(0x862d8)==0x143
for at,frames in [(0x8ab54,30),(0x8ab68,2),(0x8ab76,32),(0x8ab9c,10),(0x8ac0a,10)]:
    assert rom[at:at+4]==bytes([frames,0x20,0x46,0x21])
for at in (0x8ab88,0x8ab92,0x8abf6,0x8ac00):
    assert word(at)==0xf000 | ((0xf800+(0x8ac50-at-4)//2)<<16)
assert rom[0x8ab62:0x8ab64]==bytes.fromhex('1821')
assert rom[0x8abb4:0x8abb6]==rom[0x8ac22:0x8ac24]==bytes.fromhex('1021')
encounter(29, 'Latios', 0x104e6c, 0x104f3c)
encounter('retry29', 'Latios', 0x104f70, 0x104f70)
scenes['retry29'].extend(scenes['encounter29'][-2:])
latiosPages={}
for key,head in [('encounter29',0x104e60),('retry29',0x104f64)]:
    pages=[]
    for record in (head,0x104efc,0x104f30):
        at=ptr(record+8)
        raw=rom[at:rom.index(0,at)].decode('latin1').replace('~27',"'").replace('$m2','Latios')
        pages.extend('Latios: '+line.strip() for line in raw.split('#P'))
    assert [' '.join(line.replace('#W','').split()) for line in pages]==scenes[key]
    latiosPages[key]=pages
assert ptr(ptr(0x8ac4c)+8) == 0x100d48
# Guardian openings face the team north (direction 4).
for at in (0x8b13e,0x8b172,0x8b1a6):
    assert rom[at:at+2] == bytes.fromhex('0420')
for depth, guard in [(15,'Regirock'), (25,'Regice'), (35,'Registeel')]:
    record = ptr({15:0x8b15c,25:0x8b190,35:0x8b1c4}[depth])
    assert ptr(record+8) == 0x104fe0
    encounter('27-' + str(depth), guard, 0x104fe0, 0x104fe0)
# The drop and pickup records are interleaved with their strings. The four
# assembly records point backwards to their text, unlike most encounters.
for at in (0x8b012,0x8b092,0x8b112):
    assert rom[at:at+4] == bytes.fromhex('0a204621')
for depth, first, last in [(15,0x10504c,0x1050c0),(25,0x105118,0x105188),(35,0x1051dc,0x105250)]:
    encounter('part'+str(depth), '', first, last)
    assert len(scenes['part'+str(depth)]) == 4
encounter('musicBox', '', 0x1052a0, 0x1053ac, pointers=[0x10531c,0x105360,0x1053a8,0x105434])
assert len(scenes['musicBox']) == 8
for at, frames in [(0x46e4e,60),(0x46e84,60),(0x46ea2,10),(0x46ebc,10)]:
    assert rom[at:at+4] == bytes([frames,0x20,0x41,0x21])
# Wish Cave. Check the waits around the turns, jumps and approach on
# B20F and the two anonymous speeches and descent on B99F.
for at,frames in [(0x8ca2a,10),(0x8ca38,10),(0x8ca4c,10),(0x8ca5a,10),
                  (0x8ca6a,32),(0x8ca78,32),(0x8ca92,10),(0x8caac,20),
                  (0x8cabc,4),(0x8cad4,20),(0x8cae2,10),(0x8cb16,32),
                  (0x8b470,64),(0x8b47e,10),(0x8b48c,10),(0x8b4aa,60),
                  (0x8b4b8,90),(0x8b4c6,10),(0x8b4d4,10),(0x8b62e,10),
                  (0x8b63c,150),(0x8b674,10),(0x8b688,10),(0x8bc3a,3)]:
    assert rom[at:at+4] == bytes([frames,0x20,0x46,0x21]),hex(at)
assert word(0x8caf4)&0xffff == 0x2417  # 24 steps, inclusive
assert word(0x8bc44)&0xffff == 0x2c18  # 25 directions before hiding
assert word(0x8bc50)&0xffff == 0x2001
encounter('rescueMedicham','Medicham',0x106784,0x106840)
assert ptr(0x105798)==0x105778
scenes['wishPrompt']=[operand(0x105798,['@hero','@partner','Jirachi'])]
assert ptr(0x105b70)==0x105b74
scenes['wishReceipt']=[operand(0x105b70,[]).replace('$i0','@area').replace('@species','@hero')]
encounter(26, 'Jirachi', 0x105444, 0x105518)
for key, first, last in [
    ('wishSleep',0x105564,0x105600), ('wishAwake',0x105680,0x1056e8),
    ('wish0',0x105828,0x105828), ('wishPower',0x1058b4,0x1058d0),
    ('wishEnd',0x1058ec,0x105948), ('wish1',0x105980,0x105980),
    ('wishRetry',0x105a14,0x105a14), ('wish2',0x105ae0,0x105ae0),
    ('wishArea',0x105b2c,0x105b2c), ('wish3',0x105bb4,0x105bb4),
    ('wishStrength',0x105c00,0x105c00), ('wish4',0x105d38,0x105d38),
    ('wishGood',0x105d8c,0x105da8),
]:
    encounter(key, 'Jirachi', first, last)

# The boss routines load message records through Thumb literal pools.
for pool, texts in [
    (0x876f0,[0x101948,0x10197c,0x1019a0,0x1019f0,0x101a10]),
    (0x87d1c,[0x102338,0x1023a4,0x1023d0,0x10240c,0x102460]),
    (0x88470,[0x102990,0x1029c0,0x10284c,0x102a30,0x102a80]),
    (0x8bf84,[0x105e94,0x105f04,0x105f44,0x105f80,0x105fac,0x105fe4]),
]:
    assert [ptr(ptr(pool+4*i)+8) for i in range(len(texts))]==texts
# The descent loops load the height into r4 and subtract five each frame.
for start,end,height in [(0x87732,0x87746,200),(0x87d60,0x87d74,200),(0x884aa,0x884d2,250)]:
    assert word(start)&0xffff==0x2400+height and word(end)&0xffff==0x3c05
assert word(0x8bf0a)&0xffff==0x210d and word(0x8bf12)&0xffff==0x202b
assert ptr(ptr(0x87c9c)+8)==0x100d48
assert ptr(ptr(0x8bec4)+8)==0x1043e8
encounter(20, 'Lugia', 0x105e94, 0x105fe4)
# The first two spoken records use the anonymous species 427 until the reveal.
assert [ptr(ptr(i)+8) for i in range(0x8c2b4,0x8c2d0,4)] == [
    0x106080,0x1060c8,0x106110,0x10614c,0x106220,0x106250,0x106288]
assert ptr(ptr(0x8c21c)+8) == 0x1043e8
# B40F hides Kyogre through the second roar. The first pulse runs
# inside the reveal routine; the following three run between records.
assert rom[0x8c14a:0x8c14e]==bytes.fromhex("0120c871")
assert rom[0x8c388:0x8c38c]==bytes.fromhex("0020c871")
assert rom[0x8c262:0x8c266]==bytes.fromhex("00f07df8")
assert rom[0x8c38c:0x8c390]==bytes.fromhex("fff7a2ff")
for at in (0x8c22a,0x8c238,0x8c244,0x8c252,0x8c28a):
    assert rom[at:at+4]==bytes([10,0x20,70,0x21])
# Three short forward Thumb calls to the palette effect between records.
for at in (0x8c26c,0x8c276,0x8c280):
    assert word(at) == 0xf000 | ((0xf800 + (0x8c2d4-at-4)//2) << 16)
encounter(19, 'Kyogre', 0x106080, 0x106288, ['Kyogre', 'Groudon'])
assert len(scenes['encounter19'])==10
assert scenes['encounter19'][4].startswith('???: My duels against Groudon')
assert scenes['encounter19'][7].startswith('Kyogre:')
# The first Deoxys record names species 427 (anonymous). The real
# species, 414, speaks after the transition at 0x8C550.
records=[ptr(i) for i in range(0x8c4b0,0x8c4c0,4)]
assert [ptr(i+8) for i in records]==[0x1062c0,0x1062f4,0x106374,0x10639c]
assert [word(i+4)&0xffff for i in records]==[427,414,414,414]
assert ptr(ptr(0x8c460)+8)==0x103e40
for at,target in [(0x8c472,0x8c550),(0x8c47c,0x8c4c4),(0x8c486,0x8c4c4),(0x8c57c,0x8c4c4)]:
    delta=(target-at-4)//2
    assert word(at)==(0xf000|((delta>>11)&0x7ff))|((0xf800|(delta&0x7ff))<<16)
encounter(21, 'Deoxys', 0x1062c0, 0x10639c)
# Both bosses stay hidden for the first speech, then appear in the flash.
for hide,reveal,pan,back in [(0x8be3c,0x8c0f4,0x8be50,0x8bf76),(0x8c3e0,0x8c578,0x8c3f2,0x8c4a2)]:
    assert rom[hide:hide+4]==bytes.fromhex("0120c871")
    assert rom[reveal:reveal+4]==bytes.fromhex("0020c871")
    assert rom[pan:pan+2]==bytes.fromhex("0339")
    assert rom[back:back+2]==bytes.fromhex("1021")
bossPages={}
for key,records in [('encounter20',[0x105e88,0x105ef8,0x105f38,0x105f74,0x105fa0,0x105fd8]),
                    ('encounter21',records)]:
    pages=[]
    for record in records:
        at=ptr(record+8)
        for raw in rom[at:rom.index(0,at)].decode('latin1').split('#P'):
            speaker=scenes[key][len(pages)].split(':')[0]
            line=re.sub(r'#C.|#R','',raw.strip()).replace('~2c',',').replace('$m2',speaker)
            pages.append(speaker+': '+line)
    assert [' '.join(v.replace('#W','').split()) for v in pages]==scenes[key]
    bossPages[key]=pages
# Howling Forest 15F and Purity Forest 99F. Verify Thumb calls for
# the camera walks, reactions, celebration and refusal against B24E.
for at,target in [(0x8cc4a,0x86448),(0x8cc4e,0x86598),
                  *[(i,0x86598) for i in range(0x8c6aa,0x8c6ba,4)],
                  (0x8c6ce,0x6cdd4),(0x8c6f6,0x6cdd4),(0x8c78c,0x861d4),
                  (0x8c7ec,0x861d4),(0x8c864,0x861f8),(0x8c876,0x861f8),(0x8c892,0x8c8e0)]:
    delta=(target-at-4)//2
    assert word(at)==(0xf000|((delta>>11)&0x7ff))|((0xf800|(delta&0x7ff))<<16)
# The maze controller faces the party north before its ten-frame pause.
assert ptr(0x106728)==0x10672c
encounter('encounterMaze','',0x10672c,0x10672c)
centeredPages['encounterMaze']=[dojo_notice(0x10672c)]
encounter('rescueSmeargle','Smeargle',0x106898,0x106940)
assert ptr(0x106984)==0x103e40
encounter('empty53','',0x103e40,0x103e40)
scenes['dungeonClear']=[rom[0x113290:rom.index(0,0x113290)].decode('ascii')]
assert scenes['dungeonClear']==['cleared the dungeon.']
encounter(62, 'Celebi', 0x1063dc, 0x106448)
# B24E 0808C730 and 0808C828. Reconsider loops back to the first menu.
for key, table in [('celebiOffer', 0x1065a8), ('celebiConfirm', 0x10660c)]:
    assert [word(table+i) for i in (8,16,24)] == [1,2,0xffffffff]
    encounter(key, 'Celebi', ptr(table), ptr(table+12), pointers=[table,table+4,table+12])
for key, table in [('celebiJoined', 0x8c818), ('celebiRefused', 0x8c8d0)]:
    operands = [ptr(table+i)+8 for i in (0,4,8)]
    encounter(key, 'Celebi', ptr(operands[0]), ptr(operands[-1]), ['Celebi','Celebi'], operands)

# Distinct dungeon scripts for previously faced, defeated and absent bosses.
for zone, boss, retry, rematch, empty, names in [
    (2, 'Skarmory', (0x100c9c,0x100ce8), None, 0x100d48, ['Diglett','Skarmory']),
    (3, 'Gengar', (0x10117c,0x101414), None, 0x10144c, ['Metapod','Gengar','Caterpie']),
    (6, 'Zapdos', (0x101808,0x101924), (0x101948,0x101a10), 0x101a44, ['Shiftry','Zapdos']),
    (10, 'Moltres', (0x102164,0x102304), (0x102338,0x102460), 0x100d48, None),
    (12, 'Articuno', (0x1028e0,0x102954), (0x102990,0x102a80), 0x102aa8, None),
    (16, 'Groudon', (0x1031a0,0x103358), (0x1033b8,0x103448), 0x103494, ['Groudon','Alakazam']),
    (18, 'Rayquaza', (0x103850,0x1038b4), (0x103910,0x103b3c), 0x103b64, None),
    (42, 'Mankey', (0x103da4,0x103de4), None, 0x103e40, None),
    (23, 'Mewtwo', None, (0x10405c,0x104120), 0x103e40, None),
    (34, 'Entei', (0x10424c,0x1042c4), (0x10431c,0x1043cc), 0x1043e8, None),
    (37, 'Raikou', (0x104604,0x1046ac), (0x1046d8,0x104750), 0x1043e8, None),
    (35, 'Suicune', (0x10493c,0x1049a4), (0x1049e0,0x104aa8), 0x1043e8, None),
    (60, 'Ho-Oh', None, (0x104cf8,0x104e18), 0x1043e8, None),
    (29, 'Latios', None, None, 0x100d48, None),
]:
    if retry:
        encounter('retry'+str(zone), boss, *retry, names)
    if rematch:
        encounter('rematch'+str(zone), boss, *rematch, names)
    encounter('empty'+str(zone), boss, empty, empty, names)
for zone, at in [(19,0x1043e8),(20,0x1043e8),(21,0x103e40),(26,0x105e20),(62,0x103e40)]:
    encounter('empty'+str(zone), '', at, at)

assert sum(len(row) for table in dungeonVoices.values() for row in table.values()) == 42

# Medicham grants item 54 on the return from B20F, not on clearing B99F.
assert rom[0x1dad48:0x1dad50] == bytes.fromhex('3c2c000036000000')
# 3C/2C grants a single item.
rewards = {}
for zone, commands in {
    0: [0x22ee38, 0x22ee58, 0x22ee78], 1: [0x231310, 0x231320],
    2: [0x1a8630, 0x1a8640], 40: [0x1dd5a0],
}.items():
    rewards[zone] = []
    for i in commands:
        assert rom[i:i+4] == bytes.fromhex('3c2c0000')
        rewards[zone].append(int.from_bytes(rom[i+4:i+8], 'little'))
# 3C/2B selects a four-byte reward at 081163BC. The 0x69
# branch at 0809CBC8 reads its amount from the second halfword.
payments = {}
for zone, at in [(1, 0x231300), (2, 0x1a8620)]:
    assert rom[at:at+4] == bytes.fromhex('3c2b0000')
    item, amount = struct.unpack_from('<HH', rom, 0x1163bc+4*word(at+4))
    assert item == 105 and amount == 500
    payments[zone] = amount
out = Path(__file__).resolve().parents[1] / 'data/rescue-scenes.js'
# Name input between the hero's thoughts and the partner's answer.
assert word(0x22cba4)==0x3d and word(0x22cba8)==1
assert scenes['awake'][17].endswith('my name is...)')
# B24E personality test, partner nickname and confirmation windows.
for key,at in [('partnerChoice',0xf27dc),('partnerName',0xf286c),('quizEnd',0xf2898),
               ('confirmName',0xdb688),('longName',0xdb6a4),('emptyName',0xdb6bc)]:
    pages=rom[at:rom.index(0,at)].decode('latin1').split('#P')
    scenes[key]=[clean(page.replace('$m0','$n0'),['@first']) for page in pages]
assert scenes['confirmName']==['Is the name @first OK?']
# GetStrWidth sums the advances in the system archive's kanji_a table.
assert rom[ptr(0x300548):ptr(0x300548)+7]==b'kanji_a'
font=ptr(ptr(0x30054c)+4)
glyphs=ptr(font+4)
widths={}
for i in range(word(font)):
    code,width=struct.unpack_from('<HH',rom,glyphs+i*12+4)
    if 32<=code<=255: widths[chr(code)]=width
assert widths['W']==10 and widths['i']<widths['W']
# Wild recruits, including the retry on blank input.
scenes['recruitName']=[rom[at:rom.index(0,at)].decode('ascii') for at in (0xfa05c,0xfa094)]
assert all('nickname' in line for line in scenes['recruitName'])
# Smeargle's two recruitment paths and HABITAT_TALK_S01E02A.
# Ground recruitment scripts bind different actor registers to the newcomer.
for key,at,n,name in [
    ('artistName',0x1d6b80,2,'Smeargle'),('artistRetryName',0x16b8a0,1,'Smeargle'),
    ('GardevoirName',0x178e6c,1,'Gardevoir'),('GardevoirRetryName',0x16b8a0,1,'Gardevoir'),
    ('MagnemiteName',0x13fd74,4,'Magnemite'),('AbsolName',0x250be4,3,'Absol'),
    ('LatiosName',0x1764b8,5,'Latios'),('LatiasName',0x176548,6,'Latias'),
    ('wishName',0x1db8f0,2,'@first')
]:
    assert rom[at]==0xd3 and rom[at+64]==0x3d
    scenes[key]=[operand(at+12,['@hero']*n+[name])]
    assert scenes[key]==['Give a nickname to '+name+'?']
assert command(0x11f45c)[:4]==(0xd5,0,1,1)
assert command(0x11f52c)[:4]==(0xa6,0,42,1)
for key,start,count in [('flagPending',0x11f3dc,3),('flagOffer',0x11f44c,2),
                        ('flagOptions',0x11f46c,2),('flagKeep',0x11f49c,1),
                        ('flagRequest',0x11f4ec,4)]:
    scenes[key]=[operand(start+16*i+12,[]) for i in range(count)]
    if key != 'flagOptions':
        for i in range(count):
            p = ptr(start+16*i+12)
            groundSpeech.setdefault(key, {})[i] = formatted(rom[p:rom.index(0,p)].decode('latin1'), [])
# Ground new-day handler: increment variable 41, wrap after 15 and clear 42.
assert rom[0x98c88:0x98c90]==bytes.fromhex('01320f2a00dd0022')

# The full-area retry shares a talk script with other recruits. Bind it
# to Gardevoir at her Square station rather than the first script user.
for key in ('roomPrompt','roomReady','noRoom','stillFull'):
    for beat in beats[key].values():beat[0]='1/52'
# The original owner of the shared retry conversation is Smeargle.
for key in ('roomPrompt','roomReady','noRoom','stillFull'):
    retry='smeargle'+key[0].upper()+key[1:]
    scenes[retry]=[text.replace('Gardevoir','Smeargle') for text in scenes[key]]
    groundSpeech[retry]={i:text.replace('Gardevoir','Smeargle') for i,text in groundSpeech[key].items()}
    beats[retry]={i:['1/39',owner,steps] for i,(_,owner,steps) in beats[key].items()}

# Speaker overrides above must apply to both the plain and timed forms.
for key, rows in groundSpeech.items():
    for index, speech in rows.items():
        assert ' '.join(speech.replace('#W','').split()) == scenes[key][index], (key, index)
data = '// Generated by tools/build-rescue-scenes.py from B24E.\nwindow.RescueScenes=' + json.dumps(scenes, ensure_ascii=False, indent=2) + ';\n'
# B24E talk0..42 and talkp0..42 SIRO files. Each species has four
# pointers in order: healthy, half HP, critical HP and level up.
speech = {}
partner_speech = {}
for entry in range(0x3b0b90, 0x3b0b90 + 86*8, 8):
    filename = rom[ptr(entry):rom.index(0, ptr(entry))].decode()
    match = re.fullmatch(r'talk(p?)(\d+)', filename)
    group = int(match[2])
    header = ptr(entry+4)
    assert rom[header:header+4] == b'SIRO'
    for slot in range(2 if group == 42 else 10):
        species = group*10 + slot
        if not 1 <= species <= 419:
            continue
        row = []
        for index in range(4):
            address = ptr(ptr(header+4)+slot*16+index*4)
            text = rom[address:rom.index(0,address)]
            assert text.startswith(b'$m0:')
            if b'__partner_conversion_' in text:
                continue
            text = text[4:].replace(b'\x83\xbf\x83\xc4',b'Pok~e9').decode('latin1')
            text = text.replace('\x81\x87','∞').replace('\x81~','×').replace('\x81\x94','♯').replace('\x81\x9b','○').replace('\x81\xf4','♪').replace('\x81\x60','~')
            row.append(clean(text, ['', '@leader', '', '@client']))
        if row:
            assert len(row)==4 and all(row)
            (partner_speech if match[1] else speech)[species] = row
assert len(speech)==419 and len(partner_speech)==10
data += 'window.RescueTalk=' + json.dumps(dict(normal=speech,partner=partner_speech), ensure_ascii=False, separators=(',', ':')) + ';\n'
data += 'window.RescueScenePayments=' + json.dumps(payments) + ';\n'
data += 'window.RescueSceneRewards=' + json.dumps(rewards) + ';\n'
# Script comparisons in EVENT_DIVIDE_FIRST and next-day transitions.
checks = {}
for key, pos in zip(['Dugtrio','Team Meanies','Caterpie','Punish bad Mankey','Rescue party','Underground'],
                    [0x123278,0x123478,0x1234c8,0x123f88,0x123fd8,0x124038]):
    op, judge, _, var, value = command(pos)
    assert (op,judge,var)==(0xb4,5,25)
    checks[key] = value
days = {}
for key,pos in zip(['Pond','Pond plan','Ekans','Gengar missing','Freeze rumor'],
                   [0x12291c,0x12292c,0x12293c,0x122a0c,0x122a1c]):
    op,label,var,episode,phase = command(pos)
    assert op == 0xb9
    branch = next(i for i in range(pos+16,pos+256,16) if command(i)[:3]==(0xf4,0,label))
    assert command(branch+16)==(0xa9,0,var,episode,phase+1)
    days[key] = [episode,phase,phase+1]
options = []
for i in (0x1a0b28, 0x1a0b38, 0x23f494, 0x23f4a4):
    assert rom[i-12]==0xd9
    options.append(rom[ptr(i):rom.index(0,ptr(i))].decode('latin1'))
# B01P01A group 68: the silent reunion is driven by the hero, not a
# dialogue operand. The station fades in, waits for cue 3, then fades out.
station = 0x1c6444
m,g,players,index,links = sources[station]
assert (m,g,index,len(players)) == (101,68,-1,13)
key = f'{m}/{g}'
assert command(station+64)[:3] == (0xe3,0,3)
assert command(0x1c67f0)[:3] == (0xe4,0,3)
assert command(0x1c6474)[:3] == (0x27,1,13) and command(0x1c64a4)[:3] == (0x28,1,13)
# E6 calls the local function which releases all ten crowd cues.
crowd = [movement(i,links) for i in range(0x1c6820,0x1c68c0,16)]
assert crowd == [['cue',n] for n in range(7,17)]
wait_for_light = False
steps = [['fade',command(0x1c6474)[3],True,0,1]]
for i in range(players[0][4]+16,0x1c67f0,16):
    if rom[i]==0xe6:
        steps.extend(crowd)
    elif (step:=movement(i,links)):
        # Both the camera and actors also signal 5. Only the light
        # controller completes the waits following cue 17.
        if step in (['cue',4],['cue',17]):
            wait_for_light = step[1]==17
        if wait_for_light and step==['await',5]:
            step = ['await','light']
        steps.append(step)
steps.extend([['fade',command(0x1c64a4)[3],False,0,1],movement(0x1c64b4,links)])
beats['reunion'] = {0:[key,0,steps]}
sets[key] = [[*a[:4],a[5],actor_actions(a[4],links,True) if j else {},a[6]]
             for j,a in enumerate(players)]
# The light controller releases the crowd, wakes the partner and signals
# the hero twice during its second cue. Preserve those separate waits.
header = ptr(0x11e258+m*4)
row = ptr(ptr(header+4)+g*8+4)
effects = {rom[a]:(point(a+4),ptr(a+8)) for a in
           (ptr(row+20)+12*j for j in range(word(row+16)))}
origin,light = effects[4]
assert light==0x1c7cb0 and effects[5][1]==0x1c6a20
handlers = []
reunionEffects = {}
def effect_track(x):
    effect = 0xb9cc4+36*x
    assert word(effect)==(2 if 171<=x<=174 else 3)
    file,track = word(effect+4),word(effect+12)
    main = ptr(ptr(0x174005c+file*8)+4)
    q = ptr(ptr(ptr(main+4)+track*4))
    duration = 0
    while rom[q]:
        duration += rom[q]
        q += 12
    assert duration
    return [file,track,duration,bool(word(effect+32)&256)]

for i in range(light+16,0x1c8030,16):
    op,mode,arg,x,y = command(i)
    if op==0xe3:
        assert arg==17
        handlers.append([])
    elif op==0x56:
        handlers[-1].append(['light',x])
        if x:
            reunionEffects[x] = effect_track(x)
    elif op==0xe4:
        handlers[-1].append(['signal','light'] if arg==5 else ['broadcast',arg])
    elif op==0xdb:
        handlers[-1].append(movement(i,links))
    elif op==0xde:
        handlers[-1].append(['awaitLight'])
partner = sets[key][1][5][6][0]
partner[partner.index(['signal',18])] = movement(effects[5][1]+32,links)
assert ['call',40] in partner
# Retry scenes start with both teammates waking up. The second actor
# also has an entry script before the first movement cue.
for start,(m,g,players,index,links) in sources.items():
    ident = f'{m}/{g}'
    if index==0 and ident in ('206/1','209/1','209/2','209/3'):
        for actor,source in zip(sets[ident][1:], [a for a in players[1:] if a[0]]):
            actor[5]=actor_actions(source[4],links,True)
    if index==0 and (193<=m<=203 or m in (205,208)) and ident in sets and players[1][0]==-2 and players[0][0]==-1:
        sets[ident][1][5] = actor_actions(players[1][4],links,True)

# The map station runs independently of each actor. AWAIT_CUE(3)
# separates the opening from the exit. Preserve card boundaries so that
# a narration interlude is not replayed as part of the next fade.
panoramas = ['172/1','173/1','173/2','173/3','175/1','175/2','176/1','177/1']
transitions = {}
for start,(m,g,players,index,links) in sources.items():
    key=f'{m}/{g}'
    if index!=-1 or (key not in sets and key not in panoramas):
        continue
    sections=[[]]
    for i in range(start+16,start+4096,16):
        op,mode,arg,x,y=command(i)
        if i in sources or op in (0,0xee,0xef,0xf0,0xf1,0xf6,0xe9):
            break
        if op==0x34 and key=='172/1':
            sections.append([])
        if op==0x39:
            if len(sections)>1 or key=='177/1':
                break
            sections[0].clear()
        if op==0xe3 and arg==3:
            sections.append([])
            continue
        step=movement(i,links)
        if step and step[0] in ('fade','wait','shake','await','cue'):
            sections[-1].append(step)
    if any(step[0]=='fade' for group in sections for step in group):
        transitions[key]=sections
cameras = {key:[[x,y,sector,actor_actions(script,links,True)] for x,y,sector,script,links in rows]
           for key,rows in tracks.items() if key in sets or key in panoramas}
cameras['101/68'].append([*origin,0,{17:handlers}])
# P01/6 SELECT_ENTITIES(7,0) brings the stalls and regulars into the tour.
regulars=next(p for m,g,p,n,l in sources.values() if m==1 and g==7)
sets['1/6'].extend([*a[:4],0,{},a[6]] for a in regulars if not a[5])
assert len(sets['1/6'])==10
# Alakazam's interaction script runs on the visiting team leader.
# Place the visitor below the NPC as in the other Square conversations.
npc=sets['1/41'][0]
visitor=actor_actions(0x16c958,0,False)[6]
assert visitor==[[['turn',5,4,10],['signal',5]],[['look',0,4,10,False]]]
visitor[1][0][1]=npc[6]  # local subject 0 is the speaker
sets['1/41'].append([-1,4,npc[2],npc[3]+22,0,{6:visitor},0])
# The bystanders' initial poses and walks precede their first cue.
for start,(m,g,players,index,links) in sources.items():
    if index>0 and (m==1 and g in (43,47,48,49) or m in (217,218)):
        sets[f'{m}/{g}'][index][5]=actor_actions(start,links,True)
# The partner and leader approach the shop together, after the fade.
sets['1/47'][1][4]=1
beats['Kecleon robbery'][7][2].insert(0,['enter',1])
# The flyby's second sprint signals the trail controller. Its loop
# advances eight pixels at a time until variable 57 reaches 30.
fly=sets['101/83'][1][5][7][0]
assert fly[-1]==['signal',8] and command(0x1da35c)[3]==99
assert fly[0]==fly[2]==['walk',-120,0,5120,False]
count=command(0x1da37c)[4]
assert count==30
fly[-1:]=[['broadcast',8],['hide']]
trail=movement(0x1da36c,0)
assert trail==['walk',-8,0,2048,True]
def scene_objects(m,g):
    row=ptr(ptr(ptr(0x11e258+m*4)+4)+g*8+4)
    return [ptr(row+20)+12*j for j in range(word(row+16))]

obj=scene_objects(101,83)[1]
assert ptr(obj+8)==0x1da31c
cameras['101/83'].append([*point(obj+4),0,{8:[[['effect',99]]+[trail]*count+[['effect',0]]]}])

# Each controller owns its own sprite and completion signal.
def effect_controller(obj,ident,effects):
    # Actor cues start each phase independently of the camera.
    assert rom[obj] in (3,4,5,67)
    script=ptr(obj+8)
    cues={}
    steps=[]
    cues['entry']=[steps]
    for i in range(script+16,script+512,16):
        op,mode,arg,x,y=command(i)
        if op in (0xef,0xf0,0xf1,0xf6):break
        if op==0xe3:
            if arg in cues and ident not in ('158/2','209/2'):break
            steps=[]
            cues.setdefault(arg,[]).append(steps)
        elif op==0x56:
            steps.append(['effect',x])
            if x:effects[x]=effect_track(x)
        elif op==0xde:steps.append(['awaitEffect'])
        elif op==0xe4:steps.append(['broadcast',7] if arg==7 else ['signal',arg])
        elif (step:=movement(i,0)):steps.append(step)
    cameras[ident].append([*point(obj+4),0,cues])

# The Teleport Gem and both escape effects run concurrently.
gemEffects={}
for obj in scene_objects(218,1)[1:]:
    effect_controller(obj,'218/1',gemEffects)
assert set(gemEffects)=={160,161,164,165,166}

# Legendary Island's second object first glows, transforms, then holds
# the stone in view until the leader steps forward to take it.
islandEffects={}
stone=scene_objects(158,2)[1]
assert ptr(stone+8)==0x20e14c
effect_controller(stone,'158/2',islandEffects)
assert set(islandEffects)=={371,372,373}
for start,(m,g,players,index,links) in sources.items():
    if (m,g)==(158,2) and 1<=index<=3:
        sets['158/2'][index][5]=actor_actions(start,links,True)

groundEffects={'158/2':islandEffects,'218/1':gemEffects,'101/83':{99:effect_track(99)}}
# Three separate flashes reveal Team ACT. Rayquaza charges, releases
# the blast and the beam continues into the impact station.
for m,g,expected in [(206,1,{103}),(209,2,{111,112,307,308}),(209,3,{308})]:
    ident=f'{m}/{g}'
    effects=groundEffects[ident]={}
    for obj in scene_objects(m,g)[1:]:
        effect_controller(obj,ident,effects)
    assert set(effects)==expected
release=sets['209/2'][2][5][7][3]
assert release[0]==['signal',8]
release[0]=['broadcast',8]

# A field has two object sectors. The leader places the original wing
# on cue 6. Sector 1 takes its place under the white flash, then clears
# when the leader steps forward. Sector 1 also owns the elemental burst.
for zone,m,wing,charge,burst,transform,take in [
    (34,212,171,78,76,6,12),(37,213,172,98,177,5,13),(35,214,173,83,368,7,16)
]:
    key=f'{m}/1'
    row=ptr(ptr(ptr(0x11e258+m*4)+4)+12)
    old=scene_objects(m,1)[-1]
    new=ptr(row+40+20)
    assert command(ptr(old+8)+32)[3]==wing and command(ptr(new+8)+16)[3]==wing+1
    flash=ptr(row+40+12)
    effects=groundEffects[key]={}
    def register(track):
        effects[track]=effect_track(track)
        return ['effect',track]
    # The beast's charge precedes the burst at the wing's position.
    beast=sets[key][1]
    attack=beast[5][7][-1]
    end=attack.index(['endReaction'])
    attack[end:end+1]=[register(charge),['awaitEffect']]
    before=len(cameras.setdefault(key,[]))
    effect_controller(flash,key,effects)
    controller=cameras[key][before]
    assert controller[3]['entry'][0][0]==['effect',burst]
    controller[2]=1
    controller[3][9]=[[['effect',0]]]
    cameras[key].append([*point(old+4),0,{6:[[register(wing)]],9:[[register(wing+1)]],10:[[['effect',0]]]}])
    actions=beats[str(zone)]
    steps=actions[transform][2]
    at=steps.index(['await',5])
    steps.insert(at+1,['enter',1])
    steps=actions[transform+2][2]
    at=next(i for i,step in enumerate(steps) if step[:3]==['fade',60,True])
    steps.insert(at,['cue',9])
    steps=actions[take][2]
    steps.insert(steps.index(['wait',20])+1,['cue',10])

# Team Meanies: the question already launched both actors. Only the
# affirmative branch plays Medicham's startled reaction before the common tail.
opening=beats['Gengar missing'][0][2]
joke=beats['joking'][0][2]
assert joke[:len(opening)]==opening
del joke[:len(opening)]
beats['notSeen'][0][2].append(['resume',1,7,2])

# At the base the alternate sectors are scripts for the same Gengar.
# Run their entry paths at the branch, including repeated refusals.
for key,refusal,yes,no,accept,leave in [
    ('Escort','refuseFreeze',9,3,0x1dbd64,0x1dbe34),
    ('Murky escort','refuseMurky',2,2,0x1dcb08,0x1dcc58)]:
    cast=sets[beats[key][0][0]]
    visitor=cast[1]
    visitor[4]=0
    for branch,page,at in [(key,yes,accept),(refusal,no,leave)]:
        op,sector,arg,_,_=command(at)
        assert op==12 and arg==-1
        actor=next(a for a in cast[2:] if a[4]==sector)
        if branch==key:visitor[5].update({7:actor[5][7]})
        cue=10+sector
        visitor[5][cue]=[[['place',*actor[2:4],0],*actor[5]['entry'][0]]]
        steps=beats[branch][page][2]
        pos=steps.index(['await',5])
        steps[pos:pos]=[['resume',1,cue,0],['cue',cue]]
    del cast[2:]

# Gengar starts walking before the leader sends the first cue.
for ident,start in [('203/1',0x257a0c),('220/1',0x26be2c)]:
    sets[ident][1][5]=actor_actions(start,sources[start][4],True)

# The curse breaks in two phases on Gengar and a final flash on the dais.
for ident,index,addresses in [('220/1',9,[0x26c03c]),('220/2',1,[0x26d2c0,0x26d2e0])]:
    effects=groundEffects[ident]={}
    steps=sets[ident][1][5][7][index]
    for at in addresses:
        op,_,_,fx,_=command(at)
        assert op==0x56 and rom[at+16]==0xde
        effects[fx]=effect_track(fx)
        pos=steps.index(['endReaction'])
        steps[pos:pos+1]=[['effect',fx],['awaitEffect']]
effect_controller(scene_objects(220,2)[1],'220/2',groundEffects['220/2'])
assert command(0x26c828)[:3]==(12,1,-1)
steps=beats['40'][23][2]
assert ['enter',1] in steps
assert command(0x1dd5a0)[3]==9
exits['40'][50]=[movement(0x1dd780,0)]

# Dungeon pickup and corridor messages used in Solar Cave.
def dungeon_text(at):
    return ' '.join(rom[at:rom.index(0,at)].decode('latin1').split())
# Dungeon damage strings share the target and amount slots. The log wraps
# the plain form to the available width after substituting nicknames.
damageMessages={key:dungeon_text(at).replace('~27',"'") for key,at in {
    'revived':0xfd458,'fallen':0xf9cd8,'lost':0xf9d58,'client':0xf9dd0,
    'weather':0xf9804,'perish':0xf98b8,'seeded':0xf9908,'nightmare':0xf9930,
    'curse':0xf9964,'wrapped':0xf99b0,'poison':0xf99d0,'constricted':0xf99f4,
    'burn':0xf9a18,'damage':0xf9a3c,'none':0xf9674,'miss':0xf94c8
}.items()}
assert all('$m1' in msg or '$m0' in msg for msg in damageMessages.values())
solarText=[dungeon_text(i) for i in (0xfddb0,0xf8fb0,0xf8fc8,0xf8d48)]
assert all('$i0' in msg for msg in solarText[1:3])
assert solarText[3]=='The Toolbox is full.'
# Animated tile banks have a four-byte delay record per frame.
def filename(i):
    return rom[ptr(i):ptr(i)+8].split(b'\0')[0]

files = {filename(i):ptr(i+4) for i in range(0x1890018,0x1891539,8)}
cycles = {}
for m in {int(key.split('/')[0]) for key in [*sets,*panoramas]}-{101,104}:
    entry = 0x1188f0+28*(word(0x11baf4+12*m+4)&65535)
    chunks = files[filename(entry+4)]
    for bank in range(4):
        count = word(chunks+6+bank*2)&65535
        if count:
            pos = files[filename(entry+12+4*bank)]
            assert word(pos)&65535 == count and m not in cycles
            cycles[m] = [word(pos+4+i*4) for i in range(word(pos)>>16)]
            assert all(0 < delay < 256 for delay in cycles[m])
data += 'window.RescueDirection=' + json.dumps(dict(damageMessages=damageMessages,partnerSpeech=partnerSpeech,groundSpeech=groundSpeech,wishPages=wishPages,fieldPages=fieldPages,bossPages=bossPages,latiosPages=latiosPages,latiosEffects={i:effect_track(i) for i in (445,323)},centeredPages=centeredPages,joinPrompt=rom[0xf9fa8:rom.index(0,0xf9fa8)].decode('ascii'),caveDialogue=caveDialogue,facePositions=face_positions,portraits=portraits,dojoNotices=dojo_notices,dojoDialogue=dojo_dialogue,dojoDoll=dojo_doll,linkFull=link_full,linkDialogue=link_dialogue,clubDialogue=club_dialogue,clubAreas=club_areas,shopDialogue=shop_dialogue,bankDialogue=bank_dialogue,bankLabels=bank_labels,storageDialogue=storage_dialogue,rewardActions=reward_actions,jobCast=job_cast,clientFaces=client_faces,receipts=receipts,nameWidths=widths,wishEffects={i:effect_track(i) for i in (55,62,99,103,104,323)},solarText=solarText, groundEffects=groundEffects, reunionEffects=reunionEffects, cycles=cycles, panoramas=panoramas, transitions=transitions, cameras=cameras, functions=functions, exits=exits, square=square, squarePositions=square_positions, dungeonVoices=dungeonVoices, questions=questions, cards=cards, construction=construction, trial=trial, verdictLength=verdict_length, talk=talk, voices=voices, sets=sets, beats=beats, checks=checks, days=days, invite=invite, options=options[:2], wake=wake, wakeOptions=options[2:]), ensure_ascii=False, separators=(',', ':')) + ';\n'
print(len(sets),'sets,',sum(map(len, beats.values())), 'staged lines,',sum(map(len,voices.values())), 'voice groups')
if '--check' in sys.argv:
    if out.read_text() != data:
        sys.exit('Scene data differs from ROM extraction')
else:
    out.write_text(data)
print(len(scenes), 'events,', sum(map(len, scenes.values())), 'messages')

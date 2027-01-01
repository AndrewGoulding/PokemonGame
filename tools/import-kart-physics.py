"""Extract AMKE handling and course data. No CPU, audio or executable code in the output."""
import base64
import json
import struct
from itertools import groupby
from pathlib import Path
from zipfile import ZipFile

with ZipFile("Mario Kart_ Super Circuit.zip") as archive:
    entry, = archive.infolist()
    assert entry.CRC == 0xed316e37
    rom = archive.read(entry)
assert rom[172:176] == b"AMKE"


def read(offset, count=1, fmt="h"):
    return struct.unpack_from(f"<{count}{fmt}", rom, offset)


def word(offset):
    return read(offset, 1, "I")[0]


def unpack(offset):
    assert rom[offset] == 16
    size = word(offset) >> 8
    offset += 4
    out = bytearray()
    while len(out) < size:
        flags = rom[offset]
        offset += 1
        for bit in range(7, -1, -1):
            if flags & (1 << bit):
                a, b = rom[offset:offset+2]
                offset += 2
                for _ in range(3 + (a >> 4)):
                    out.append(out[-1 - ((a & 15) * 256 + b)])
            else:
                out.append(rom[offset])
                offset += 1
            if len(out) >= size:
                break
    assert len(out) == size
    return out


def encode_grid(values):
    runs = bytearray()
    for value, group in groupby(values):
        n = sum(1 for _ in group)
        while n:
            runs.extend([min(255, n), value])
            n -= min(255, n)
    return base64.b64encode(runs).decode()


def checkpoints(base, count, side):
    # AMKE 328d4 indexes 16-pixel cells. The high bit marks the two
    # regions where 3b7b8 checks the direction of a finish crossing.
    cells = bytearray([127]) * (side*side)
    for j in range(count):
        shape, x, y, width, height = struct.unpack_from('<Bhhhh', rom, base+5+12*j)
        assert 0 <= shape <= 4
        for u in range(width+1):
            for v in range((width-u if shape else height)+1):
                xx = x-u if shape in (2, 3) else x+u
                yy = y-v if shape in (3, 4) else y+v
                if 0 <= xx < side and 0 <= yy < side:
                    cells[yy*side+xx] = j | (128 if j in (0, count-1) else 0)
    return cells


def waypoint_heading(x, y, target):
    tx, ty, _ = target
    dx, dy = int((tx-x)/4), int((ty-y)/4)
    if dx and dy:
        angle = read(0xde3fc+2*((abs(dy)-1)*128+abs(dx)-1), 1, 'H')[0]
        if dy > 0:
            angle = 32768-angle
    else:
        angle = 16384 if dx else 32768 if dy > 0 else 0
    return (-angle if dx < 0 else angle) & 65535


def rescue_headings(cells, side, line):
    # 39828 and 3285c. Face the waypoint belonging to the landing
    # cell, which can be several checkpoints ahead after a shortcut.
    angles = []
    for x, y, _ in line:
        gate = cells[(y//4)*side+x//4] & 127
        angles.append(waypoint_heading(x, y, line[(gate+1) % len(line)]))
    return angles


def track(index):
    p = 0x258000 + word(0x258000 + index * 4)
    def section(k):
        return p + word(p+k)
    def objects(k):
        return [[kind, 2*x+1, 2*y+1, gate] for kind,x,y,gate in
                struct.iter_unpack("4B", rom[section(k):section(k+4)]) if kind]
    start = section(64)
    grid = b"".join(unpack(start+d) for d in read(start,16,"H") if d)
    assert len(grid) == (128*rom[p+4])**2
    tiles = grid.translate(rom[section(136):section(136)+256])
    # 53464 -> 53dc4 resolves local object IDs through course-specific
    # tables. Each case loads a pointer from the literal after the branch.
    codes = {}
    capacity = rom[0x441f4]
    if index >= 24:
        case = word(0x53de8 + 4*(index-24)) - 0x8000000
        assert read(case,1,"H")[0] == 0x4900
        table = word(case+4) - 0x8000000
        codes = {kind:word(table+kind*4) for kind,*_ in objects(140)}
        capacity = rom[word(0x44194 + 4*(index-24)) - 0x8000000]
    # 32ad0, 32c44, 3dca4. 3 lines per map and 5 lap slots per rank.
    menu = index-20 if index >= 24 else index+32
    info = word(0xe7fec+4*menu)-0x8000000
    assert word(info) == index
    plan = read(word(info+28)-0x8000000,40,"B")
    base = section(204)
    count = rom[base]
    start = base + read(base+3,1,"H")[0]
    lines = []
    for line in range(3):
        coords = []
        for j in range(count):
            offset = start+8*(count*line+j)
            x,y = struct.unpack_from("<HH",rom,offset)
            coords.append([2*x+1,2*y+1,rom[offset+4]])
        lines.append(coords[-1:]+coords[:-1])
    side = 64*rom[p+4]
    cells = checkpoints(base, count, side)
    spits = {gate: waypoint_heading(x, y, lines[0][gate])
             for kind, x, y, gate in objects(140) if codes.get(kind, 0) >> 16 == 0x8a}
    # 43de8: distinct dispatch tables for engine class and course.
    pools = {0x8043f1c:6, 0x8043fb4:3}
    banks = [pools.get(word(addr+4*(index-24)),0) if index>=24 else 0
             for addr in (0x43e48,0x43ec0,0x43f58)]
    return dict(theme=word(info+16),plan=plan,lines=lines,banks=banks,codes=codes,capacity=capacity,terrain=encode_grid(tiles),
                checkpoints=encode_grid(cells), finish=(cells.rindex(128)//side+1)*4,
                spits=spits, headings=rescue_headings(cells, side, lines[0]), objects=objects(140),
                coins=objects(144), boxes=objects(148),
                grid=[list(rom[j:j+4]) for j in range(section(152),section(152)+44,4)])


def roulette(offset):
    items = []
    while word(offset) >> 16 != 255:
        kind, weight = read(offset,2,"H")
        assert 0x1000 <= kind <= 0x100c
        items.extend([kind-0x1000]*weight)
        offset += 4
    return items


# 55d9a: initial and repeat delays for each jumping lava object.
lava = []
for variant in range(13):
    pc = word(0x55dcc+4*(variant-1))-0x8000000 if variant else 0x55e52
    if pc in (0x55e02,0x55e1e):
        lava.append([0,rom[pc]])
    else:
        lava.append([rom[pc],rom[pc if pc == 0x55dfc else pc+4]])

# Each group of nine states has a single movement handler at index 4.
# Decode its axis and sign, including the negative initial velocities.
def patrol(table, legs, start, wait, velocity, hold):
    path = []
    for i in range(legs):
        pc = word(table+4*(9*i+4))-0x8000000
        axis = "y" if read(pc,1,"H")[0] & 64 else "x"
        subtract = bool(read(pc+4,1,"H")[0] & 512)
        path.append(("-" if subtract != (velocity[axis]<0) else "+")+axis)
    return dict(path=path,start=start,delay=wait,step=abs(velocity["x"])/262144,hold=rom[hold])


left = read(0x54014,1,"i")[0]
assert left == -131072
diagonal = dict(x=left,y=-left)
horizontal = dict(x=read(0x54090,1,"i")[0],y=0)
assert horizontal["x"] == -109226
data = dict(
    contact=dict(height=(word(0x3f4a4+4*rom[0x3f4a2])+1)//256,cool=rom[0x3f11e],
                 split=rom[0x3f306]*4,cap=rom[0x3f3e4]*8),
    patrol={6:patrol(0x548a8,6,0,rom[0x53fd8],diagonal,0x54ab6),
            7:patrol(0x54d70,4,rom[0x53ffc]//9,rom[0x53ff0],diagonal,0x54f36),
            9:patrol(0x548a8,6,rom[0x5403c]//9,rom[0x54030],dict(x=-left,y=left),0x54ab6),
            10:patrol(0x551f0,4,rom[0x54064]//9,0,horizontal,0x553a2),
            11:patrol(0x5565c,6,rom[0x5407c]//9,0,horizontal,0x5584c)},
    crusher=dict(shake=[int(word(0x5499c+4*i)==0x8054a2c) for i in range(36)],
                 rise=rom[0x54a5a]+1,move=rom[0x54a7c],drop=rom[0x54b90]),
    bite=[rom[a]+1 for a in (0x5711c,0x5718a,0x57198,0x571a4,0x571b0)],
    flier=dict(first=rom[0x593b2],leg=rom[0x593fc],accel=rom[0x59308]*16,limit=rom[0x59316]),
    walker=dict(move=rom[0x59860],turn=rom[0x5983c]+1,period=word(0x598b4)+1),
    # AMKE 49306, 42004, 42bbc and 4228e. Groups are green, banana, red.
    grids=[read(0xedc34+i*32,7,"I") for i in range(8)],
    itemWait=[rom[0x4202a]*2,rom[0x42020]*2,rom[0x42026]],
    itemStep=[rom[0x42bc4]*2,rom[0x42bbc],rom[0x42bc0]],
    aim=[read(0xecce7+8*i,8,"B") for i in range(3)],
    cpu=[dict(leadGap=read(0xecccc+4*i,4,"B"),gas=read(0xec300+328*i,128,"B"),speed=read(0xec380+328*i,160,"B"),
              turn=read(0xec420+328*i,40,"B"),chase=rom[0xecce4+i],
              last=read(0xeccd8+4*i,4,"B"),
              lead=[read(0xecca8+12*i+4*j,4,"B") for j in range(3)]) for i in range(3)],
    reboundDrag=read(word(0x389b0)-0x8000000,8,"i"),
    cpuBrake=read(0xec7b0,8),wall=[read(0xec780,4),read(0xec788,4)],
    spin=read(0xeda04,27,"I"), icons=roulette(0xecdf0),
    cpuItems=[[n-4096 if n else None for n in read(0xed0a8+256*i,64,"I")] for i in range(9)],
    reduced=[rom[0xec38f+328*i]*16 for i in range(3)],
    jump=dict(hop=rom[0x39afe],gravity=rom[0x3a592],angles=[rom[0x3a1f2]*16,rom[0x3a27e]*16]),
    timers=dict(pad=rom[0x3a2cc],cpu=rom[0x443c8],boo=rom[0x486b8]*2, star=rom[0x48612]*2, cpuStar=rom[0x4860c], aim=rom[0x42134], mushroom=rom[0x3aabe], skid=rom[0x397ca]),
    rng=[word(0x43858),word(0x4385c)], lava=lava,
    boulder=dict(wait=[rom[i] for i in (0x599e4,0x599b4,0x599c8,0x599d6)],
                 rest=rom[0x599de],impact=rom[0x59b98],
                 fall=-read(0x59b8c,1,"i")[0],gravity=-read(0x59dc4,1,"i")[0]),
    bombWait=[rom[i] for i in (0x56438,0x5642c,0x56430,0x56434)],
    sparkWait=[rom[word(0x57b78+4*i)-0x8000000+4] for i in range(6)],
    thwomp=[rom[0x54094],rom[0x53f78],rom[0x53f7c],rom[0x53f80]],
    drivers=[dict(mass=word(0xec8b4+8*(word(0xec6dc+4*i)&7)),limit=word(0xebf58+i*4), gas=read(0xebf78+i*32,16),
                  coast=read(0xebec8+i*16,8), surface=read(0xec078+i*12,6),
                  steering=[read(0xec0d8+i*32+j*8,4) for j in range(4)]) for i in range(8)],
    engine=read(0xec7c0,3), brake=read(0xebea8,8), both=read(0xebeb8,8),
    excess=read(0xebf48,8), drag=read(0xec1d8,8), slow=read(0xec71c,9),
    sine=read(0xe645c,1024,"i"),
    traction=read(0xec1e8,16,"I"), hopLimits=read(0xec268,6,"I"),
    skid=[read(0xebe28+i*16,8) for i in range(8)],
    odds=[roulette(i) for i in [0xece1c,0xece50,0xece84,0xeceb0,0xecee4,
                                 0xecf10,0xecf4c,0xecf88,0xecfc4,0xecff8,0xed02c]],
    gap=[2+(i-0x8043d70)//8 for i in read(0x43c7c,61,"I")],
    tracks={f"{i:02}":track(i) for i in [*range(20),*range(24,44)]})
assert min(data["gap"]) == 2 and max(data["gap"]) == 9
Path("data/kart-rom.js").write_text("// Generated by tools/import-kart-physics.py\nwindow.KART_ROM = " +
                                    json.dumps(data,separators=(",",":")) + ";\n")

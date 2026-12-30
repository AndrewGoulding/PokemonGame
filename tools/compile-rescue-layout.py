"""Ahead-of-time B24E floor builder. Python 3.10+, capstone==5.0.9.

Only the build reads Thumb. Discover reachable routines, recover natural loops,
lower comparisons into JS expressions and emit structured JS with direct calls.
No instruction images, branch addresses or execution engine in the output.
"""
from collections import defaultdict
from pathlib import Path
import argparse
import base64
import hashlib
import struct
import re
import capstone

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("rom", type=Path)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
rom = args.rom.read_bytes()
if hashlib.sha256(rom).hexdigest() != "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68":
    raise SystemExit("Expected USA/Australia Red Rescue Team B24E")


def word(pos):
    return struct.unpack_from("<I", rom, pos)[0]


# Read-only data after the reusable tile, room and scratch buffers. Rebase the
# SIRO fixed-room directory to the packed buffer. No program text is included.
regions = [
    (0x49e904, 0x4a05ec, 0x40000), (0xf4448, 0xf4468, 0x42000),
    (0xf4da0, 0xf4daa, 0x42020), (0xf57d4, 0xf5a00, 0x42100),
    (0xf6dd4, 0xf6e18, 0x425b4), (0xf6e20, 0xf7ae0, 0x42600),
    (0x10acc0, 0x10adc0, 0x43400), (0x4a9f74, 0x4a9f74+1764*28, 0x43500)
]


def constant(value):
    if 0x2000000 <= value < 0x2040000:
        return value-0x2000000
    for start, end, dest in regions:
        if start <= value-0x8000000 < end:
            return dest+value-0x8000000-start
    # Two lookup tables are accessed relative to a common base.
    if 0x80f6d20 <= value < 0x80f6dd4:
        return 0x42500+value-0x80f6d20
    return value if value < 2**31 else value-2**32


names = dict(zip([
    0x4afac,0x4b534,0x4b634,0x4b72c,0x4bc80,0x4c0a8,0x4c190,0x4c2f4,0x4c43c,0x4c53c,
    0x4c70c,0x4c790,0x4c918,0x4c9d0,0x4cbec,0x4d024,0x4d084,0x4d154,0x4d2d0,0x4d534,
    0x4d5b0,0x4d5f0,0x4d8c8,0x4e03c,0x4e328,0x4e590,0x4e9a8,0x4e9dc,0x4eb30,0x4ebc8,
    0x4eee4,0x4f0d0,0x4f278,0x4f494,0x4f5c4,0x4f5d8,0x4f61c,0x4f694,0x4fbe8,0x4fc74,
    0x4fccc,0x4fd10,0x4ff08,0x50438,0x506bc,0x506f0,0x50c30,0x50f90,0x511f0,0x5124c,
    0x51288,0x51438,0x51654,0x518f0,0x51a74
], """generateFloor updateBounds standardFloor outerRingFloor crossroadsFloor lineFloor crossFloor beetleFloor
mergeRoomsVertically outerRoomsFloor processFixedRoom fixedRoomGrid oneRoomHouse twoRoomHouse extraHallways
gridPositions initializeGrid assignRooms createRooms secondaryStructures randomConnections assignConnections
connectGrid roomImperfections createHallway ensureConnected obstacle finalizeJunctions markTiles kecleonShop
monsterHouse mazeRoom maze mazeLine secondaryFlag spawnFlag nextToHallway secondaryStructure resolveSpawns
cleanEdges impassableWalls resetTile spawnNonEnemies spawnEnemies secondaryWall secondaryTerrain
stairsReachable fixedRoomAnchors roomBounds fixedBounds fixedGrid fixedRoomLayout copyChamber
resetBoundary fixedTile""".split(), strict=True))
services = {
    0x4fed0: "shuffle(a,b)", 0x4fd30: "resetFloor()", 0x84100: "roll(a)",
    0x8411c: "range(a,b)", 0xb0cc0: "(a/b)|0", 0x4954c: "tile(a,b)",
    0x49590: "tile(a,b)", 0x43d10: "boss", 0xa9ec: "fixedRooms",
    0x51998: "species(a,b,c)", 0x5193c: "item(a,b,c)", 0x6c330: "shop(a,b)",
    0x49840: "0", 0x51a24: "0", 0xaa14: "0"
}
# The three dense switches select the floor, secondary structure and fixed tile.
switches = {0x4b1e2:(0x4b200,12), 0x4f6b0:(0x4f6c0,5), 0x51aaa:(0x51abc,70)}
decoder = capstone.Cs(capstone.CS_ARCH_ARM, capstone.CS_MODE_THUMB)
locals_js = dict(zip("r0 r1 r2 r3 r4 r5 r6 r7 r8 sb sl fp ip sp".split(), "a b c d e f g h i j k l m work".split()))


def arg(s):
    return str(int(s[1:], 0)) if s.startswith("#") else locals_js[s]


def lower(p, op, operands):
    """Translate one straight-line expression. JS locals are private per call."""
    if op in ("push","pop","cmp","bx"):
        return []
    if op == "bl":
        dest = int(operands[1:],0)
        call = names[dest]+"(work,a,b,c,d)" if dest in names else services[dest]
        return ["a="+call+";"]
    parts = operands.replace("[","").replace("]","").split(", ")
    if op in ("ldm","stm"):
        ptr = arg(parts[0][:-1])
        result = []
        for s in parts[1:]:
            value = arg(s.strip("{}"))
            field = "words["+ptr+">>>2]"
            result.append((value+"="+field if op=="ldm" else field+"="+value)+";")
            result.append(ptr+"+=4;")
        return result
    dst = arg(parts[0])
    if dst == "work":
        return []  # frame size folded into work at the call boundary
    if parts[1]=="pc":
        pos = ((p+4)&~3)+int(arg(parts[2]))
        assert op=="ldr"
        x = constant(word(pos))
        return [dst+"="+(hex(x) if x>255 else str(x))+";"]
    src = [arg(s) for s in parts[1:]]
    if op.startswith(("ldr","str")):
        kind = op[3:]
        buf, shift = {"":("words",">>>2"), "h":("halves",">>>1"), "b":("bytes",""),
                      "sh":("shorts",">>>1"), "sb":("signed","")}[kind]
        field = buf+"["+"+".join(src)+shift+"]"
        return [(dst+"="+field if op.startswith("ldr") else field+"="+dst)+";"]
    x,y = ([dst]+src)[-2:]
    if op in ("mov","movs"):
        value = y
    elif op=="rsbs":
        value = "(-"+x+")|0"
    elif op=="muls":
        value = "Math.imul("+x+","+y+")"
    elif op in ("add","adds","subs"):
        value = x if y=="0" else "("+x+("-" if op=="subs" else "+")+y+")|0"
    else:
        symbol = {"ands":"&","eors":"^","orrs":"|","lsls":"<<","lsrs":">>>","asrs":">>"}[op]
        value = x+symbol+y
    return [] if dst==value else [dst+"="+value+";"]


def decode(entry):
    pending = [entry]
    instructions, edges, tests = {}, {}, {}
    frame = 0
    while pending:
        p = pending.pop()
        if p in edges:
            continue
        if p in switches:
            base,count = switches[p]
            instructions[p] = []
            edges[p] = [word(base+4*t)-0x8000000 for t in range(count)]
        else:
            ins = next(decoder.disasm(rom[p:p+4],p,1))
            op,s = ins.mnemonic,ins.op_str
            after = p+ins.size
            if op=="push":
                frame += 4*(s.count(",")+1)
            if op=="sub" and s.startswith("sp,"):
                frame += int(s.split("#")[1],0)
            if op=="add" and s=="sp, r4":
                literal = ((p+2)&~3)+4*rom[p-2]
                frame -= constant(word(literal))
            if op=="bx":
                edges[p] = []
                instructions[p] = ["return a;"]
            elif op.startswith("b") and op!="bl":
                edges[p] = [int(s[1:],0)]
                instructions[p] = []
                if op!="b":
                    cmp = next(decoder.disasm(rom[p-2:p],p-2,1))
                    assert cmp.mnemonic=="cmp"
                    x,y = map(arg,cmp.op_str.split(", "))
                    if op in ("bhi","bls"):
                        x,y = "("+x+">>>0)","("+y+">>>0)"
                    symbol = {"beq":"===","bne":"!==","bhi":">","bls":"<=","bge":">=","blt":"<","ble":"<=","bgt":">"}[op]
                    tests[p] = x+symbol+y
                    edges[p].append(after)
            else:
                edges[p] = [after]
                instructions[p] = lower(p,op,s)
        pending.extend(edges[p])
    # Merge fall-through instructions into basic blocks.
    heads = {entry}
    for p,out in edges.items():
        if len(out)!=1 or out[0]!=p+2:
            heads.update(out)
    blocks, flow, conditions = {}, {}, {}
    for start in sorted(heads):
        p = start
        blocks[start] = []
        while True:
            blocks[start].extend(instructions[p])
            if len(edges[p])!=1 or edges[p][0] in heads:
                break
            p = edges[p][0]
        flow[start] = edges[p]
        if p in tests:
            conditions[start] = tests[p]
    return frame, blocks, flow, conditions


def order_blocks(entry, flow):
    """Collapse natural loops inside out, ordering each region topologically."""
    parents = defaultdict(set)
    loops = defaultdict(set)
    active, seen = set(), set()
    for node, targets in flow.items():
        for t in targets:
            parents[t].add(node)

    def visit(node):
        active.add(node)
        seen.add(node)
        for t in flow[node]:
            if t in active:
                body = loops[t]
                body.add(t)
                queue = [node]
                while queue:
                    p = queue.pop()
                    if p not in body:
                        body.add(p)
                        queue.extend(parents[p])
            elif t not in seen:
                visit(t)
        active.remove(node)

    visit(entry)
    order = []

    def region(nodes, header=None):
        children = {k for k in nodes if k in loops and k!=header}
        children -= set().union(*(loops[k]-{k} for k in children))
        remaining = set(nodes)
        candidates = nodes-set().union(*(loops[k]-{k} for k in children))
        while remaining:
            ready = [k for k in candidates if k==header or
                     not (parents[k]&remaining-(loops[k] if k in children else set()))]
            assert ready, ("irreducible flow",entry,remaining)
            k = min(ready)
            candidates.remove(k)
            if k in children:
                region(loops[k],k)
                remaining -= loops[k]
            else:
                order.append(k)
                remaining.remove(k)

    region(set(flow))
    return order,loops


def prune(blocks, flow, tests):
    """Remove dead temporaries such as values saved across native calls.

    Propagate liveness around loops before deleting anything. Array writes,
    increments and calls are always kept, including unused random draws.
    """
    local = re.compile(r"\b[a-m]\b")
    call = re.compile(r"\w+\(")
    live = {k:set() for k in blocks}

    def scan(k):
        needed = set().union(*(live[t] for t in flow[k]))
        needed.update(local.findall(tests.get(k, "")))
        if len(flow[k])>2:
            needed.add("a")
        keep = []
        for line in reversed(blocks[k]):
            expr = line
            if line[1]=="=" and local.fullmatch(line[0]):
                dst,expr = line[0],line[2:]
                if dst not in needed:
                    if not call.search(expr):
                        continue
                    line = expr
                needed.discard(dst)
            needed.update(local.findall(expr))
            keep.append(line)
        return needed,keep[::-1]

    changed = True
    while changed:
        changed = False
        for k in reversed(blocks):
            needed,_ = scan(k)
            if live[k]!=needed:
                live[k] = needed
                changed = True
    for k in blocks:
        blocks[k] = scan(k)[1]


def emit(entry):
    frame,blocks,flow,tests = decode(entry)
    prune(blocks,flow,tests)
    order,loops = order_blocks(entry,flow)
    index = {k:i for i,k in enumerate(order)}
    # Forward joins become labelled blocks. Extend a block left to enclose
    # any overlapping loop or join. Back edges become labelled continues.
    spans = {index[k]:index[k]+len(body) for k,body in loops.items()}
    joins = {}
    for i,k in enumerate(order):
        for t in flow[k]:
            j = index[t]
            if j<=i:
                assert k in loops[t]
            elif j>i+1:
                joins[j] = min(i,joins.get(j,i))
    intervals = list(spans.items())
    opens = defaultdict(list)
    for end,start in sorted(joins.items()):
        for a,b in sorted(intervals,reverse=True):
            if a<start<b<=end:
                start = a
        opens[start].append(end)
        intervals.append((start,end))

    lines = ["  function "+names[entry]+"(scratch,a,b,c,d){"]
    indent = 2

    def line(s):
        lines.append("  "*indent+s)

    if frame:
        line("const work=scratch-"+str(frame)+";")
    line("let e,f,g,h,i,j,k,l,m;")
    ends = defaultdict(int)
    for i,k in enumerate(order):
        for _ in range(ends[i]):
            indent -= 1
            line("}")
        labels = [(end,"join"+str(end)+": {") for end in opens[i]]
        if i in spans:
            labels.append((spans[i],"loop"+str(i)+": for(;;){"))
        for end,label in sorted(labels, key=lambda pair:-pair[0]):
            line(label)
            ends[end] += 1
            indent += 1
        for text in blocks[k]:
            line(text)

        def jump(t):
            j = index[t]
            return ("continue loop" if j<=i else "break join")+str(j)+";"

        targets = flow[k]
        if len(targets)>2:
            line("switch(a){")
            for n,t in enumerate(targets):
                line("  case "+str(n)+": "+("break;" if index[t]==i+1 else jump(t)))
            line("}")
        elif len(targets)==2:
            yes,no = targets
            if index[yes]==i+1:
                if no!=yes:
                    line("if(!("+tests[k]+"))"+jump(no))
            else:
                line("if("+tests[k]+")"+jump(yes))
                if index[no]!=i+1:
                    line(jump(no))
        elif targets and index[targets[0]]!=i+1:
            line(jump(targets[0]))
        # A fall-through out of one or more loops exits the outermost one.
        if i+1<len(order) and order[i+1] in targets:
            exits = [head for head,end in spans.items() if end==i+1]
            if exits:
                line("break loop"+str(min(exits))+";")
    for _ in range(ends[len(order)]):
        indent -= 1
        line("}")
    assert indent==2
    lines.append("  }")
    return "\n".join(lines)


def build():
    data = bytearray(0x43500+1764*28-0x40000)
    for start,end,dest in regions:
        i = dest-0x40000
        data[i:i+end-start] = rom[start:end]
    for i in range(0,0x4a05ec-0x49e904,4):
        value = word(0x49e904+i)
        if 0x849e904<=value<0x84a05ec:
            struct.pack_into("<I",data,i,constant(value))
    source = "// Generated by tools/compile-rescue-layout.py from B24E. Do not edit.\n"
    source += "window.RescueFloorBuilder=({bytes,halves,words,shorts,signed,roll,range,tile,resetFloor,shuffle,species,item,shop,boss,fixedRooms})=>{\n"
    source += "\n".join(emit(k) for k in names)
    source += "\n  generateFloor(0x3ff00,0,0,0,0);\n};\n"
    source += 'window.RescueFloorTables="'+base64.b64encode(data).decode()+'";\n'
    return source


output = Path(__file__).resolve().parents[1]/"data/rescue-floor-core.js"
result = build()
if args.check:
    if output.read_text()!=result:
        raise SystemExit("Rebuild data/rescue-floor-core.js")
else:
    output.write_text(result)
print(len(names),"native JavaScript functions and 1,764 layout records")

"""Isolated AMKE item, spin and corner replays for mGBA 0.10.5."""
import importlib
import json
import struct
import sys
from pathlib import Path

position = importlib.import_module('capture-kart-contact').position
KART, SHOT = 0x1cb98, 0x4b400


def prepare(rom):
    data = bytearray(rom)
    data[0x289024 + 230] = 128  # spare Peach Circuit tile for corner contacts
    return bytes(data)


def run(frames, sample, state, restore):
    def field(addr, fmt='i'):
        return struct.unpack_from('<'+fmt, state, addr)[0]

    for key, delay in [(3, 100), (8, 70), (8, 70), (8, 70), (8, 100), (8, 300),
                       (4, 30), (6, 30), (8, 90), (8, 300), (8, 100), (8, 100)]:
        frames(4, key)
        frames(delay)
    frames(648)
    sample()
    grid = state.raw
    runs = dict(flights=[], corners=[], repeat=[])

    def launch(kind, keys):
        data = bytearray(grid)
        position(data, KART, 222, 138, 0)
        struct.pack_into('<H', data, KART+378, 4096+kind)
        restore(bytes(data))
        frames(1, 10)
        frames(1, *keys)

    for kind, keys, length in [(0, [], 30), (0, [5], 30), (2, [], 10),
                                (2, [5], 96), (4, [5], 96), (5, [4], 36)]:
        launch(kind, keys)
        rows = []
        for tick in range(length+1):
            if tick:
                frames(1)
            sample()
            rows.append([field(SHOT+4)//256, field(SHOT+8)//256])
        runs['flights'].append([kind, keys, rows])

    launch(0, [])
    frames(10)
    sample()
    shot = bytearray(state.raw)
    position(shot, KART, 222, 130.5, 0)
    restore(bytes(shot))
    runs['spin'] = []
    for i in range(72):
        frames(1)
        sample()
        runs['spin'].append([field(KART+4)//256, field(KART+86, 'H'),
                             field(KART+132, 'B'), field(KART+376, 'B')])
        if i < 10:
            snap = state.raw
            data = bytearray(shot)
            data[KART:KART+416] = snap[KART:KART+416]
            position(data, KART, 222, 130.5, 0)
            restore(bytes(data))
            frames(1)
            sample()
            runs['repeat'].append(field(KART+376, 'B'))
            restore(snap)

    for mask in range(4):
        data = bytearray(grid)
        position(data, KART, 221.8, 138.2, 0)
        for dx, dy, bit in [(1, -1, 0), (1, 0, 1), (0, -1, 2)]:
            if not bit or mask & bit:
                data[0x31400+(69+dy)*256+110+dx] = 230
        struct.pack_into('<hh', data, KART+78, 400, -400)
        struct.pack_into('<i', data, KART+188, 566*65536)
        restore(bytes(data))
        row = []
        for _ in range(2):
            frames(1)
            sample()
            row.append([field(KART+78, 'h'), field(KART+80, 'h')])
        runs['corners'].append(row)
    return runs


if __name__ == '__main__':
    capture = importlib.import_module('capture-kart-trace').capture
    result = capture(sys.argv[1], sys.modules[__name__])
    Path('tests/fixtures/kart-items.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')

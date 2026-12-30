"""Capture US AMKE progress and rescue traces with mGBA 0.10.5."""
import base64
import importlib
import json
import math
import struct
import sys
import zlib
from pathlib import Path

KART = 0x1cb98
FIRST = 224


def prepare(rom):
    # Use five unused Peach Circuit attributes for isolated GP falls.
    # Native Time Trial maps and game code are unchanged.
    data = bytearray(rom)
    for i in range(5):
        data[0x289024 + FIRST + i] = 0x20 + i*2
    return bytes(data)


def run(frames, sample, state, restore):
    def menu(path):
        for key, delay in path:
            frames(4, key)
            frames(delay)

    def read():
        row = sample()
        def byte(offset):
            return state[KART+offset][0]
        return [*row[:2], row[5], row[7], byte(0x90), byte(0x91)-128,
                byte(0x178), int(byte(0x84) in (2, 3, 4, 5))]

    result = dict(maps={}, steps=[], falls=[], routes=[], restarts=[])
    boot = state.raw
    single = [(3, 100), (8, 70), (8, 70), (8, 70)]
    menu(single + [(7, 50), (8, 150), (8, 300), (4, 30), (6, 30), (8, 90), (8, 300)])
    sample()
    cups = state.raw
    for cup, tracks in enumerate([[24, 25, 29, 27], [32, 37, 38, 31],
                                  [28, 40, 33, 26], [36, 34, 30, 35]]):
        restore(cups)
        menu([(7, 45)]*cup + [(8, 100)])
        sample()
        courses = state.raw
        for slot, track in enumerate(tracks):
            restore(courses)
            menu([(5, 45)]*slot + [(8, 100), (8, 495)])
            sample()
            grid = state.raw
            zones = grid[0x46400:0x4a400]
            result['maps'][track] = base64.b64encode(zlib.compress(zones, 9)).decode()
            # Move across the line in both directions and test its lateral bounds.
            first = zones.index(128)
            x = first % 128 * 4
            y = (zones.rindex(128)//128+1)*4
            for px, py, dy in [(x, y, -512), (x, y-.5, 512), (x, y+1, -1024),
                               (x-1, y, -512), (x+4, y, -512)]:
                if px < 0:
                    continue
                data = bytearray(grid)
                struct.pack_into('<ii', data, KART, int(px*262144), int(py*262144))
                struct.pack_into('<h', data, KART+0x50, dy)
                restore(bytes(data))
                frames(1)
                result['steps'].append([track, px, py, dy, *read()[4:6]])
            # Isolate a grass cut on Mario Circuit and both outcomes of
            # Boo Lake's first jump. Only seed the approach vector.
            for course, px, py, heading, speed, length in [
                    (32, 425, 187, 57344, 900, 120),
                    (37, 80, 18, 16384, 800, 80),
                    (37, 105, 18, 16384, 200, 258)]:
                if course != track:
                    continue
                data = bytearray(grid)
                struct.pack_into('<ii', data, KART, px*262144, py*262144)
                for offset in (0x56, 0x7a, 0x7c):
                    struct.pack_into('<H', data, KART+offset, heading)
                angle = heading*math.pi/32768
                struct.pack_into('<hh', data, KART+0x4e, int(speed*math.sin(angle)),
                                 int(-speed*math.cos(angle)))
                struct.pack_into('<i', data, KART+0xbc, speed*65536)
                restore(bytes(data))
                rows = []
                for _ in range(length):
                    frames(1, 8)
                    rows.append(read())
                result['routes'].append(dict(track=track, x=px, y=py, heading=heading,
                                             speed=speed, rows=rows))
            if track == 37:
                restore(grid)
                rows = []
                inputs = [[60, 8], [12, 8, 6, 11], [22, 8, 7, 11], [12, 8, 6, 11],
                          [23, 8, 7, 11], [20, 8, 11], [142, 8]]
                for count, *keys in inputs:
                    for _ in range(count):
                        frames(1, *keys)
                        rows.append(read())
                result['boo'] = dict(inputs=inputs, rows=rows)

                # Hold through the fall, or release and reapply gas at
                # different points while being lowered to the track.
                for gas in [103, 258, 266, 270, 275, 291]:
                    restore(grid)
                    for count, *keys in inputs[:3]:
                        frames(count, *keys)
                    frames(8, 8, 6, 11)
                    frames(gas-103)
                    restart = []
                    for frame in range(gas, 451 if gas == 103 else 321):
                        frames(1, 8)
                        if frame >= 291:
                            row = sample()
                            restart.append([*row[:4]])
                    result['restarts'].append(dict(gas=gas, rows=restart))

    restore(boot)
    menu(single + [(8, 100), (8, 300), (4, 30), (6, 30), (8, 90), (8, 300), (8, 100), (8, 100)])
    frames(200+150+80+218-1+165)
    sample()
    gp = state.raw
    for i, x, y, coins in [(i, 222, 138, 12) for i in range(5)] + [
            (0, 222, 114, 1), (0, 222, 92, 0), (0, 216, 70, 5), (0, 220, 160, 9)]:
        data = bytearray(gp)
        data[0x31400 + 256*(y//2) + x//2] = FIRST+i
        struct.pack_into('<ii', data, KART, x*262144, y*262144)
        struct.pack_into('<H', data, KART+0x178, coins)
        restore(bytes(data))
        rows = []
        for _ in range(400):
            frames(1)
            rows.append(read())
            if not rows[-1][-1]:
                break
        assert len(rows) > 1 and not rows[-1][-1]
        result['falls'].append(dict(tile=32+2*i, x=x, y=y, coins=coins, rows=rows))
    return result


if __name__ == '__main__':
    capture = importlib.import_module('capture-kart-trace').capture
    result = capture(sys.argv[1], sys.modules[__name__])
    Path('tests/fixtures/kart-progress.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')

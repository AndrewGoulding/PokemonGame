"""Record AMKE contact cases from the supplied US ZIP with mGBA 0.10.5."""
import importlib
import json
import math
import struct
import sys
from pathlib import Path

KART = 0x1cb98
DRIFT = [[60, 8], [12, 8, 6, 11], [22, 8, 7, 11], [12, 8, 6, 11],
         [23, 8, 7, 11], [20, 8, 11], [41, 8]]


def prepare(rom):
    return rom


def position(data, base, x, y, height):
    # Synchronize position, prior whole-pixel coordinates and cached tile.
    struct.pack_into('<iii', data, base, int(x*262144), int(y*262144), height*65536)
    struct.pack_into('<hh', data, base+0xee, int(x*4), int(y*4))
    struct.pack_into('<BB', data, base+0x5e, int(x/2), int(y/2))


def run(frames, sample, state, restore):
    def menu(path):
        for key, delay in path:
            frames(4, key)
            frames(delay)

    def record(inputs):
        rows = []
        for count, *keys in inputs:
            for _ in range(count):
                frames(1, *keys)
                row = sample()
                rows.append(row + [state[KART+0x178][0]])
        return rows

    boot = state.raw
    single = [(3, 100), (8, 70), (8, 70), (8, 70)]
    menu(single + [(7, 50), (8, 150), (8, 300), (4, 30), (6, 30), (8, 90), (8, 300)])
    sample()
    cups = state.raw
    runs = []
    for cup, slot, track in [(0, 0, 24), (0, 3, 27), (1, 3, 31),
                             (3, 1, 34), (3, 2, 30), (3, 3, 35)]:
        restore(cups)
        menu([(7, 45)]*cup + [(8, 100)] + [(5, 45)]*slot + [(8, 100), (8, 495)])
        sample()
        grid = state.raw

        def case(name, inputs, x=None, y=None, speed=0, heading=0, height=0, wait=0):
            restore(grid)
            if wait:
                frames(wait)
                sample()
            data = bytearray(state.raw if wait else grid)
            if x is not None:
                position(data, KART, x, y, height)
                for offset in (0x56, 0x7a, 0x7c):
                    struct.pack_into('<H', data, KART+offset, heading)
                angle = heading*math.pi/32768
                struct.pack_into('<hh', data, KART+0x4e, int(speed*math.sin(angle)),
                                 int(-speed*math.cos(angle)))
                struct.pack_into('<i', data, KART+0xbc, speed*65536)
            restore(bytes(data))
            runs.append(dict(name=name, track=track, inputs=inputs, wait=wait, x=x, y=y,
                             speed=speed, heading=heading, height=height, rows=record(inputs)))

        if track != 24:
            case(f'drift-{track}', DRIFT)
        if track == 27:
            case('mushroom-wall', [[1, 8, 10], [67, 8]], 381, 76)
            case('coast-wall', [[30]], 381, 50.05, 600)
            for speed, heading in [(100, 0), (600, 0), (1500, 0),
                                   (800, 8192), (800, 57344), (800, 4096)]:
                case(f'wall-{speed}-{heading}', [[30, 8]], 381, 50.05, speed, heading)
            for speed in (0, 100, 512, 800, 1200, 1600):
                case(f'side-{speed}', [[2]], 291, 220, speed, wait=80)
            for z in (4, 5):
                case(f'wall-height-{z}', [[2, 8]], 381, 50.05, 600, height=z)
        for course, x, y in [(24, 235, 99), (30, 437, 157), (30, 391, 67), (34, 259, 87)]:
            if course == track:
                for dx, dy, z in [(0, 0, 0), (-1, -1, 0), (1, 0, 0), (0, 1, 0),
                                  (0, 0, 4), (0, 0, 5)]:
                    case(f'solid-{x}-{dx}-{dy}-{z}', [[14 if not (dx or dy or z) else 1, 8]],
                         x+dx, y+dy, height=z)
        if track == 30:
            for speed in (512, 800, 1536):
                case(f'rock-{speed}', [[1]], 437, 157+speed/1024, speed)
            for x, y in [(115, 79), (124, 83), (121, 79), (141, 111), (89, 125), (203, 227), (265, 255),
                         (241, 277), (343, 373)]:
                case(f'plant-{x}', [[150]], x, y)
        for course, x, y in [(27, 291, 219), (27, 307, 203), (31, 355, 85), (35, 97, 81)]:
            if course == track:
                case(f'crusher-{x}', [[270]], x, y)
                # Contact lock is a halfword. Use its transitions to
                # distinguish a stationary kart from a crushed kart.
                data = bytearray(grid)
                position(data, KART, x, y, 0)
                restore(bytes(data))
                actor = grid.index(struct.pack('<ii', x*262144, y*262144), 0x4c000)
                heights = []
                changes = []
                locked = False
                for frame in range(1, 271):
                    frames(1)
                    sample()
                    heights.append(struct.unpack_from('<i', state, actor+8)[0]/65536)
                    active = struct.unpack_from('<H', state, KART+0x38)[0] > 255
                    if active != locked:
                        changes.append(frame)
                        locked = active
                runs[-1].update(changes=changes, heights=heights)

    restore(boot)
    menu(single + [(8, 100), (8, 300), (4, 30), (6, 30), (8, 90), (8, 300), (8, 100), (8, 100)])
    frames(200+150+80+218)
    sample()
    gp = state.raw
    for dx, dy, z in [(1, 0, 0), (-1, 0, 0), (1, 1, 0), (-1, -1, 0), (1.25, 1.25, 0),
                      (1.251, 0, 0), (0, -1.251, 0), (1, 0, 4), (1, 0, 5)]:
        data = bytearray(gp)
        position(data, KART, 227, 197, z)
        position(data, KART+0x1a0, 227+dx, 197+dy, 0)
        restore(bytes(data))
        inputs = [[1]]
        if dx == 1 and not dy and not z:
            inputs.append([12, 8])
        runs.append(dict(name=f'pair-{dx}-{dy}-{z}', track=24, pair=[dx, dy],
                         height=z, inputs=inputs, rows=record(inputs)))
    return runs


if __name__ == '__main__':
    capture = importlib.import_module('capture-kart-trace').capture
    runs = capture(sys.argv[1], sys.modules[__name__])
    lines = []
    for run in runs:
        rows = ',\n'.join('    '+json.dumps(row) for row in run.pop('rows'))
        lines.append('  '+json.dumps(run)[:-1]+', "rows": [\n'+rows+'\n  ]}')
    Path('tests/fixtures/kart-contact.json').write_text('[\n'+',\n'.join(lines)+'\n]\n')

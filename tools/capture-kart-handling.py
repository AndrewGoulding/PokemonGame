"""Capture native GP and Time Trial handling cases with the supplied US ZIP."""
import importlib
import json
import struct
import sys
from pathlib import Path


def prepare(rom):
    return rom


def run(frames, sample, state, restore):
    def menu(path):
        for button, delay in path:
            frames(4, button)
            frames(delay)

    buttons = {'a': 8, 'brake': 0, 'left': 6, 'right': 7, 'b': 11}
    kart = 0x1cb98
    runs = {}

    def half(offset):
        return struct.unpack_from('<H', state, kart+offset)[0]

    def record(name, inputs, coins=None):
        start = sample()
        if coins is not None:
            # Set only the initial GP coin balance. Let the game calculate
            # its own speed limit, acceleration and boost eligibility.
            data = bytearray(state.raw)
            struct.pack_into('<H', data, kart+0x178, coins)
            restore(bytes(data))
        rows = []
        for count, *keys in inputs:
            for _ in range(count):
                frames(1, *(buttons[key] for key in keys))
                row = sample()
                rows.append(row + [half(0x9c), int(bool(half(0xb4) & 64)),
                                   half(0xcc) if half(0x84) & 255 == 12 else 0, half(0x178)])
        runs[name] = dict(start=start[:2], coins=coins, inputs=inputs, samples=rows)

    boot = state.raw
    single = [(3, 100), (8, 70), (8, 70), (8, 70)]
    menu(single + [(7, 50), (8, 150), (8, 300), (4, 30), (6, 30), (8, 90), (8, 300)])
    sample()
    cups = state.raw
    drift = [[12, 'a', 'left', 'b'], [22, 'a', 'right', 'b'],
             [12, 'a', 'left', 'b'], [23, 'a', 'right', 'b'], [20, 'a', 'b']]
    # Set up before the first bend so these traces measure handling
    # without striking a wall, course object or falling off the track.
    setup = {(0, 3): 5, (1, 1): -5, (1, 3): 5, (3, 1): 5, (3, 2): -15, (3, 3): -10}
    mirror = {'left': 'right', 'right': 'left'}
    for cup in range(4):
        restore(cups)
        menu([(7, 45)]*cup + [(8, 100)])
        sample()
        courses = state.raw
        for track in range(4):
            restore(courses)
            menu([(5, 45)]*track + [(8, 100), (8, 495)])
            sample()
            grid = state.raw
            offset = setup.get((cup, track), 0)
            approach = [[(36 if (cup, track) == (0, 3) else 60)-abs(offset), 'a']]
            if offset:
                approach.append([abs(offset), 'a', 'left' if offset < 0 else 'right'])
            turns = drift
            if (cup, track) in ((1, 1), (3, 3)):
                turns = [[mirror.get(k, k) for k in step] for step in drift]
            record(f'course-{cup}-{track}', approach + turns)
            if track == 0:
                restore(grid)
                record(f'coastBrake-{cup}', [[78, 'a'], [15, 'a', 'right'], [14, 'brake', 'left'],
                                             [12, 'brake'], [15, 'a']])
                restore(grid)
                record(f'both-{cup}', [[78, 'a'], [15, 'a', 'right'], [14, 'a', 'brake', 'left'],
                                       [12, 'a', 'brake'], [15, 'a']])
                restore(grid)
                record(f'brake-{cup}', [[78, 'a'], [15, 'a', 'right', 'b'], [12, 'brake', 'left', 'b'],
                                        [14, 'a', 'brake', 'left', 'b'], [15, 'a']])
    for cc in range(3):
        restore(boot)
        menu(single + [(8, 100)] + [(7, 45)]*cc + [(8, 300), (4, 30), (6, 30),
             (8, 90), (8, 300), (8, 100), (8, 100)])
        frames(200+150+80+218-1+165)
        sample()
        grid = state.raw
        for n in [0, 4, 5, 20, 21, 36, 37, 64, 65, 99]:
            restore(grid)
            record(f'coins-{cc}-{n}', [[95, 'a']] + drift, n)
    return runs


if __name__ == '__main__':
    runs = importlib.import_module('capture-kart-trace').capture(sys.argv[1], sys.modules[__name__])
    path = Path('tests/fixtures/kart-handling.json')
    groups = []
    for name, case in runs.items():
        rows = ',\n'.join('    ' + json.dumps(row) for row in case.pop('samples'))
        groups.append('  ' + json.dumps(name) + ': ' + json.dumps(case)[:-1]
                      + ', "samples": [\n' + rows + '\n  ]}')
    path.write_text('{\n' + ',\n'.join(groups) + '\n}\n')

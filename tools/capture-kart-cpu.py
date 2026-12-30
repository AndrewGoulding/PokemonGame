"""Capture Peach Circuit GP starts, turns and moving CPU pairs with mGBA 0.10.5."""
import importlib
import json
import struct
import sys
from pathlib import Path


def prepare(rom):
    return rom


def run(frames, sample, state, restore):
    def read(slot):
        base = 0x1cb98 + (7-slot)*0x1a0

        def field(offset, fmt='B'):
            return struct.unpack_from('<'+fmt, state, base+offset)[0]

        # Positions in 1/1024 map units, speed in 16.16. The cached pixel
        # coordinates are the inputs to the collision normal calculation.
        return [field(0x4c), field(0, 'i')//256, field(4, 'i')//256,
                field(0x7a, 'H'), field(0xbc, 'i'), field(0x9a)&15,
                field(0xca, 'H'), field(0x191), field(0xee, 'h'), field(0xf0, 'h'),
                field(0x4e, 'h'), field(0x50, 'h')]

    boot = state.raw
    races = []
    for engine in range(3):
        restore(boot)
        menu = [(3, 100), (8, 70), (8, 70), (8, 70), (8, 100)] + [(7, 45)]*engine
        for key, delay in menu + [(8, 300), (4, 30), (6, 30), (8, 90), (8, 300), (8, 100), (8, 100)]:
            frames(4, key)
            frames(delay)
        frames(648)
        sample()
        previous = [read(j) for j in range(7)]
        grid, turns, pairs = [], {}, []
        for frame in range(1, 362):
            frames(1)
            sample()
            row = [read(j) for j in range(7)]
            grid.append([kart[:5] for kart in row])
            pair = []
            for before, after in zip(previous, row):
                driver, x, y, heading, speed, pace, target, lane, px, py, dx, dy = before
                # Deduplicate repeated steering inputs at tile resolution.
                key = (x//2048, y//2048, heading, pace, lane)
                assert turns.setdefault(key, (target, after[3])) == (target, after[3])
                # A contact replaces the incoming vector on the impact tick.
                if (x+dx, y+dy) != tuple(after[1:3]):
                    pair.append([driver, x, y, heading, speed, px, py, *after[-2:]])
            if pair:
                assert len(pair) == 2
                pairs.append([frame, pair])
            previous = row
        races.append(dict(grid=grid, turns=[[*k, *v] for k, v in turns.items()], pairs=pairs))
    return races


if __name__ == '__main__':
    capture = importlib.import_module('capture-kart-trace').capture
    races = capture(sys.argv[1], sys.modules[__name__])
    def rows(values):
        return '[\n'+',\n'.join(json.dumps(v, separators=(',', ':')) for v in values)+'\n]'
    blocks = [',\n'.join(json.dumps(k)+':'+rows(v) for k, v in race.items()) for race in races]
    Path('tests/fixtures/kart-cpu.json').write_text('[{'+ '},{'.join(blocks)+'}]\n')

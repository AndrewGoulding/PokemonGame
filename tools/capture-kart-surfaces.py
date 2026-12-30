"""Run controlled AMKE surface comparisons in mGBA 0.10.5."""
import base64
import importlib
import json
from pathlib import Path
import struct
import sys
import zlib

capture = importlib.import_module('capture-kart-trace').capture
# Only change unused Peach Circuit tile attributes in the in-memory copy.
# The course map in EWRAM is restored for each run. Physics code, driver
# tables, kart state and the source ZIP remain untouched.
SURFACES = [*range(64, 96, 2), 16, 18, 22, 30, 20, 24, 28, 0]
SLOTS = [*range(224, 240), *range(244, 252)]
GRID = 0x31400
KART = 0x1cb98
PATHS = [(4, 6), (4,), (5, 7), (4, 7), (5, 6), (5,), (6,), (7,)]


def prepare(rom):
    data = bytearray(rom)
    for slot, surface in zip(SLOTS, SURFACES):
        data[0x289024 + slot] = surface
    return bytes(data)


def strip(snapshot, slot):
    data = bytearray(snapshot)
    for y in range(10, 101):
        start = GRID + 256*y + 80
        data[start:start+64] = bytes([slot])*64
    return bytes(data)


def run(frames, sample, state, restore):
    def menu(path):
        for key, delay in path:
            frames(4, key)
            frames(delay)

    def record(sequence, single=False):
        values = bytearray()
        for count, buttons in sequence:
            for _ in range(count):
                frames(1, 8, *buttons)
                row = sample()
                flags = struct.unpack_from('<H', state, KART+0xb4)[0]
                ticks = struct.unpack_from('<H', state, KART+0x9c)[0]
                values.extend(struct.pack('<iiiihHhihHB', *row, ticks, bool(flags & 64)))
                if single:
                    restore(strip(state.raw, SLOTS[0]))
                    single = False
        return base64.b64encode(zlib.compress(values, 9)).decode()

    menu([(3, 100), (8, 70), (8, 70), (8, 70), (8, 100)] + [(7, 45)]*engine + [(8, 300)])
    sample()
    garage = state.raw
    for driver, path in enumerate(PATHS):
        restore(garage)
        menu([(key, 30) for key in path] + [(8, 90), (8, 300), (8, 100), (8, 100)])
        frames(200+150+80+218-1+165)
        pos = sample()
        if pos[:3] != [908 << 16, 788 << 16, 0] or state.raw[KART+0x4c] != driver:
            raise RuntimeError(f'Unexpected driver or grid for {engine}/{driver}')
        if set(state.raw[GRID:GRID+65536]).intersection(SLOTS):
            raise RuntimeError('Test tile slot in use')
        # Start the drift at speed even for drivers who cannot reach the
        # eligibility threshold with 95 frames of uninterrupted throttle.
        grid = state.raw
        frames(12, 8)
        sample()
        restore(strip(state.raw, SLOTS[SURFACES.index(22)]))
        turbo = record([(38, []), (12, [6, 11]), (22, [7, 11]), (12, [6, 11]),
                        (23, [7, 11]), (20, [11])], single=True)
        restore(grid)
        rows = {'approach': record([(95, [])])}
        start = state.raw
        for tile, slot in zip(SURFACES, SLOTS):
            test = strip(start, slot)
            restore(test)
            rows[str(tile)] = record([(18, [7]), (14, [6]), (8, [])], tile < 64)
            if tile >= 64:
                restore(test)
                rows['d'+str(tile)] = record([(12, [6, 11]), (22, [7, 11]), (12, [6, 11]),
                                               (23, [7, 11]), (20, [11])])
        rows['padDrift'] = turbo
        if engine == 2 and driver == 0:
            restore(strip(start, SLOTS[SURFACES.index(24)]))
            rows['spin'] = record([(120, [])], single=True)
        out = Path(f'tests/fixtures/kart-surfaces/{engine}-{driver}.json')
        out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps(rows, indent=2)+'\n')
        print(out, flush=True)


if __name__ == '__main__':
    engine = int(sys.argv[2])
    if engine not in range(3):
        raise ValueError('Expected class 0, 1 or 2')
    capture(sys.argv[1], sys.modules[__name__])

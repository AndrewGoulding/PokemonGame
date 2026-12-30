"""Peach Circuit GP pickup probes using the supplied AMKE ZIP and mGBA 0.10.5."""
import importlib
import json
import struct
import sys
from pathlib import Path

KART = 0x1cb98
PLAYER_SPIN = 0x080440c5
CPU_SPIN = 0x08044249


def prepare(rom):
    return rom


def run(frames, sample, state, restore):
    boot = state.raw
    priorities = []
    for engine in range(3):
        restore(boot)
        keys = [(3, 100), (8, 70), (8, 70), (8, 70), (8, 100)] + [(7, 45)]*engine
        for key, delay in keys + [(8, 300), (4, 30), (6, 30), (8, 90), (8, 300), (8, 100), (8, 100)]:
            frames(4, key)
            frames(delay)
        frames(649)
        sample()
        if not engine:
            grid = state.raw
        priorities.append([struct.unpack_from('<h', state, KART+416*i+0xae)[0] for i in range(7, 0, -1)])

    def place(x, y, height, gate, cpu=False):
        data = bytearray(grid)
        kart = KART + (416 if cpu else 0)
        struct.pack_into('<iii', data, kart, int(x*262144), int(y*262144), int(height*65536))
        struct.pack_into('<hh', data, kart+0xee, int(x*4), int(y*4))
        struct.pack_into('<BB', data, kart+0x5e, int(x/2), int(y/2))
        data[kart+0x90] = gate
        restore(bytes(data))

    def spinning(cpu=False):
        # First roulette object allocated in the fresh grid snapshot.
        sample()
        return struct.unpack_from('<I', state, 0x4b414)[0] == (CPU_SPIN if cpu else PLAYER_SPIN)

    pickups = []
    for kind, x, y, gate, radius, ceiling in [('box', 122, 114, 9, 2.5, 10), ('coin', 121, 129, 10, 1, 4)]:
        cases = [(0, 0, 0), (0, 0, ceiling), (0, 0, ceiling+0.25)]
        for sign in (1, -1):
            edge = sign*radius
            cases.extend([(edge, 0, 0), (0, edge, 0), (edge, edge, 0),
                          (edge-sign/64, edge-sign/64, 0), (edge+sign/64, 0, 0)])
        for dx, dy, z in cases:
            place(x+dx, y+dy, z, gate)
            if kind == 'box':
                frames(3)
                got = spinning()
            else:
                frames(1)
                sample()
                got = state[KART+0x178][0] == 6
            pickups.append([kind, x+dx, y+dy, z, got])

    timers = []
    for cpu, stop in [(False, 0), (False, 21), (False, 22), (False, 23), (False, 90), (True, 0)]:
        place(123, 115, 0, 9, cpu)
        active = False
        for frame in range(1, 181):
            if frame == stop:
                frames(1, 10)  # L
            else:
                frames(1)
            if spinning(cpu):
                active = True
            elif active:
                timers.append([cpu, stop, frame])
                break
        else:
            raise ValueError('Roulette did not finish')
    return dict(priorities=priorities, pickups=pickups, timers=timers)


if __name__ == '__main__':
    capture = importlib.import_module('capture-kart-trace').capture
    result = capture(sys.argv[1], sys.modules[__name__])
    Path('tests/fixtures/kart-pickups.json').write_text(json.dumps(result, indent=2)+'\n')

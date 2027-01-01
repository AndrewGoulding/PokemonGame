"""Capture AMKE grids, CPU item decisions, Star contacts and terrain with mGBA 0.10.5."""
import importlib
import json
import struct
import sys
from pathlib import Path

prepare = importlib.import_module('capture-kart-progress').prepare
position = importlib.import_module('capture-kart-contact').position
paths = importlib.import_module('capture-kart-surfaces').PATHS
KART = 0x1cb98
CLOCK = 0x1be30


def run(frames, sample, state, restore):
    def menu(path):
        for button, delay in path:
            frames(4, button)
            frames(delay)

    def field(address, fmt='B'):
        return struct.unpack_from('<'+fmt, state, address)[0]

    boot = state.raw
    records = dict(grids=[], stars=[], items=[], falls=[])
    for engine in range(3):
        restore(boot)
        menu([(3, 100), (8, 70), (8, 70), (8, 70), (8, 100)] + [(7, 45)]*engine + [(8, 300)])
        sample()
        menu_state = state.raw
        for driver, path in enumerate(paths):
            restore(menu_state)
            menu([(key, 30) for key in path] + [(8, 90), (8, 300), (8, 100), (8, 100)])
            frames(648)
            sample()
            if driver == 0:
                start = state.raw
            assert field(KART+76) == driver
            records['grids'].append([engine, driver, field(CLOCK, 'I'),
                                     [field(KART+416*i+76) for i in range(7, 0, -1)]])
        # Move one rival beside the player and set the attacker's Star flag and timer.
        for j in range(8):
            data = bytearray(start)
            victim = KART+416*j
            attacker = KART if j else KART+416
            x, y = struct.unpack_from('<ii', data, KART)
            position(data, KART+416*(j or 1), x/262144+1, y/262144, 0)
            struct.pack_into('<H', data, attacker+106, 200)
            data[attacker+89] |= 128
            restore(bytes(data))
            frames(1)
            sample()
            assert field(victim+132) == 10
            coins = field(victim+376)
            for duration in range(1, 200):
                frames(1)
                sample()
                if field(victim+132) != 10:
                    break
            records['stars'].append([engine, j, coins, duration])
        # Supply one item and align the race clock with the leader's turn.
        # The other drivers retain their grid ranks and priorities.
        for item in [0, 2, 4, 5, 7, 10, 11, 12]:
            data = bytearray(start)
            kart = KART+7*416
            struct.pack_into('<H', data, kart+378, 4096+item)
            data[kart+145] = 129
            struct.pack_into('<I', data, CLOCK, 7*(256 >> engine)-1)
            restore(bytes(data))
            frames(1)
            sample()
            records['items'].append([engine, item, field(0x1be44+0xc62, 'H'),
                                     field(kart+378, 'H'), field(kart+398, 'H')])
        if engine:
            continue
        # An isolated strip in Peach Circuit, on the approach to gate 1.
        kart = KART+416
        for tile in range(5):
            data = bytearray(start)
            for y in range(65, 72):
                offset = 0x31400+256*y+109
                data[offset:offset+5] = bytes([224+tile])*5
            position(data, kart, 222, 138, 0)
            restore(bytes(data))
            rows = []
            for tick in range(1, 241):
                frames(1)
                sample()
                rows.append([field(kart+4, 'i')//256, field(kart+8, 'i')//256, field(kart+132)])
                if tick > 6 and not rows[-1][-1]:
                    break
            records['falls'].append(rows)
    return records


if __name__ == '__main__':
    capture = importlib.import_module('capture-kart-trace').capture
    result = capture(sys.argv[1], sys.modules[__name__])
    Path('tests/fixtures/kart-rivals.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')

"""Capture numeric AMKE racing samples using the mGBA 0.10.5 libretro core."""
import ctypes as C
import json
import struct
import sys
from pathlib import Path
from zipfile import ZipFile


def capture(core, surface_test=None):
    lib = C.CDLL(core)
    ptr, uint, size = C.c_void_p, C.c_uint, C.c_size_t
    callbacks = []
    held = set()

    def register(name, fn, result, *args):
        callback = C.CFUNCTYPE(result, *args)(fn)
        callbacks.append(callback)
        getattr(lib, 'retro_set_' + name)(callback)

    # RGB565 output is accepted but discarded. No saves, video or audio are exported.
    register('environment', lambda cmd, data: cmd == 10, C.c_bool, uint, ptr)
    register('video_refresh', lambda *_: None, None, ptr, uint, uint, size)
    register('audio_sample_batch', lambda data, n: n, size, ptr, size)
    register('audio_sample', lambda *_: None, None, C.c_short, C.c_short)
    register('input_poll', lambda: None, None)
    register('input_state', lambda port, device, index, key: int(key in held),
             C.c_short, uint, uint, uint, uint)
    with ZipFile('Mario Kart_ Super Circuit.zip') as z:
        entry, = z.infolist()
        rom = z.read(entry)
        if entry.CRC != 0xed316e37 or rom[172:176] != b'AMKE':
            raise ValueError('Expected US AMKE cartridge')
    if surface_test:
        rom = surface_test.prepare(rom)
    lib.retro_init()
    info = (ptr * 4)(None, C.cast(C.c_char_p(rom), ptr), len(rom), None)
    for name in ['retro_load_game', 'retro_serialize', 'retro_unserialize']:
        getattr(lib, name).restype = C.c_bool
    if not lib.retro_load_game(info):
        raise RuntimeError('mGBA failed to load AMKE')
    def sample():
        if not lib.retro_serialize(state, size(length)):
            raise RuntimeError('mGBA failed to snapshot')
        # State offset 0x19000 is IWRAM. The first kart starts at 0x03003b98.
        base = 0x19000 + 0x3b98
        def field(offset, fmt='i'):
            return struct.unpack_from('<' + fmt, state, base + offset)[0]
        return [field(0), field(4), field(0xbc), field(0xc0), field(0x88, 'h'),
                field(0x7c, 'H'), field(0x80, 'h'), field(8), field(0x52, 'h')]

    def frames(n, *keys):
        held.clear()
        held.update(keys)
        for _ in range(n):
            lib.retro_run()

    # Fresh boot, Single Player, Time Trial, Mario, Peach Circuit, no ghost.
    frames(300)
    lib.retro_serialize_size.restype = size
    length = lib.retro_serialize_size()
    if length != 462912:
        raise RuntimeError(f'Unexpected mGBA state layout {length}')
    state = C.create_string_buffer(length)

    sample()
    boot = state.raw
    if surface_test:
        def restore(snapshot):
            if not lib.retro_unserialize(C.c_char_p(snapshot), size(length)):
                raise RuntimeError('Failed to restore surface test')

        try:
            return surface_test.run(frames, sample, state, restore)
        finally:
            lib.retro_unload_game()
            lib.retro_deinit()
    for key, delay in [(3, 100), (8, 70), (8, 70), (8, 70), (7, 50), (8, 150),
                       (8, 300), (4, 30), (6, 30), (8, 90), (8, 300), (8, 100),
                       (8, 100), (8, 100+300+75+20-196)]:
        frames(4, key)
        frames(delay)
    # Save 180 frames before the first active player frame. The older
    # movement traces begin 16 frames into the trial and 1 into the GP.
    sample()
    trial_grid = state.raw
    frames(196)
    initial = sample()
    if initial != [888 << 16, 612 << 16, 0, 0, 0, 0, 0, 0, 0]:
        raise RuntimeError(f'Unexpected starting state {initial}')
    start = state.raw
    keys = {'a': 8, 'right': 7, 'brake': 0, 'left': 6, 'b': 11}
    scenarios = {
        # 'b' is the realm hop/drift control, mapped to the cartridge's R.
        'hop': [[60, 'a'], [1, 'a', 'b'], [59, 'a']],
        'drift': [[60, 'a'], [30, 'a', 'right', 'b'], [30, 'a']],
        'left': [[85, 'a'], [20, 'a', 'left'], [15, 'a']],
        'wall': [[40, 'a'], [45, 'a', 'right'], [35, 'a']],
        'straight': [[120, 'a']],
        'turn': [[60, 'a'], [30, 'a', 'right'], [30, 'a']],
        'brake': [[60, 'a'], [15], [30, 'brake'], [15]],
    }
    result = dict(initial=initial, fields=['x', 'y', 'velocity', 'accel', 'steer',
                                          'heading', 'slip', 'height', 'verticalSpeed'], runs={})
    for name, sequence in scenarios.items():
        if not lib.retro_unserialize(C.c_char_p(start), size(length)):
            raise RuntimeError('mGBA failed to restore starting state')
        samples = []
        for count, *buttons in sequence:
            for _ in range(count):
                frames(1, *(keys[b] for b in buttons))
                samples.append(sample())
        result['runs'][name] = dict(inputs=sequence, samples=samples)
    # Repeat the menu path from boot, choosing 50cc Grand Prix. The CPU
    # lineup can differ from the realm, so keep samples indexed by driver.
    def grand_prix(engine):
        if not lib.retro_unserialize(C.c_char_p(boot), size(length)):
            raise RuntimeError('Failed to restore title screen')
        menu = [(3, 100), (8, 70), (8, 70), (8, 70), (8, 100)]
        menu += [(7, 45)] * engine
        menu += [(8, 300), (4, 30), (6, 30), (8, 90), (8, 300), (8, 100), (8, 100)]
        for key, delay in menu:
            frames(4, key)
            frames(delay)
        frames(200+150+80+218-181)
        sample()
        return state.raw

    gp_grid = grand_prix(0)
    frames(181)
    sample()
    bases = [0x1cb98 + i*0x1a0 for i in range(1, 8)]
    def cpu_speed(base):
        return struct.unpack_from('<i', state, base+0xbc)[0]
    drivers = [struct.unpack_from('<B', state, base+0x4c)[0] for base in bases]
    if sorted(drivers) != list(range(1, 8)) or any(map(cpu_speed, bases)):
        raise RuntimeError('Unexpected CPU starting grid')
    result['cpu'] = {str(i): [] for i in sorted(drivers)}
    for _ in range(40):
        frames(1)
        sample()
        for driver, base in zip(drivers, bases):
            result['cpu'][str(driver)].append(cpu_speed(base))
    def starts(grid, gp=False):
        # Positive lengths hold A, negative lengths release it. Pad with
        # idle frames on the grid. Store acceleration changes losslessly.
        cases = [([n], [32]) for n in (14, 15, 30, 31, 46)]
        cases += [([], [-5, 20]), ([47], [85]), ([60], [120]), ([180], [205]),
                  ([90, -30, 30], [25]), ([25, -5], [10]), ([20], [-10, 17]),
                  ([150], [8, -8, 170]), ([48, -2], [10])]
        runs = []
        for before, after in cases:
            # A GP rocket can reach the realm CPU pack on frame 24.
            # Compare the unobstructed launch up to that point.
            if gp and before in ([15], [30], [90, -30, 30], [20]):
                after = [-10, 13] if before == [20] else [23]
            if not lib.retro_unserialize(C.c_char_p(grid), size(length)):
                raise RuntimeError('Failed to restore countdown')
            frames(180 - sum(map(abs, before)))
            for duration in before:
                frames(abs(duration), *([8] if duration > 0 else []))
            sample()
            rev = struct.unpack_from('<H', state, 0x1cb98 + 0x92)[0]
            changes = []
            index = 0
            for duration in after:
                for _ in range(abs(duration)):
                    frames(1, *([8] if duration > 0 else []))
                    _, _, speed, accel, *_ = sample()
                    if not changes or changes[-1][1] != accel:
                        changes.append([index, accel])
                    index += 1
            runs.append(dict(before=before, after=after, rev=rev, changes=changes, speed=speed))
        return runs

    grids = [gp_grid, grand_prix(1), grand_prix(2)]
    result['starts'] = {'trial': starts(trial_grid)}
    for cc, grid in zip(('50cc', '100cc', '150cc'), grids):
        result['starts'][cc] = starts(grid, gp=True)

    # Restore the same grid for each run. Let the GP pack clear the grid
    # before driving so collisions do not obscure the handling comparison.
    result['drifts'] = {}
    def drift(name, sequence, engine=None, rocket=False):
        grid = trial_grid if engine is None else grids[engine]
        if not lib.retro_unserialize(C.c_char_p(grid), size(length)):
            raise RuntimeError('Failed to restore drift grid')
        if rocket:
            frames(160)
            frames(20, 8)
        else:
            frames(180 + (165 if engine is not None else 16))
        base = 0x1cb98
        def half(offset):
            return struct.unpack_from('<H', state, base + offset)[0]

        samples = []
        for count, *buttons in sequence:
            for _ in range(count):
                frames(1, *(keys[b] for b in buttons))
                row = sample()
                # Timer +cc is shared with the rocket start. Mode 12
                # distinguishes the mini-turbo from other boosts.
                row.extend([half(0x9c), int(bool(half(0xb4) & 64)),
                            half(0xcc) if half(0x84) & 255 == 12 else 0])
                samples.append(row)
        result['drifts'][name] = dict(engine=engine, rocket=rocket, inputs=sequence, samples=samples)

    def left(n):
        return [n, 'a', 'left', 'b']

    def right(n):
        return [n, 'a', 'right', 'b']

    for engine in range(3):
        drift(f'counter{50*(engine+1)}', [[80, 'a'], left(12), right(22), left(10), [20, 'a']], engine)
    drift('standingHop', [right(40)])
    drift('slowHop', [[12, 'a'], right(60), [30, 'a']])
    drift('keepTurning', [[60, 'a'], right(30), [20, 'a', 'right'], [20, 'a']])
    drift('belowSpeed', [[60, 'a'], right(70), [20, 'a']])
    for name, duration in [('oneShort', 34), ('fullTurbo', 35)]:
        drift(name, [[26, 'a'], left(17), right(17), left(duration), [20, 'a', 'b'],
                     [47, 'a']], rocket=True)
    drift('unwind', [[26, 'a']] + [left(6), right(6)] * 6 + [[30, 'a']], rocket=True)
    charged = [[26, 'a'], left(17), right(17), left(35)]
    drift('turnDuringTurbo', charged + [[20, 'a', 'b'], [20, 'a', 'right'], [19, 'a']], rocket=True)
    drift('hopDuringTurbo', charged + [[20, 'a', 'b'], [1, 'a'], right(25), [10, 'a']], rocket=True)
    drift('delayUntilLanding', charged + [[5, 'a', 'right'], [22, 'a', 'b'], [20, 'a']], rocket=True)
    lib.retro_unload_game()
    lib.retro_deinit()
    return result


if __name__ == '__main__':
    data = capture(sys.argv[1])
    # Keep each frame on one line for reviewing trace changes.
    rows = []
    for name, run in data['runs'].items():
        frames = ',\n'.join('      ' + json.dumps(row) for row in run['samples'])
        rows.append('    ' + json.dumps(name) + ': {"inputs": ' + json.dumps(run['inputs'])
                    + ', "samples": [\n' + frames + '\n    ]}')
    text = ('{\n  "fields": ' + json.dumps(data['fields'])
            + ',\n  "initial": ' + json.dumps(data['initial'])
            + ',\n  "cpu": ' + json.dumps(data['cpu'])
            + ',\n  "runs": {\n' + ',\n'.join(rows) + '\n  }\n}\n')
    Path('tests/fixtures/kart-peach-trial.json').write_text(text)
    groups = []
    for mode, cases in data['starts'].items():
        rows = ',\n'.join('    ' + json.dumps(case) for case in cases)
        groups.append('  "' + mode + '": [\n' + rows + '\n  ]')
    Path('tests/fixtures/kart-starts.json').write_text('{\n' + ',\n'.join(groups) + '\n}\n')

    rows = []
    for name, run in data['drifts'].items():
        samples = ',\n'.join('    ' + json.dumps(row) for row in run.pop('samples'))
        rows.append('  ' + json.dumps(name) + ': ' + json.dumps(run)[:-1]
                    + ', "samples": [\n' + samples + '\n  ]}')
    Path('tests/fixtures/kart-drifts.json').write_text('{\n' + ',\n'.join(rows) + '\n}\n')

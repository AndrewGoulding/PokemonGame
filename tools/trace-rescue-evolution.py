"""Reproduce the B24E target-species digest. Requires Python unicorn."""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import Uc, UC_ARCH_ARM, UC_MODE_THUMB
from unicorn.arm_const import (
    UC_ARM_REG_R0, UC_ARM_REG_R1, UC_ARM_REG_R2,
    UC_ARM_REG_SP, UC_ARM_REG_LR, UC_ARM_REG_PC,
)

rom = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(rom).hexdigest() != "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68":
    sys.exit("Expected the B24E ROM")

cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB)
ram = 0x02000000
cpu.mem_map(0x08000000, len(rom))
cpu.mem_write(0x08000000, rom)
cpu.mem_map(ram, 0x40000)
monster_table_pointer, = struct.unpack_from("<I", rom, 0x8DD64)
cpu.mem_write(monster_table_pointer, struct.pack("<I", 0x08357B98))
# Replace only GetFriendAreaCapacity2 in emulator memory. Write maximum
# 12, occupancy 0, owned 1 to the output struct passed in r1.
cpu.mem_write(0x08092638, bytes.fromhex("0c20088000204880012008717047"))


def target(source, level, iq, attack, offer, roll):
    mon = bytearray(88)
    mon[3] = level
    struct.pack_into("<H", mon, 8, source)
    struct.pack_into("<H", mon, 20, iq)
    mon[24], mon[26] = attack, 20
    cpu.mem_write(ram, bytes(mon))
    cpu.mem_write(ram + 128, bytes((offer + [0, 0])[:2] + [roll] + [0] * 5))
    cpu.reg_write(UC_ARM_REG_R0, ram)
    cpu.reg_write(UC_ARM_REG_R1, ram + 128)
    cpu.reg_write(UC_ARM_REG_R2, 1)
    cpu.reg_write(UC_ARM_REG_SP, ram + 0x3B000)
    cpu.reg_write(UC_ARM_REG_LR, ram + 4097)
    cpu.emu_start(0x0808F469, ram + 4096, count=90000)
    assert cpu.reg_read(UC_ARM_REG_PC) == ram + 4096
    flags, species = struct.unpack("<HH", cpu.mem_read(ram + 132, 4))
    return species if flags & 1 else 0


results = []
for index in range(1, 424):
    source, kind, main, extra = struct.unpack_from("<4H", rom, 0x357B98 + 72 * index + 52)
    if not kind:
        continue
    items = [main] if kind == 3 else []
    items.extend({4: [118], 8: [48], 9: [49], 10: [47]}.get(extra, []))
    for case in [
        (100, 999, 20, items, 0), (100, 999, 21, items, 1),
        (100, 999, 19, items, 0), (1, 1, 20, items, 0),
        (100, 999, 20, [], 0), (100, 999, 20, items[:1], 0),
    ]:
        results.append(target(source, *case))

print(len(results), hashlib.sha256(json.dumps(results, separators=(",", ":")).encode()).hexdigest())

"""Reproduce the B24E weather digest. Requires Python unicorn."""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import Uc, UC_ARCH_ARM, UC_MODE_THUMB
from unicorn.arm_const import (
    UC_ARM_REG_R0, UC_ARM_REG_SP, UC_ARM_REG_PC,
)

rom = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(rom).hexdigest() != "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68":
    sys.exit("Expected the B24E ROM")

cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB)
ram = 0x02000000
cpu.mem_map(0x08000000, len(rom))
cpu.mem_write(0x08000000, rom)
cpu.mem_map(ram, 0x40000)
dungeon, offset = struct.unpack_from("<II", rom, 0x7E5DC)
rng, = struct.unpack_from("<I", rom, 0x840F8)
base = ram + 0x2000
cpu.mem_write(dungeon, struct.pack("<I", base))
assert {rom[0x357B98 + i * 72 + 27] for i in range(1, 420)} == {100}
results = []
for weather in range(9):
    cpu.mem_write(base + offset, bytes([weather]))
    for seed in range(64):
        cpu.mem_write(rng, struct.pack("<I", seed))
        cpu.reg_write(UC_ARM_REG_SP, ram + 0x3FF00)
        cpu.emu_start(0x807E5AD, 0x807E5C6, count=80)
        assert cpu.reg_read(UC_ARM_REG_PC) == 0x807E5C6
        results.append([cpu.reg_read(UC_ARM_REG_R0), int.from_bytes(cpu.mem_read(rng, 4), "little")])

print(hashlib.sha256(json.dumps(results, separators=(",", ":")).encode()).hexdigest())
for name, fmt, addr in [
    ("Countdown periods", "<9h", 0xF4F32),
    ("Regen modifiers", "<3h", 0xF4FC0),
    ("Fixed damage", "<16h", 0xF4F70),
    ("Collision, magnitude, projectiles", "<14h", 0xF4F90),
    ("Healing", "<5h", 0xF4FB6),
    ("Weather healing", "<24h", 0xF500A),
    ("Accuracy and evasion", "<42i", 0xF50F4),
    ("Equipment", "<5h", 0x10AC60),
]:
    print(name, struct.unpack_from(fmt, rom, addr))

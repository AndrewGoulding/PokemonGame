"""Reproduce the B24E defeat digest. Requires Python unicorn."""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import Uc, UC_ARCH_ARM, UC_MODE_THUMB
from unicorn.arm_const import (
    UC_ARM_REG_R0, UC_ARM_REG_SP, UC_ARM_REG_LR, UC_ARM_REG_PC,
)

rom = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(rom).hexdigest() != "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68":
    sys.exit("Expected the B24E ROM")

cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB)
ram = 0x02000000
cpu.mem_map(0x08000000, len(rom))
cpu.mem_write(0x08000000, rom)
cpu.mem_map(ram, 0x40000)
# Set the inventory and recruited roster pointers from the routine's literal pool.
bag, roster, seed_ptr = ram + 0x2000, ram + 0x3000, ram + 0x3B07C
for addr, value in zip(struct.unpack_from("<II", rom, 0x12B8), (bag, roster)):
    cpu.mem_write(addr, struct.pack("<I", value))


def defeat(seed, size):
    ids = [55, 19, 1, 123, 58, 200, 74, 232, 83, 82, 71, 72, 21, 22, 23, 30, 31, 33, 34, 45]
    slots = b"".join(bytes([1, 37 if i == 1 else 0, i, 0]) for i in ids[:size])
    cpu.mem_write(bag, slots.ljust(80, b"\0"))
    cpu.mem_write(bag + 0x260, struct.pack("<II", 8765, 543210))
    cpu.mem_write(seed_ptr, struct.pack("<I", seed))
    for n, flags in enumerate((3, 1)):
        cpu.mem_write(roster + n * 88, bytes([flags]))
        cpu.mem_write(roster + n * 88 + 40, bytes([17 + n]))
    cpu.reg_write(UC_ARM_REG_SP, ram + 0x3B000)
    cpu.reg_write(UC_ARM_REG_LR, ram + 4097)
    cpu.emu_start(0x08001249, ram + 4096, count=100000)
    assert cpu.reg_read(UC_ARM_REG_PC) == ram + 4096
    rows = [[i, qty or 1] for flags, qty, i, _ in struct.iter_unpack("4B", cpu.mem_read(bag, 80)) if flags]
    return [rows, int.from_bytes(cpu.mem_read(seed_ptr, 4), "little"),
            *struct.unpack("<II", cpu.mem_read(bag + 0x260, 8)),
            *[cpu.mem_read(roster + n * 88 + 40, 1)[0] for n in range(2)]]


cases = [defeat(seed, size) for seed in range(64) for size in (0, 3, 20)]
print(hashlib.sha256(json.dumps(cases, separators=(",", ":")).encode()).hexdigest())

# MoveToStorage calls GetItemCategory through the live item-table pointer.
table_ptr, = struct.unpack_from("<I", rom, 0x90BE0)
cpu.mem_write(table_ptr, struct.pack("<I", 0x0830CC28))


def deposit(item, initial):
    address = bag + 0x50 + 2 * item
    cpu.mem_write(address, struct.pack("<H", initial))
    cpu.mem_write(ram, bytes([1, 37, item, 0]))
    cpu.reg_write(UC_ARM_REG_R0, ram)
    cpu.reg_write(UC_ARM_REG_SP, ram + 0x3B000)
    cpu.reg_write(UC_ARM_REG_LR, ram + 4097)
    cpu.emu_start(0x080917B9, ram + 4096, count=1000)
    assert cpu.reg_read(UC_ARM_REG_PC) == ram + 4096
    return int.from_bytes(cpu.mem_read(address, 2), "little")


print("Stores by quantity:", [i for i in range(1, 240) if deposit(i, 0) == 37])
assert all(deposit(i, 999) == 999 for i in range(1, 240))

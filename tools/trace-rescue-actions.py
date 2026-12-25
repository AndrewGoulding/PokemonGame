"""Run B24E's D-pad decoder and read its action phases and switch permissions."""
import hashlib
import sys
from pathlib import Path
from unicorn import Uc, UC_ARCH_ARM, UC_MODE_THUMB
from unicorn.arm_const import UC_ARM_REG_R1, UC_ARM_REG_R2, UC_ARM_REG_R5

rom = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(rom).hexdigest() != "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68":
    sys.exit("Expected the B24E ROM")

cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB)
cpu.mem_map(0x08000000, len(rom))
cpu.mem_write(0x08000000, rom)


def decode(held, simple):
    cpu.reg_write(UC_ARM_REG_R1, held)
    cpu.reg_write(UC_ARM_REG_R2, simple)
    cpu.emu_start(0x0805DFCD, 0x0805E006, count=64)
    d = cpu.reg_read(UC_ARM_REG_R5)
    return -1 if d == 0xffffffff else d


print("Directions", [decode(i << 4, i << 4) for i in range(16)])
print("Leader changes", [i for i in range(98) if rom[0x109D38 + i * 16]])
# Each speed row has 24 phases followed by one lookahead entry.
rows = [rom[0xF6860 + i * 50:0xF6860 + i * 50 + 48:2] for i in range(5)]
for turn in range(6):
    print("Turn", turn, [(phase % 4, speed) for phase in range(turn * 4, turn * 4 + 4)
                         for speed, row in enumerate(rows) if row[phase]])

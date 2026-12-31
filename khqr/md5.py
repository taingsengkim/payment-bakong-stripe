"""MD5 for Bakong's KHQR lookup identifier."""
import math
import struct

MASK = 0xFFFFFFFF
CONSTANTS = [int(abs(math.sin(i + 1)) * 2**32) for i in range(64)]
SHIFTS = (7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21)


def md5(qr: str) -> str:
    data = qr.encode("utf-8")
    padding = (55 - len(data)) % 64
    data += b"\x80" + bytes(padding) + struct.pack("<Q", len(data) * 8)
    state = (0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476)
    for words in struct.iter_unpack("<16I", data):
        a, b, c, d = state
        for i in range(64):
            if i < 16:
                mixed = (b & c) | (~b & d)
                index = i
            elif i < 32:
                mixed = (d & b) | (~d & c)
                index = (5 * i + 1) % 16
            elif i < 48:
                mixed = b ^ c ^ d
                index = (3 * i + 5) % 16
            else:
                mixed = c ^ (b | ~d)
                index = (7 * i) % 16
            value = (a + mixed + CONSTANTS[i] + words[index]) & MASK
            shift = SHIFTS[4 * (i // 16) + i % 4]
            rotated = (value << shift) | (value >> (32 - shift))
            a, b, c, d = d, (b + rotated) & MASK, b, c
        state = tuple((x + y) & MASK for x, y in zip(state, (a, b, c, d)))
    return struct.pack("<4I", *state).hex()

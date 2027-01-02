def tlv(tag: str, value: str) -> str:
    length = len(value.encode("utf-8"))
    if len(tag) != 2 or not tag.isdigit() or not 1 <= length <= 99:
        raise ValueError("Invalid KHQR tag or length")
    return f"{tag}{length:02d}{value}"


def crc(text: str) -> str:
    # CRC-16/CCITT-FALSE includes the checksum tag and its length.
    remainder = 0xFFFF
    for byte in (text + "6304").encode("utf-8"):
        remainder ^= byte << 8
        for _ in range(8):
            if remainder & 0x8000:
                remainder = (remainder << 1) ^ 0x1021
            else:
                remainder <<= 1
            remainder &= 0xFFFF
    return f"{remainder:04X}"



# 54 04 0.50
# │  │  └── value: the amount
# │  └───── length: 4 characters
# └──────── tag: 54 means amount
from decimal import Decimal
from io import BytesIO
from pathlib import Path
import time
from uuid import uuid4

import qrcode

from khqr.md5 import md5 as md5
from khqr.tlv import crc, tlv

CURRENCY = {"USD": "840", "KHR": "116"}
MERCHANT_NAME = "Ratanak Online Shop"


def generate(account_id: str, currency: str, amount: Decimal,
             bill_number: str | None = None, *, created_ms: int | None = None) -> str:
    currency = currency.upper()
    amount = Decimal(str(amount))
    if currency not in CURRENCY or not amount.is_finite() or amount <= 0:
        raise ValueError("Invalid currency or amount")
    formatted = format(amount, ".0f" if currency == "KHR" else ".2f")
    if Decimal(formatted) != amount or len(formatted) > 13:
        raise ValueError("Invalid amount precision or length")
    if not account_id.isascii() or len(account_id) > 32 or account_id.count("@") != 1:
        raise ValueError("Invalid Bakong account")
    bill_number = bill_number or uuid4().hex[:25]
    if not bill_number.isascii() or len(bill_number) > 25:
        raise ValueError("Invalid bill number")
    if created_ms is None:
        created_ms = time.time_ns() // 1_000_000
    timestamps = tlv("00", str(created_ms)) + tlv("01", str(created_ms + 300_000))
    text = (
        tlv("00", "01")
        + tlv("01", "12")
        + tlv("29", tlv("00", account_id))
        + tlv("52", "5987")
        + tlv("53", CURRENCY[currency])
        + tlv("54", formatted)
        + tlv("58", "KH")
        + tlv("59", MERCHANT_NAME)
        + tlv("60", "Phnom Penh")
        + tlv("62", tlv("01", bill_number))
        + tlv("99", timestamps)
    )
    return text + tlv("63", crc(text))


def png_bytes(qr: str) -> bytes:
    buffer = BytesIO()
    qrcode.make(qr).save(buffer, format="PNG")
    return buffer.getvalue()


def to_png(qr: str):
    Path("qr.png").write_bytes(png_bytes(qr))

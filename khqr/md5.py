"""MD5 for Bakong's KHQR lookup identifier."""
import hashlib


def md5(qr: str) -> str:
    return hashlib.md5(qr.encode()).hexdigest()

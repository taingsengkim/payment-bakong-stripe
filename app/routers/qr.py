from fastapi import Response

from khqr.generate import png_bytes

PNG_RESPONSE = {200: {"content": {"image/png": {}}}}


def qr_image(qr: str, digest: str) -> Response:
    return Response(
        png_bytes(qr),
        media_type="image/png",
        headers={
            "Content-Disposition": f'inline; filename="{digest}.png"',
            "X-KHQR-MD5": digest,
            "Cache-Control": "no-store",
        },
    )

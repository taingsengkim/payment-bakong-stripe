from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.dependencies import Bakong
from app.routers.qr import PNG_RESPONSE, qr_image
from app.schemas.bakong import TransactionResult
from app.schemas.payments import PaymentQr
from khqr.generate import generate, md5

router = APIRouter(tags=["Bakong"])


@router.post("/generate-qr", response_class=Response, responses=PNG_RESPONSE,
             summary="Generate a standalone KHQR image")
def generate_qr(payment_qr: PaymentQr) -> Response:
    """Read the X-KHQR-MD5 header for the transaction lookup. This preview creates no order."""
    qr = generate(**payment_qr.model_dump())
    return qr_image(qr, md5(qr))


@router.get("/check-md5", summary="Look up a transaction by KHQR MD5")
async def check_md5(
    md5: Annotated[str, Query(pattern=r"^[a-fA-F0-9]{32}$")], client: Bakong
) -> TransactionResult:
    return await client.check_transaction_by_md5(md5.lower())

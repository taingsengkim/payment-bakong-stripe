from fastapi import APIRouter

from app.dependencies import Bakong
from app.schemas.bakong import (
    AccountRequest, AccountResult, BatchResult, DeeplinkRequest, DeeplinkResult,
    ExternalRequest, HashList, HashRequest, InstructionRequest, Md5List, Md5Request,
    ShortHashRequest, TransactionResult,
)
from app.schemas.common import Message

router = APIRouter(prefix="/api/bakong", tags=["Bakong diagnostics"])


@router.post("/renew_token", summary="1. Renew the server token")
async def renew_token(client: Bakong) -> Message:
    """Uses the registered email from the server configuration. The token stays on the server."""
    await client.renew_token()
    return Message(message="Bakong token renewed.")


@router.post("/generate_deeplink_by_qr", summary="2. Generate a bank app link")
async def generate_deeplink_by_qr(body: DeeplinkRequest, client: Bakong) -> DeeplinkResult:
    """Use the KHQR text. The sourceInfo object is optional."""
    source = body.sourceInfo.model_dump(mode="json") if body.sourceInfo else None
    return await client.generate_deeplink_by_qr(body.qr, source)


@router.post("/check_transaction_by_md5", summary="3. Look up a KHQR by MD5")
async def check_transaction_by_md5(body: Md5Request, client: Bakong) -> TransactionResult:
    """Use the X-KHQR-MD5 header from a generated QR. This lookup does not update a payment."""
    return await client.check_transaction_by_md5(body.md5)


@router.post("/check_transaction_by_hash", summary="4. Look up a full transaction hash")
async def check_transaction_by_hash(body: HashRequest, client: Bakong) -> TransactionResult:
    return await client.check_transaction_by_hash(body.hash)


@router.post("/check_transaction_by_short_hash", summary="5. Look up a short hash and amount")
async def check_transaction_by_short_hash(body: ShortHashRequest, client: Bakong) -> TransactionResult:
    return await client.check_transaction_by_short_hash(body.hash, body.amount, body.currency)


@router.post("/check_bakong_account", summary="6. Check a Bakong account")
async def check_bakong_account(body: AccountRequest, client: Bakong) -> AccountResult:
    """A responseCode of 0 means the account exists."""
    return await client.check_bakong_account(body.accountId)


@router.post("/check_transaction_by_instruction_ref", summary="7. Look up an instruction reference")
async def check_transaction_by_instruction_ref(
    body: InstructionRequest, client: Bakong
) -> TransactionResult:
    return await client.check_transaction_by_instruction_ref(body.instructionRef)


@router.post("/check_transaction_by_external_ref", summary="8. Look up an external reference")
async def check_transaction_by_external_ref(body: ExternalRequest, client: Bakong) -> TransactionResult:
    return await client.check_transaction_by_external_ref(body.externalRef)


@router.post("/check_transaction_by_md5_list", summary="9. Check up to 50 KHQR MD5 values")
async def check_transaction_by_md5_list(body: Md5List, client: Bakong) -> BatchResult:
    """Send a JSON array of 32-character MD5 strings."""
    return await client.check_transaction_by_md5_list(body)


@router.post("/check_transaction_by_hash_list", summary="10. Check up to 50 full hashes")
async def check_transaction_by_hash_list(body: HashList, client: Bakong) -> BatchResult:
    """Send a JSON array of 64-character transaction hashes."""
    return await client.check_transaction_by_hash_list(body)

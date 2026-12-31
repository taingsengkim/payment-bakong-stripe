from time import time_ns
from uuid import uuid4

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.bakong import BakongClient
from app.clients.orders import OrderClient
from app.models.payments import Payment
from app.schemas.bakong import Transaction
from app.schemas.orders import OrderTotal
from app.schemas.payments import CreatePayment, PaymentQr
from khqr.generate import generate, md5


async def active_payment(session: AsyncSession, order_id: str, *, lock=False) -> Payment | None:
    query = select(Payment).where(
        Payment.order_id == order_id, Payment.status.in_(["PENDING", "PAID"])
    )
    if lock:
        query = query.with_for_update()
    return await session.scalar(query)


async def start_payment(
    session: AsyncSession, account_id: str, order: CreatePayment, total: OrderTotal
) -> Payment:
    if total.orderStatus != "PENDING":
        raise HTTPException(409, "Order is not awaiting payment.")
    try:
        qr_request = PaymentQr(
            account_id=account_id, amount=total.price, currency=total.currency
        )
    except ValidationError:
        raise HTTPException(502, "Invalid merchant account or order total.") from None
    payment = create_payment(order, qr_request)
    session.add(payment)
    await session.commit()
    return payment


async def get_payment(session: AsyncSession, payment_id: str, *, lock: bool = False) -> Payment:
    payment = await session.get(Payment, payment_id, with_for_update=lock, populate_existing=lock)
    if not payment:
        raise HTTPException(404, "Payment not found.")
    return payment


async def refresh_payment(
    session: AsyncSession, client: BakongClient, payment_id: str, orders: OrderClient
) -> Payment:
    payment = await get_payment(session, payment_id, lock=True)
    if payment.method == "BAKONG":
        was_pending = payment.status == "PENDING"
        try:
            await check_pending(client, payment)
            if was_pending and payment.status == "PAID":
                await orders.mark_paid(payment)
        except HTTPException:
            # Keep last_check_ms so failed attempts also wait before using the daily quota again.
            if was_pending:
                payment.status = "PENDING"
                payment.transaction_reference = None
            await session.commit()
            raise
        await session.commit()
    return payment


def create_payment(order: CreatePayment, qr_request: PaymentQr) -> Payment:
    payment_id = uuid4().hex
    created_ms = time_ns() // 1_000_000
    qr = generate(qr_request.account_id, qr_request.currency, qr_request.amount,
                  payment_id[:25], created_ms=created_ms)
    return Payment(
        id=payment_id, order_id=order.order_id, method=order.method,
        amount=qr_request.amount, currency=qr_request.currency,
        account_id=qr_request.account_id, status="PENDING", qr=qr,
        md5=md5(qr), expires_ms=created_ms + 300_000,
    )


def verify(payment: Payment, transaction: Transaction):
    if (transaction.toAccountId != payment.account_id
            or transaction.currency != payment.currency
            or transaction.amount != payment.amount):
        payment.status = "FAILED"
        return
    payment.transaction_reference = transaction.hash
    payment.status = "PAID"


def should_check(payment: Payment, now: int) -> bool:
    # The first lookup after expiry must run even if a recent check found nothing.
    final_check_due = payment.last_check_ms < payment.expires_ms <= now
    return payment.method == "BAKONG" and payment.status == "PENDING" and (
        final_check_due or now - payment.last_check_ms >= 60_000
    )


async def check_pending(client: BakongClient, payment: Payment):
    now = time_ns() // 1_000_000
    if not should_check(payment, now):
        return
    payment.last_check_ms = now
    result = await client.check_transaction_by_md5(payment.md5)
    if result.responseCode == 0 and isinstance(result.data, Transaction):
        verify(payment, result.data)
    elif result.errorCode == 1:
        if now >= payment.expires_ms:
            payment.status = "EXPIRED"
    elif result.errorCode == 3:
        payment.status = "FAILED"
    else:
        raise HTTPException(502, "Bakong could not confirm the transaction.")


async def check_batch(session: AsyncSession, client: BakongClient, ids: list[str], orders: OrderClient) -> list[Payment]:
    query = select(Payment).where(Payment.id.in_(ids)).order_by(Payment.id).with_for_update()
    payments = list(await session.scalars(query))
    if len(payments) != len(set(ids)):
        raise HTTPException(404, "Payment not found.")
    if any(p.method != "BAKONG" for p in payments):
        raise HTTPException(409, "Batch checks require Bakong payments.")
    now = time_ns() // 1_000_000
    pending = {p.md5: p for p in payments if should_check(p, now)}
    if not pending:
        return payments
    for payment in pending.values():
        payment.last_check_ms = now
    try:
        result = await client.check_transaction_by_md5_list(list(pending))
    except HTTPException:
        await session.commit()
        raise
    if result.responseCode != 0 or not isinstance(result.data, list):
        raise HTTPException(502, "Bakong batch lookup failed.")
    verified = []
    for item in result.data:
        payment = pending.pop(item.md5.lower(), None) if item.md5 else None
        if payment is None:
            raise HTTPException(502, "Unexpected MD5 in Bakong response.")
        if item.status == "SUCCESS" and item.data:
            verify(payment, item.data)
            if payment.status == "PAID":
                verified.append(payment)
        elif item.status == "NOT_FOUND":
            if now >= payment.expires_ms:
                payment.status = "EXPIRED"
        elif item.status == "FAILED":
            payment.status = "FAILED"
        else:
            raise HTTPException(502, "Invalid Bakong batch response.")
    if pending:
        raise HTTPException(502, "Incomplete Bakong batch response.")
    for payment in verified:
        await orders.mark_paid(payment)
    await session.commit()
    return payments

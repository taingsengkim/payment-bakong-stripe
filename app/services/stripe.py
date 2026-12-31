from time import time_ns
from uuid import uuid4

import stripe
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.stripe import CHECKOUT_EVENTS, StripeClient, usd_cents
from app.models.payments import Payment
from app.schemas.orders import OrderTotal
from app.schemas.payments import CreatePayment, StartedPayment
from app.schemas.stripe import StripeCheckout, SessionSummary
from app.services.payments import get_payment, active_payment, start_payment as start_bakong
from app.clients.orders import OrderClient


async def create_order_payment(
    session: AsyncSession, orders: OrderClient, client: StripeClient,
    account_id: str, order: CreatePayment,
) -> tuple[StartedPayment, bool]:
    total = await orders.get_total(order.order_id)
    active = await active_payment(session, order.order_id, lock=True)
    if total.orderStatus != "PENDING" or (active and active.status == "PAID"):
        raise HTTPException(409, "Order is not awaiting payment.")
    if order.method == "STRIPE":
        return await start_checkout(session, client, order, total, active), active is not None
    if active:
        raise HTTPException(409, "This order already has an active payment.")
    payment = await start_bakong(session, account_id, order, total)
    return StartedPayment.model_validate(payment), False


async def start_checkout(
    session: AsyncSession, client: StripeClient, order: CreatePayment,
    total: OrderTotal, active: Payment | None,
) -> StartedPayment:
    client.require_ready()
    if total.currency.upper() != "USD":
        raise HTTPException(422, "Use Bakong for KHR orders. Stripe checkout supports USD.")
    usd_cents(total.price)
    if active:
        if (active.method != "STRIPE" or active.status != "PENDING"
                or active.ui_mode != order.ui_mode or active.amount != total.price):
            raise HTTPException(409, "This order already has an active payment.")
        payment = active
    else:
        # Reserve the order first. A retry after a timeout reuses this payment's idempotency key.
        payment = Payment(
            id=uuid4().hex, order_id=order.order_id, method="STRIPE", ui_mode=order.ui_mode,
            amount=total.price, currency="USD", status="PENDING",
            expires_ms=time_ns() // 1_000_000 + 86_400_000,
        )
        session.add(payment)
        await session.commit()
        payment = await get_payment(session, payment.id, lock=True)
    if payment.stripe_session_id:
        checkout = await client.retrieve_checkout(payment.stripe_session_id)
        if checkout.status != "open":
            raise HTTPException(409, "This checkout is closed. Check the payment status.")
    else:
        checkout = await client.create_checkout(payment)
        payment.stripe_session_id = checkout.id
        payment.expires_ms = checkout.expires_at * 1000
    if not checkout.client_secret:
        raise HTTPException(502, "Stripe did not return the Checkout Session client secret.")
    await session.commit()
    response = StartedPayment.model_validate(payment)
    response.stripe_session_id = checkout.id
    response.client_secret = checkout.client_secret
    return response


async def cancel_checkout(session: AsyncSession, client: StripeClient, payment_id: str) -> Payment:
    payment = await get_payment(session, payment_id, lock=True)
    if payment.method != "STRIPE" or payment.status != "PENDING" or not payment.stripe_session_id:
        raise HTTPException(409, "Only an open Stripe checkout can be cancelled.")
    await client.expire_checkout(payment.stripe_session_id)
    payment.status = "CANCELLED"
    await session.commit()
    return payment


async def handle_webhook(session: AsyncSession, event: stripe.Event, orders: OrderClient) -> None:
    if event.type not in CHECKOUT_EVENTS:
        return
    data = event.to_dict().get("data", {}).get("object", {})
    metadata = data.get("metadata") or {}
    if not metadata.get("payment_id"):
        # The same sandbox can also deliver events for other Stripe integrations.
        return
    try:
        checkout = StripeCheckout.model_validate(data)
    except ValidationError:
        raise HTTPException(400, "Invalid Stripe Checkout event.") from None
    payment = await get_payment(session, checkout.metadata.payment_id, lock=True)
    if (payment.method != "STRIPE" or payment.stripe_session_id != checkout.id
            or payment.order_id != checkout.metadata.order_id
            or payment.currency.lower() != checkout.currency
            or usd_cents(payment.amount) != checkout.amount_total):
        raise HTTPException(409, "Stripe checkout does not match the stored payment.")
    if payment.status != "PENDING":
        return
    if event.type == "checkout.session.expired":
        payment.status = "EXPIRED"
    elif event.type == "checkout.session.async_payment_failed":
        payment.status = "FAILED"
    elif checkout.payment_status == "paid":
        payment.status = "PAID"
        payment.transaction_reference = checkout.payment_intent or checkout.id
        await orders.mark_paid(payment)
    await session.commit()


def session_summary(checkout: stripe.checkout.Session) -> SessionSummary:
    data = checkout.to_dict()
    metadata = data.get("metadata") or {}
    return SessionSummary.model_validate({
        **data, "order_id": metadata.get("order_id"), "payment_id": metadata.get("payment_id")
    })

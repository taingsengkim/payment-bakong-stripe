from fastapi import APIRouter, Header, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from app.dependencies import Bakong, Config, Orders, Session, Stripe
from app.routers.qr import PNG_RESPONSE, qr_image
from app.schemas.payments import BatchRequest, CheckoutSummary, CreatePayment, PaymentResponse, StartedPayment
from app.schemas.stripe import WebhookReceipt
from app.services import payments, stripe

router = APIRouter(prefix="/api/payments", tags=["Payments"])


async def authorize_payment(session, orders, payment_id):
    payment = await payments.get_payment(session, payment_id)
    await orders.get_total(payment.order_id)
    return payment


@router.get("/checkout/{order_id}")
async def checkout_summary(
    order_id: str, session: Session, orders: Orders, client: Stripe
) -> CheckoutSummary:
    total = await orders.get_total(order_id)
    active = await payments.active_payment(session, order_id)
    if total.orderStatus != "PENDING" and not active:
        raise HTTPException(409, "Order is not awaiting payment.")
    return CheckoutSummary(
        order_id=order_id, amount=total.price, currency=total.currency.upper(),
        publishable_key=client.publishable_key if total.currency.upper() == "USD" else None,
        payment=PaymentResponse.model_validate(active) if active else None,
    )


@router.post("", status_code=201)
async def start_payment(
    order: CreatePayment, session: Session, orders: Orders, settings: Config,
    client: Stripe, response: Response,
) -> StartedPayment:
    response.headers["Cache-Control"] = "no-store"
    result, resumed = await stripe.create_order_payment(
        session, orders, client, settings.bakong_account_id, order
    )
    if resumed:
        response.status_code = 200
    return result


@router.post("/webhooks/stripe")
async def stripe_webhook(
    request: Request, session: Session, client: Stripe,
    stripe_signature: str = Header(default=""),
) -> WebhookReceipt:
    event = client.verify_webhook(await request.body(), stripe_signature)
    await stripe.handle_webhook(session, event, request.app.state.orders)
    return WebhookReceipt()


@router.post("/{payment_id}/cancel")
async def cancel_payment(payment_id: str, session: Session, client: Stripe, orders: Orders) -> PaymentResponse:
    await authorize_payment(session, orders, payment_id)
    payment = await stripe.cancel_checkout(session, client, payment_id)
    return PaymentResponse.model_validate(payment)


@router.post("/check-batch")
async def batch_status(
    body: BatchRequest, session: Session, client: Bakong, orders: Orders
) -> list[PaymentResponse]:
    """Verify up to 50 payment IDs in one Bakong MD5 list request."""
    for payment_id in body.payment_ids:
        await authorize_payment(session, orders, payment_id)
    records = await payments.check_batch(session, client, body.payment_ids, orders)
    return [PaymentResponse.model_validate(record) for record in records]


@router.get("/{payment_id}")
async def payment_status(payment_id: str, session: Session, client: Bakong, orders: Orders) -> PaymentResponse:
    """Verify Bakong by MD5 or return the latest Stripe webhook status."""
    await authorize_payment(session, orders, payment_id)
    payment = await payments.refresh_payment(session, client, payment_id, orders)
    return PaymentResponse.model_validate(payment)


@router.get("/{payment_id}/qr", response_class=Response, responses=PNG_RESPONSE)
async def payment_qr(payment_id: str, session: Session, orders: Orders) -> Response:
    payment = await authorize_payment(session, orders, payment_id)
    if payment.method != "BAKONG":
        raise HTTPException(409, "Only Bakong payments have a QR image.")
    return await run_in_threadpool(qr_image, payment.qr, payment.md5)

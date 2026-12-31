from contextlib import contextmanager
from decimal import Decimal
from urllib.parse import urlencode

import stripe
from fastapi import HTTPException

from app.config import Settings
from app.models.payments import Payment

API_VERSION = "2026-03-25.dahlia"
CHECKOUT_EVENTS = {
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "checkout.session.expired",
}


def usd_cents(amount: Decimal) -> int:
    cents = amount * 100
    if not cents.is_finite() or cents != cents.to_integral_value() or not 50 <= cents <= 99999999:
        raise HTTPException(422, "Stripe requires a valid USD amount from $0.50 to $999,999.99.")
    return int(cents)


class StripeClient:
    def __init__(self, settings: Settings):
        self.settings = settings
        key = settings.stripe_secret_key.get_secret_value()
        self.sdk = (
            stripe.StripeClient(key, stripe_version=API_VERSION, max_network_retries=1)
            if key.startswith(("sk_test_", "rk_test_")) else None
        )

    @property
    def publishable_key(self) -> str | None:
        key = self.settings.stripe_publishable_key
        if self.sdk and key.startswith("pk_test_") and self.settings.stripe_webhook_secret.get_secret_value().startswith("whsec_"):
            return key
        return None

    def require_ready(self) -> None:
        if not self.publishable_key:
            raise HTTPException(503, "Configure the Stripe test keys and webhook signing secret.")

    @contextmanager
    def sandbox(self):
        self.require_ready()
        try:
            yield self.sdk.v1
        except stripe.InvalidRequestError as exc:
            if exc.code == "resource_missing":
                raise HTTPException(404, "Stripe resource not found.") from None
            raise HTTPException(400, "Invalid Stripe request.") from None
        except (stripe.AuthenticationError, stripe.PermissionError):
            raise HTTPException(503, "Check the Stripe sandbox key and its permissions.") from None
        except stripe.RateLimitError:
            raise HTTPException(429, "Stripe request limit reached.") from None
        except stripe.StripeError:
            raise HTTPException(502, "Stripe could not complete the request.") from None

    async def create_checkout(self, payment: Payment) -> stripe.checkout.Session:
        self.require_ready()
        metadata = {"payment_id": payment.id, "order_id": payment.order_id}
        query = urlencode(metadata)
        return_url = f"{self.settings.checkout_url}?{query}"
        params = {
            "mode": "payment",
            "ui_mode": payment.ui_mode,
            "return_url": return_url,
            "client_reference_id": payment.id,
            "metadata": metadata,
            "adaptive_pricing": {"enabled": False},
            "line_items": [{
                "quantity": 1,
                "price_data": {
                    "currency": "usd",
                    "unit_amount": usd_cents(payment.amount),
                    "product_data": {"name": f"Order {payment.order_id}"},
                },
            }],
        }
        try:
            return await self.sdk.v1.checkout.sessions.create_async(
                params=params, options={"idempotency_key": payment.id}
            )
        except stripe.InvalidRequestError:
            raise HTTPException(422, "Stripe rejected the checkout parameters.") from None
        except (stripe.AuthenticationError, stripe.PermissionError):
            raise HTTPException(503, "Check the Stripe sandbox key and its permissions.") from None
        except stripe.StripeError:
            raise HTTPException(502, "Stripe could not create the Checkout Session.") from None

    async def retrieve_checkout(self, session_id: str) -> stripe.checkout.Session:
        with self.sandbox() as api:
            return await api.checkout.sessions.retrieve_async(session_id)

    async def expire_checkout(self, session_id: str) -> None:
        self.require_ready()
        try:
            session = await self.sdk.v1.checkout.sessions.expire_async(session_id)
        except stripe.InvalidRequestError:
            raise HTTPException(409, "This Stripe session can no longer be cancelled.") from None
        except stripe.StripeError:
            raise HTTPException(502, "Stripe could not cancel the session.") from None
        if session.status != "expired":
            raise HTTPException(409, "Stripe has not confirmed cancellation.")

    def verify_webhook(self, body: bytes, signature: str) -> stripe.Event:
        secret = self.settings.stripe_webhook_secret.get_secret_value()
        if not secret.startswith("whsec_"):
            raise HTTPException(503, "Configure STRIPE_WEBHOOK_SECRET.")
        try:
            event = stripe.Webhook.construct_event(body, signature, secret)
        except (ValueError, stripe.SignatureVerificationError):
            raise HTTPException(400, "Invalid Stripe webhook or signature.") from None
        if event.to_dict().get("livemode") is not False:
            raise HTTPException(400, "Expected a Stripe test event.")
        return event

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query, Response

from app.dependencies import Config, Orders, Session, Stripe
from app.services.stripe import create_order_payment
from app.schemas.payments import CreatePayment, StartedPayment
from app.schemas.stripe import (
    Card, CheckoutRequest, Customer, Intent, LineItem, Page, Price,
    Product, Refund, SessionSummary, SetupIntent,
)
from app.services.stripe import session_summary

router = APIRouter(prefix="/stripe", tags=["Stripe sandbox"])
SessionId = Annotated[str, Path(pattern=r"^cs_test_[A-Za-z0-9_]+$")]
IntentId = Annotated[str, Path(pattern=r"^pi_[A-Za-z0-9]+$")]
CustomerId = Annotated[str, Path(pattern=r"^cus_[A-Za-z0-9]+$")]
Limit = Annotated[int, Query(ge=1, le=100)]


def pagination(limit: int, starting_after: str | None) -> dict:
    params = {"limit": limit}
    if starting_after:
        params["starting_after"] = starting_after
    return params


@router.post("/checkout-sessions", status_code=201)
async def create_checkout_session(
    body: CheckoutRequest, session: Session, orders: Orders, settings: Config,
    client: Stripe, response: Response,
) -> StartedPayment:
    """Create or resume the order's Checkout Session using the server-side total."""
    payment = CreatePayment(order_id=body.order_id, method="STRIPE", ui_mode=body.ui_mode)
    response.headers["Cache-Control"] = "no-store"
    result, resumed = await create_order_payment(
        session, orders, client, settings.bakong_account_id, payment
    )
    if resumed:
        response.status_code = 200
    return result


@router.get("/checkout-sessions")
async def list_checkout_sessions(
    client: Stripe, limit: Limit = 10, starting_after: str | None = None,
) -> Page[SessionSummary]:
    with client.sandbox() as api:
        result = await api.checkout.sessions.list_async(pagination(limit, starting_after))
    return Page(data=[session_summary(item) for item in result.data], has_more=result.has_more)


@router.get("/checkout-sessions/{session_id}")
async def get_checkout_session(session_id: SessionId, client: Stripe) -> SessionSummary:
    """Retrieve a Stripe session by its cs_test_ ID without exposing its client secret."""
    return session_summary(await client.retrieve_checkout(session_id))


@router.get("/checkout-sessions/{session_id}/line-items")
async def list_line_items(
    session_id: SessionId, client: Stripe, limit: Limit = 10, starting_after: str | None = None,
) -> Page[LineItem]:
    with client.sandbox() as api:
        result = await api.checkout.sessions.line_items.list_async(
            session_id, pagination(limit, starting_after)
        )
    return Page[LineItem].model_validate(result.to_dict())


@router.get("/payment-intents")
async def list_payment_intents(
    client: Stripe, limit: Limit = 10, starting_after: str | None = None,
    customer_id: str | None = None,
) -> Page[Intent]:
    params = pagination(limit, starting_after)
    if customer_id:
        params["customer"] = customer_id
    with client.sandbox() as api:
        result = await api.payment_intents.list_async(params)
    return Page[Intent].model_validate(result.to_dict())


@router.get("/payment-intents/{payment_intent_id}")
async def get_payment_intent(payment_intent_id: IntentId, client: Stripe) -> Intent:
    with client.sandbox() as api:
        result = await api.payment_intents.retrieve_async(payment_intent_id)
    return Intent.model_validate(result.to_dict())


@router.get("/payment-intents/{payment_intent_id}/refunds")
async def list_payment_refunds(
    payment_intent_id: IntentId, client: Stripe, limit: Limit = 10,
    starting_after: str | None = None,
) -> Page[Refund]:
    params = pagination(limit, starting_after)
    params["payment_intent"] = payment_intent_id
    with client.sandbox() as api:
        result = await api.refunds.list_async(params)
    return Page[Refund].model_validate(result.to_dict())


@router.get("/customers/{customer_id}")
async def get_customer(customer_id: CustomerId, client: Stripe) -> Customer:
    with client.sandbox() as api:
        result = await api.customers.retrieve_async(customer_id)
    data = result.to_dict()
    if data.get("deleted"):
        raise HTTPException(404, "Stripe customer was deleted.")
    return Customer.model_validate(data)


@router.get("/customers/{customer_id}/payment-methods")
async def list_customer_payment_methods(
    customer_id: CustomerId, client: Stripe, limit: Limit = 10, starting_after: str | None = None,
) -> Page[Card]:
    params = pagination(limit, starting_after)
    params.update(customer=customer_id, type="card")
    with client.sandbox() as api:
        result = await api.payment_methods.list_async(params)
    return Page(data=[Card(id=item.id, brand=item.card.brand, last4=item.card.last4)
                     for item in result.data], has_more=result.has_more)


@router.get("/products")
async def list_products(
    client: Stripe, limit: Limit = 10, starting_after: str | None = None,
) -> Page[Product]:
    with client.sandbox() as api:
        result = await api.products.list_async(pagination(limit, starting_after))
    return Page[Product].model_validate(result.to_dict())


@router.get("/prices")
async def list_prices(
    client: Stripe, limit: Limit = 10, starting_after: str | None = None,
) -> Page[Price]:
    with client.sandbox() as api:
        result = await api.prices.list_async(pagination(limit, starting_after))
    return Page[Price].model_validate(result.to_dict())


@router.get("/setup-intents/{setup_intent_id}")
async def get_setup_intent(
    setup_intent_id: Annotated[str, Path(pattern=r"^seti_[A-Za-z0-9]+$")], client: Stripe
) -> SetupIntent:
    with client.sandbox() as api:
        result = await api.setup_intents.retrieve_async(setup_intent_id)
    return SetupIntent.model_validate(result.to_dict())

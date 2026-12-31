from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.payments import StripeMode


class CheckoutMetadata(BaseModel):
    payment_id: str = Field(min_length=1)
    order_id: str = Field(min_length=1)


class StripeCheckout(BaseModel):
    id: str = Field(min_length=1)
    metadata: CheckoutMetadata
    currency: str
    amount_total: int
    payment_status: Literal["paid", "unpaid", "no_payment_required"]
    payment_intent: str | None = None
    livemode: Literal[False] = False


class WebhookReceipt(BaseModel):
    received: bool = True


class CheckoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")
    ui_mode: StripeMode = "elements"


class SessionSummary(BaseModel):
    id: str
    status: str | None = None
    payment_status: str
    ui_mode: str | None = None
    amount_total: int | None = None
    currency: str | None = None
    payment_intent: str | None = None
    created: int
    expires_at: int
    order_id: str | None = None
    payment_id: str | None = None


class Page[T](BaseModel):
    data: list[T]
    has_more: bool


class LineItem(BaseModel):
    id: str
    description: str | None = None
    quantity: int | None = None
    amount_total: int
    currency: str


class Intent(BaseModel):
    id: str
    amount: int
    amount_received: int
    currency: str
    status: str
    customer: str | None = None
    created: int


class Refund(BaseModel):
    id: str
    payment_intent: str | None = None
    amount: int
    currency: str
    status: str | None = None
    created: int


class Customer(BaseModel):
    id: str
    name: str | None = None
    email: str | None = None


class Card(BaseModel):
    id: str
    brand: str
    last4: str


class Product(BaseModel):
    id: str
    name: str
    active: bool
    default_price: str | None = None


class SetupIntent(BaseModel):
    id: str
    status: str
    customer: str | None = None


class Price(BaseModel):
    id: str
    product: str
    currency: str
    unit_amount: int | None = None
    active: bool

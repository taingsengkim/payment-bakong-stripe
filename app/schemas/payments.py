from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator, model_validator

from khqr.generate import MERCHANT_NAME


class PaymentQr(BaseModel):
    account_id: str = Field(pattern=r"^[A-Za-z0-9_.-]+@[A-Za-z0-9_.-]+$", max_length=32)
    currency: Literal["USD", "KHR"]
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    bill_number: str | None = Field(default=None, pattern=r"^[a-zA-Z0-9_-]{1,25}$")

    @field_validator("currency", mode="before")
    @classmethod
    def normalize_currency(cls, value):
        return value.upper() if isinstance(value, str) else value

    @model_validator(mode="after")
    def validate_amount(self):
        if self.currency == "KHR" and self.amount != self.amount.to_integral_value():
            raise ValueError("KHR requires a whole number.")
        if self.currency == "USD" and self.amount >= 10**10:
            raise ValueError("USD amount is too large.")
        return self


StripeMode = Literal["embedded_page", "form", "elements"]


class CreatePayment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")
    method: Literal["BAKONG", "STRIPE"] = "BAKONG"
    ui_mode: StripeMode | None = None

    @model_validator(mode="after")
    def validate_method(self):
        if self.method == "STRIPE":
            self.ui_mode = self.ui_mode or "elements"
        elif self.ui_mode is not None:
            raise ValueError("ui_mode is only available for Stripe.")
        return self


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    order_id: str
    method: str
    amount: Decimal
    currency: str
    status: str
    md5: str | None
    ui_mode: StripeMode | None = None
    expires_ms: int
    transaction_reference: str | None

    @computed_field
    @property
    def merchant_name(self) -> str | None:
        """Receiver name encoded in the KHQR, for display next to the image."""
        return MERCHANT_NAME if self.method == "BAKONG" else None


class StartedPayment(PaymentResponse):
    stripe_session_id: str | None = None
    client_secret: str | None = None


class CheckoutSummary(BaseModel):
    order_id: str
    amount: Decimal
    currency: str
    publishable_key: str | None
    payment: PaymentResponse | None


class BatchRequest(BaseModel):
    payment_ids: list[str] = Field(min_length=1, max_length=50)

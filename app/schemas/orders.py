from decimal import Decimal

from pydantic import BaseModel


class OrderTotal(BaseModel):
    price: Decimal
    currency: str
    orderStatus: str

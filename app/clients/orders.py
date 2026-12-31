import re

import httpx
from fastapi import HTTPException

from app.schemas.orders import OrderTotal


class OrderClient:
    def __init__(self, http: httpx.AsyncClient, *, demo: bool = False, token: str = "", secret: str = ""):
        self.http = http
        self.demo = demo
        self.token = token
        self.secret = secret

    def is_demo(self, order_id: str) -> bool:
        return self.demo and bool(re.fullmatch(r"demo-order(?:-[A-Za-z0-9_-]+)?", order_id))

    async def mark_paid(self, payment):
        if self.is_demo(payment.order_id):
            return
        if not self.secret:
            raise HTTPException(503, "Order confirmation is not configured.")
        try:
            response = await self.http.post(
                f"/internal/orders/{payment.order_id}/paid",
                headers={"X-Payment-Secret": self.secret},
                json={"paymentId": payment.id, "amount": str(payment.amount), "currency": payment.currency},
            )
            response.raise_for_status()
        except httpx.HTTPError:
            raise HTTPException(502, "Order Service could not confirm payment.") from None

    async def get_total(self, order_id: str) -> OrderTotal:
        if self.is_demo(order_id):
            return OrderTotal(price="12.50", currency="USD", orderStatus="PENDING")
        if not self.token:
            raise HTTPException(401, "Sign in to access this order.")
        try:
            response = await self.http.get(
                f"/api/orders/{order_id}", headers={"Authorization": f"Bearer {self.token}"}
            )
            if response.status_code in (401, 403):
                raise HTTPException(response.status_code, "Order access denied.")
            if response.status_code == 404:
                raise HTTPException(404, "Order not found.")
            response.raise_for_status()
            return OrderTotal.model_validate_json(response.content)
        except httpx.TimeoutException:
            raise HTTPException(504, "Order Service timed out.") from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(502, "Could not retrieve the order total.") from None

import asyncio
from decimal import Decimal

import httpx
from fastapi import HTTPException

from app.clients.bakong_quota import BakongQuota
from app.config import Settings
from app.schemas.bakong import (
    AccountResult, BatchResult, DeeplinkResult, Result, TokenResult, TransactionResult,
)


class BakongClient:
    def __init__(self, settings: Settings, http: httpx.AsyncClient, quota: BakongQuota | None = None):
        self.http = http
        self.token = settings.bakong_access_token.get_secret_value()
        self.email = settings.bakong_email
        self.refresh_lock = asyncio.Lock()
        self.quota = quota or BakongQuota()

    async def _send(self, endpoint: str, body: dict | list, token: str | None) -> httpx.Response:
        await self.quota.reserve()
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        return await self.http.post(f"/v1/{endpoint}", json=body, headers=headers)

    async def _post[T: Result](
        self, endpoint: str, body: dict | list, result_type: type[T], *, authenticated: bool = True
    ) -> T:
        token = self.token if authenticated else None
        if authenticated and not token:
            raise HTTPException(503, "Configure BAKONG_ACCESS_TOKEN.")
        try:
            response = await self._send(endpoint, body, token)
            if authenticated and response.status_code == 401:
                async with self.refresh_lock:
                    if token == self.token:
                        await self._renew_token()
                response = await self._send(endpoint, body, self.token)
            if response.status_code == 401:
                raise HTTPException(502, "Bakong rejected the access token.")
            if response.status_code == 429:
                raise HTTPException(429, "Bakong request limit reached.")
            if response.status_code == 503:
                raise HTTPException(503, "Bakong is temporarily unavailable.")
            response.raise_for_status()
            return result_type.model_validate_json(response.content)
        except httpx.TimeoutException:
            raise HTTPException(504, "Bakong did not respond in time.") from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(502, "Bakong request failed.") from None

    async def renew_token(self) -> None:
        async with self.refresh_lock:
            await self._renew_token()

    async def _renew_token(self) -> None:
        if not self.email:
            raise HTTPException(503, "Configure BAKONG_EMAIL to renew the token.")
        result = await self._post(
            "renew_token", {"email": self.email}, TokenResult, authenticated=False
        )
        if result.responseCode != 0 or not result.data:
            raise HTTPException(502, "Bakong token renewal failed.")
        self.token = result.data.token.get_secret_value()

    async def generate_deeplink_by_qr(
        self, qr: str, source_info: dict | None = None
    ) -> DeeplinkResult:
        body = {"qr": qr}
        if source_info:
            body["sourceInfo"] = source_info
        return await self._post(
            "generate_deeplink_by_qr", body, DeeplinkResult, authenticated=False
        )

    async def check_transaction_by_md5(self, md5: str) -> TransactionResult:
        return await self._post("check_transaction_by_md5", {"md5": md5}, TransactionResult)

    async def check_transaction_by_hash(self, transaction_hash: str) -> TransactionResult:
        return await self._post(
            "check_transaction_by_hash", {"hash": transaction_hash}, TransactionResult
        )

    async def check_transaction_by_short_hash(
        self, short_hash: str, amount: Decimal, currency: str
    ) -> TransactionResult:
        body = {"hash": short_hash, "amount": float(amount), "currency": currency}
        return await self._post("check_transaction_by_short_hash", body, TransactionResult)

    async def check_bakong_account(self, account_id: str) -> AccountResult:
        return await self._post("check_bakong_account", {"accountId": account_id}, AccountResult)

    async def check_transaction_by_instruction_ref(self, reference: str) -> TransactionResult:
        return await self._post(
            "check_transaction_by_instruction_ref", {"instructionRef": reference}, TransactionResult
        )

    async def check_transaction_by_external_ref(self, reference: str) -> TransactionResult:
        return await self._post(
            "check_transaction_by_external_ref", {"externalRef": reference}, TransactionResult
        )

    async def check_transaction_by_md5_list(self, values: list[str]) -> BatchResult:
        if not 1 <= len(values) <= 50:
            raise ValueError("Expected 1 to 50 MD5 values.")
        return await self._post("check_transaction_by_md5_list", values, BatchResult)

    async def check_transaction_by_hash_list(self, values: list[str]) -> BatchResult:
        if not 1 <= len(values) <= 50:
            raise ValueError("Expected 1 to 50 hashes.")
        return await self._post("check_transaction_by_hash_list", values, BatchResult)

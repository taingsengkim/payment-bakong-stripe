from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, Field, HttpUrl, SecretStr, StringConstraints, model_validator


Md5 = Annotated[str, StringConstraints(pattern=r"^[0-9a-fA-F]{32}$", to_lower=True)]
FullHash = Annotated[str, StringConstraints(pattern=r"^[0-9a-fA-F]{64}$", to_lower=True)]
ShortHash = Annotated[str, StringConstraints(pattern=r"^[0-9a-fA-F]{8}$", to_lower=True)]
Reference = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=35)]
Md5List = Annotated[list[Md5], Field(min_length=1, max_length=50)]
HashList = Annotated[list[FullHash], Field(min_length=1, max_length=50)]


class Md5Request(BaseModel):
    md5: Md5


class HashRequest(BaseModel):
    hash: FullHash


class ShortHashRequest(BaseModel):
    hash: ShortHash
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    currency: Literal["USD", "KHR"]

    @model_validator(mode="after")
    def check_currency(self):
        if self.currency == "KHR" and self.amount != self.amount.to_integral_value():
            raise ValueError("KHR requires a whole number.")
        return self


class AccountRequest(BaseModel):
    accountId: str = Field(pattern=r"^[A-Za-z0-9_.-]+@[A-Za-z0-9_.-]+$", max_length=32)


class InstructionRequest(BaseModel):
    instructionRef: Reference


class ExternalRequest(BaseModel):
    externalRef: Reference


class SourceInfo(BaseModel):
    appIconUrl: HttpUrl
    appName: str = Field(min_length=1)
    appDeepLinkCallback: str = Field(min_length=1)


class DeeplinkRequest(BaseModel):
    qr: str = Field(min_length=1, max_length=1024)
    sourceInfo: SourceInfo | None = None


class TransactionDetails(BaseModel):
    toAccountId: str = Field(min_length=1)
    currency: str
    amount: Decimal
    fromAccountId: str | None = None
    description: str | None = None
    createdDateMs: Decimal | None = None
    acknowledgedDateMs: Decimal | None = None
    trackingStatus: str | None = None
    receiverBank: str | None = None
    receiverBankAccount: str | None = None


class Transaction(TransactionDetails):
    hash: str = Field(min_length=1, max_length=255)


class BatchItem(BaseModel):
    md5: str | None = None
    hash: str | None = None
    status: Literal["SUCCESS", "NOT_FOUND", "FAILED", "STATIC_QR"]
    message: str | None = None
    data: Transaction | None = None

    @model_validator(mode="before")
    @classmethod
    def include_outer_hash(cls, value):
        # The full-hash list response puts the hash on the item, not its data.
        if isinstance(value, dict) and value.get("hash") and isinstance(value.get("data"), dict):
            data = value["data"]
            if "hash" not in data:
                return {**value, "data": {**data, "hash": value["hash"]}}
        return value

    @model_validator(mode="after")
    def check_success(self):
        if self.status == "SUCCESS" and not self.data:
            raise ValueError("Missing transaction in successful batch item.")
        return self


class Result(BaseModel):
    responseCode: Literal[0, 1]
    responseMessage: str
    errorCode: int | None = None


class DataResult[T](Result):
    data: T | None = None

    @model_validator(mode="after")
    def require_success_data(self):
        if self.responseCode == 0 and self.data is None:
            raise ValueError("Missing Bakong response data.")
        return self


class TransactionResult(DataResult[Transaction]):
    pass


class BatchResult(DataResult[list[BatchItem]]):
    pass


class AccountResult(Result):
    data: None = None


class Deeplink(BaseModel):
    shortLink: str = Field(min_length=1)


class DeeplinkResult(DataResult[Deeplink]):
    pass


class Token(BaseModel):
    token: SecretStr = Field(min_length=1)


class TokenResult(DataResult[Token]):
    pass

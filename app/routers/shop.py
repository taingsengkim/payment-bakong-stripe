from decimal import Decimal
from uuid import UUID
import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from app.auth import AccessToken
from app.dependencies import Config
from app.schemas.orders import OrderTotal

router = APIRouter(prefix="/api/shop", tags=["Storefront"])


class CodeExchange(BaseModel):
    code: str = Field(min_length=1, max_length=4096)
    verifier: str = Field(min_length=43, max_length=128)


class Login(BaseModel):
    access_token: str


class Product(BaseModel):
    id: UUID
    name: str
    price: Decimal
    currency: str


class Customer(BaseModel):
    id: UUID
    username: str
    givenName: str | None
    familyName: str | None
    email: str | None


class CartItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    productId: UUID
    quantity: int = Field(ge=1, le=99)


class Cart(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[CartItem] = Field(min_length=1, max_length=50)


class Order(OrderTotal):
    id: UUID


async def call(request: Request, method: str, url: str, **kwargs):
    try:
        result = await request.app.state.shop_http.request(method, url, **kwargs)
        if result.status_code in (400, 401, 403, 404, 409):
            raise HTTPException(result.status_code, "Check your sign-in or order details.")
        result.raise_for_status()
        return result.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "A Spring service is unavailable.") from None


def auth(token: str) -> dict:
    if not token:
        raise HTTPException(401, "Sign in to continue.")
    return {"Authorization": f"Bearer {token}"}


@router.post("/login")
async def login(body: CodeExchange, request: Request, settings: Config, response: Response) -> Login:
    result = await call(request, "POST", settings.iam_url + "/oauth2/token", data={
        "client_id": "checkout-web", "grant_type": "authorization_code",
        "redirect_uri": settings.checkout_url, "code": body.code, "code_verifier": body.verifier,
    })
    await request.app.state.identity.verify(result["access_token"])
    response.headers["Cache-Control"] = "no-store"
    return Login(access_token=result["access_token"])


@router.get("/products")
async def products(request: Request, settings: Config) -> list[Product]:
    return await call(request, "GET", settings.product_service_url + "/api/products")


@router.get("/products/{product_id}")
async def product(product_id: UUID, request: Request, settings: Config) -> Product:
    return await call(request, "GET", settings.product_service_url + f"/api/products/{product_id}")


@router.get("/me")
async def profile(request: Request, settings: Config, token: AccessToken) -> Customer:
    return await call(request, "GET", settings.customer_service_url + "/api/customers/me", headers=auth(token))


@router.post("/orders", status_code=201)
async def place_order(body: Cart, request: Request, settings: Config, token: AccessToken) -> Order:
    return await call(request, "POST", settings.order_service_url + "/api/orders",
                      json=body.model_dump(mode="json"), headers=auth(token))

from decimal import Decimal
from typing import Annotated
from uuid import UUID
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.auth import AccessToken, is_product_admin, picture_url, product_admin
from app.dependencies import Config
from app.schemas.orders import OrderTotal

router = APIRouter(prefix="/api/shop", tags=["Storefront"])
ProductAdmin = Annotated[str, Depends(product_admin)]


class CodeExchange(BaseModel):
    code: str = Field(min_length=1, max_length=4096)
    verifier: str = Field(min_length=43, max_length=128)
    redirect_uri: str | None = None


class Login(BaseModel):
    access_token: str


class Product(BaseModel):
    id: UUID
    name: str
    price: Decimal
    currency: str
    imageUrl: str | None = None


# The same rule as Business Service: an http(s) address, or a path on this site.
ImageUrl = Annotated[str, StringConstraints(
    strip_whitespace=True, max_length=500, pattern=r"^(https?://\S+|/[^/\s]\S*)$"
)]


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=255, examples=["AirPods Pro"])
    price: Decimal = Field(gt=0, le=Decimal("999999.99"), decimal_places=2, examples=["249.00"])
    imageUrl: ImageUrl | None = Field(default=None, examples=["https://example.com/airpods.png"])


class NewProduct(ProductUpdate):
    businessId: UUID | None = Field(default=None, examples=[None], description="Defaults to the ISTAD business.")


class Customer(BaseModel):
    id: UUID
    username: str
    givenName: str | None
    familyName: str | None
    email: str | None
    productAdmin: bool = False
    pictureUrl: str | None = None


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
    settings = request.app.state.settings
    services = {
        settings.product_service_url: "Business Service",
        settings.customer_service_url: "Customer Service",
        settings.order_service_url: "Order Service",
        settings.iam_url: "IAM Service",
    }
    service = next((name for base, name in services.items() if url.startswith(base + "/")), "Spring service")
    try:
        result = await request.app.state.shop_http.request(method, url, **kwargs)
        if result.status_code == 404:
            if url.endswith("/api/products"):
                raise HTTPException(404, "Business Service is missing the product catalog route.")
            if url.endswith("/api/customers/me"):
                raise HTTPException(404, "Customer Service is missing the profile route.")
            raise HTTPException(404, "Requested resource was not found.")
        if result.status_code == 405 and "/api/products" in url:
            raise HTTPException(503, "Restart Business Service to load the latest product endpoints.")
        if result.status_code in (401, 403):
            raise HTTPException(result.status_code, "Your account cannot access this resource.")
        if result.status_code in (400, 409):
            if url.endswith("/oauth2/token"):
                raise HTTPException(400, "Sign-in expired. Please sign in again.")
            if "/api/products" in url:
                raise HTTPException(result.status_code, "Check the product name and price.")
            raise HTTPException(result.status_code, "Check the items in your cart and try again.")
        result.raise_for_status()
        return result.json() if result.content else None
    except httpx.ConnectError:
        raise HTTPException(503, f"{service} is unreachable. Check that it is running.") from None
    except httpx.TimeoutException:
        raise HTTPException(504, f"{service} timed out.") from None
    except httpx.HTTPStatusError as exc:
        raise HTTPException(502, f"{service} returned HTTP {exc.response.status_code}.") from None
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, f"Could not read the response from {service}.") from None


def auth(token: str) -> dict:
    if not token:
        raise HTTPException(401, "Sign in to continue.")
    return {"Authorization": f"Bearer {token}"}


class LoginConfig(BaseModel):
    issuer: str


@router.get("/config")
async def login_config(settings: Config) -> LoginConfig:
    return LoginConfig(issuer=settings.iam_issuer)


@router.post("/login")
async def login(body: CodeExchange, request: Request, settings: Config, response: Response) -> Login:
    redirect_uri = body.redirect_uri or settings.checkout_url
    allowed = {settings.checkout_url, "http://localhost:8001/checkout/", "http://127.0.0.1:8001/checkout/"}
    if redirect_uri not in allowed:
        raise HTTPException(400, "Unregistered checkout callback.")
    result = await call(request, "POST", settings.iam_url + "/oauth2/token", data={
        "client_id": "checkout-web", "grant_type": "authorization_code",
        "redirect_uri": redirect_uri, "code": body.code, "code_verifier": body.verifier,
    })
    await request.app.state.identity.verify(result["access_token"])
    response.headers["Cache-Control"] = "no-store"
    return Login(access_token=result["access_token"])


@router.get("/products")
async def products(request: Request, settings: Config) -> list[Product]:
    return await call(request, "GET", settings.product_service_url + "/api/products")


@router.post("/products", status_code=201)
async def create_product(
    body: NewProduct, request: Request, settings: Config, token: ProductAdmin
) -> Product:
    """Create a product in the Business Service. Requires the ADMIN role."""
    return await call(request, "POST", settings.product_service_url + "/api/products",
                      json=body.model_dump(mode="json"), headers=auth(token))


@router.get("/products/{product_id}")
async def product(product_id: UUID, request: Request, settings: Config) -> Product:
    return await call(request, "GET", settings.product_service_url + f"/api/products/{product_id}")


@router.put("/products/{product_id}")
async def update_product(
    product_id: UUID, body: ProductUpdate, request: Request, settings: Config, token: ProductAdmin
) -> Product:
    """Replace a product's name, price and image link. Leave out imageUrl to remove the image."""
    return await call(request, "PUT", settings.product_service_url + f"/api/products/{product_id}",
                      json=body.model_dump(mode="json"), headers=auth(token))


@router.delete("/products/{product_id}", status_code=204)
async def remove_product(product_id: UUID, request: Request, settings: Config, token: ProductAdmin) -> None:
    """Hide a product from the store. Earlier orders are kept."""
    await call(request, "DELETE", settings.product_service_url + f"/api/products/{product_id}", headers=auth(token))


@router.get("/me")
async def profile(request: Request, settings: Config, token: AccessToken) -> Customer:
    data = await call(request, "GET", settings.customer_service_url + "/api/customers/me", headers=auth(token))
    return Customer.model_validate({
        **data, "productAdmin": is_product_admin(request), "pictureUrl": picture_url(request)
    })


@router.post("/orders", status_code=201)
async def place_order(body: Cart, request: Request, settings: Config, token: AccessToken) -> Order:
    return await call(request, "POST", settings.order_service_url + "/api/orders",
                      json=body.model_dump(mode="json"), headers=auth(token))

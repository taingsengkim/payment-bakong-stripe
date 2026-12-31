from decimal import Decimal
from typing import Annotated
from uuid import UUID
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from app.auth import AccessToken, is_product_admin, product_admin
from app.dependencies import Config, Session
from app.schemas.orders import OrderTotal
from app.services import product_images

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


class NewProduct(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=255, examples=["AirPods Pro"])
    price: Decimal = Field(gt=0, le=Decimal("999999.99"), decimal_places=2, examples=["249.00"])
    businessId: UUID | None = Field(default=None, examples=[None], description="Defaults to the ISTAD business.")


class ProductImageLink(BaseModel):
    imageUrl: str


class Customer(BaseModel):
    id: UUID
    username: str
    givenName: str | None
    familyName: str | None
    email: str | None
    productAdmin: bool = False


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
            if url.endswith("/image-url"):
                raise HTTPException(503, "Restart Business Service to load the product photo endpoint.")
            raise HTTPException(404, "Requested resource was not found.")
        if result.status_code == 405 and url.endswith("/api/products"):
            raise HTTPException(503, "Restart Business Service to load the create-product endpoint.")
        if result.status_code in (401, 403):
            raise HTTPException(result.status_code, "Your account cannot access this resource.")
        if result.status_code in (400, 409):
            if url.endswith("/oauth2/token"):
                raise HTTPException(400, "Sign-in expired. Please sign in again.")
            if url.endswith("/api/products"):
                raise HTTPException(result.status_code, "Check the product name and price.")
            raise HTTPException(result.status_code, "Check the items in your cart and try again.")
        result.raise_for_status()
        return result.json()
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


async def set_image_url(request: Request, product_id: UUID, url: str | None, token: str) -> None:
    """Business Service owns the product, so it keeps the link. This service keeps the photo file."""
    base = request.app.state.settings.product_service_url
    await call(request, "PUT", f"{base}/api/products/{product_id}/image-url",
               json={"imageUrl": url}, headers=auth(token))


IMAGE_UPLOAD = {"requestBody": {"required": True, "content": {
    media_type: {"schema": {"type": "string", "format": "binary"}}
    for media_type in ("image/jpeg", "image/png", "image/webp")
}}}


@router.put("/products/{product_id}/image", openapi_extra=IMAGE_UPLOAD)
async def upload_product_image(
    product_id: UUID, request: Request, settings: Config, session: Session, token: ProductAdmin
) -> ProductImageLink:
    """Add or replace a product photo. Send the JPG, PNG or WebP file (up to 5 MB) as the request body."""
    content = await product_images.read_upload(request)
    await call(request, "GET", settings.product_service_url + f"/api/products/{product_id}")
    url = await product_images.save_image(session, product_id, content)
    await set_image_url(request, product_id, url, token)
    return ProductImageLink(imageUrl=url)


@router.delete("/products/{product_id}/image", status_code=204)
async def remove_product_image(
    product_id: UUID, request: Request, session: Session, token: ProductAdmin
) -> None:
    # Remove the link first, so the store never points to a missing photo.
    await set_image_url(request, product_id, None, token)
    await product_images.delete_image(session, product_id)


@router.get("/products/{product_id}/image", response_class=Response,
            responses={200: {"content": {"image/webp": {}}}})
async def product_image(product_id: UUID, session: Session) -> Response:
    return Response(
        await product_images.load_image(session, product_id), media_type="image/webp",
        headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"},
    )


@router.get("/me")
async def profile(request: Request, settings: Config, token: AccessToken) -> Customer:
    data = await call(request, "GET", settings.customer_service_url + "/api/customers/me", headers=auth(token))
    return Customer.model_validate({**data, "productAdmin": is_product_admin(request)})


@router.post("/orders", status_code=201)
async def place_order(body: Cart, request: Request, settings: Config, token: AccessToken) -> Order:
    return await call(request, "POST", settings.order_service_url + "/api/orders",
                      json=body.model_dump(mode="json"), headers=auth(token))

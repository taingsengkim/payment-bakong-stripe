from contextlib import asynccontextmanager
from pathlib import Path

from fastapi.staticfiles import StaticFiles

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.clients.bakong import BakongClient
from app.clients.bakong_quota import BakongQuota
from app.clients.orders import OrderClient
from app.clients.stripe import StripeClient
from app.config import Settings
from app.database import database
from app.routers import bakong, diagnostics, payments, stripe, shop
from app.auth import Identity
from app.schemas.common import ErrorResponse, Message


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = app.state.settings
    async with (
        database(settings.database_url) as sessions,
        httpx.AsyncClient(base_url=settings.bakong_api_url, timeout=5) as bakong_http,
        httpx.AsyncClient(base_url=settings.order_service_url, timeout=5) as orders_http,
        httpx.AsyncClient(timeout=8) as shop_http,
    ):
        app.state.sessions = sessions
        app.state.bakong = BakongClient(settings, bakong_http, BakongQuota(sessions))
        app.state.orders = OrderClient(
            orders_http, demo=settings.checkout_demo, secret=settings.order_payment_secret.get_secret_value()
        )
        app.state.shop_http = shop_http
        app.state.identity = Identity(settings, shop_http)
        app.state.stripe = StripeClient(settings)
        yield


app = FastAPI(title="Payment Service", lifespan=lifespan)
app.state.settings = Settings()


@app.exception_handler(SQLAlchemyError)
async def database_error(request: Request, exc: SQLAlchemyError) -> JSONResponse:
    if isinstance(exc, IntegrityError):
        error = ErrorResponse(detail="Duplicate payment or transaction.")
        return JSONResponse(error.model_dump(), status_code=409)
    error = ErrorResponse(detail="Payment database unavailable.")
    return JSONResponse(error.model_dump(), status_code=503)


@app.get("/")
async def root() -> Message:
    return Message(message="Hello World")


app.include_router(bakong.router)
app.include_router(payments.router)
app.include_router(shop.router)
if app.state.settings.bakong_diagnostics:
    app.include_router(diagnostics.router)

if app.state.settings.stripe_diagnostics:
    app.include_router(stripe.router)

checkout_dir = Path(__file__).resolve().parents[1] / "checkout" / "dist"
if checkout_dir.is_dir():
    app.mount("/checkout", StaticFiles(directory=checkout_dir, html=True), name="checkout")

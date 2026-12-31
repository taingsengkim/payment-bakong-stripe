from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.bakong import BakongClient
from app.clients.orders import OrderClient
from app.clients.stripe import StripeClient
from app.config import Settings
from app.auth import AccessToken


async def session_for(request: Request) -> AsyncIterator[AsyncSession]:
    sessions = request.app.state.sessions
    if not sessions:
        raise HTTPException(503, "Configure DATABASE_URL to store payments.")
    async with sessions() as session:
        yield session


async def get_bakong(request: Request) -> BakongClient:
    return request.app.state.bakong


async def get_orders(request: Request, token: AccessToken) -> OrderClient:
    base = request.app.state.orders
    return OrderClient(base.http, demo=base.demo, token=token, secret=base.secret)


async def get_stripe(request: Request) -> StripeClient:
    return request.app.state.stripe


async def get_settings(request: Request) -> Settings:
    return request.app.state.settings


Session = Annotated[AsyncSession, Depends(session_for)]
Bakong = Annotated[BakongClient, Depends(get_bakong)]
Orders = Annotated[OrderClient, Depends(get_orders)]
Stripe = Annotated[StripeClient, Depends(get_stripe)]
Config = Annotated[Settings, Depends(get_settings)]

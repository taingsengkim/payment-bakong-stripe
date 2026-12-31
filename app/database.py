from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.models.payments import Base


def upgrade_bakong_payments(connection):
    """Upgrade the original Bakong-only schema in place, retaining existing rows."""
    columns = {column["name"] for column in inspect(connection).get_columns("payments")}
    if "stripe_session_id" in columns:
        return
    connection.execute(text("""
        ALTER TABLE payments
        ALTER COLUMN account_id DROP NOT NULL,
        ALTER COLUMN qr DROP NOT NULL,
        ALTER COLUMN md5 DROP NOT NULL,
        ADD COLUMN IF NOT EXISTS stripe_session_id VARCHAR UNIQUE,
        ADD COLUMN IF NOT EXISTS ui_mode VARCHAR
    """))


@asynccontextmanager
async def database(url: str) -> AsyncIterator[async_sessionmaker[AsyncSession] | None]:
    if not url:
        yield None
        return

    engine = create_async_engine(url)
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
            await connection.run_sync(upgrade_bakong_payments)
        yield async_sessionmaker(engine, expire_on_commit=False)
    finally:
        await engine.dispose()

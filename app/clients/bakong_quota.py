from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.bakong import BakongUsage

DAILY_LIMIT = 100
CAMBODIA_TIME = timezone(timedelta(hours=7))


class BakongQuota:
    """Reserve a request before sending it, including renewals and retries."""

    def __init__(self, sessions: async_sessionmaker[AsyncSession] | None = None):
        self.sessions = sessions
        self.day = None
        self.count = 0

    async def reserve(self) -> None:
        day = datetime.now(CAMBODIA_TIME).date()
        if self.sessions is None:
            # Standalone QR development can run without PostgreSQL.
            if day != self.day:
                self.day = day
                self.count = 0
            if self.count < DAILY_LIMIT:
                self.count += 1
                return
        else:
            # A separate transaction keeps the reservation even if the payment rolls back.
            statement = insert(BakongUsage).values(day=day, count=1)
            statement = statement.on_conflict_do_update(
                index_elements=[BakongUsage.day],
                set_={"count": BakongUsage.count + 1},
                where=BakongUsage.count < DAILY_LIMIT,
            ).returning(BakongUsage.count)
            async with self.sessions.begin() as session:
                if await session.scalar(statement) is not None:
                    return
        raise HTTPException(429, "Daily Bakong request limit reached.")

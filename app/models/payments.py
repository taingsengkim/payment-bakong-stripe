from decimal import Decimal

from sqlalchemy import BigInteger, Index, Numeric, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        Index("one_active_payment_per_order", "order_id", unique=True,
              postgresql_where=text("status IN ('PENDING', 'PAID')")),
    )
    id: Mapped[str] = mapped_column(primary_key=True)
    order_id: Mapped[str]
    method: Mapped[str]
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    currency: Mapped[str]
    account_id: Mapped[str | None]
    status: Mapped[str]
    qr: Mapped[str | None]
    md5: Mapped[str | None] = mapped_column(unique=True)
    stripe_session_id: Mapped[str | None] = mapped_column(unique=True)
    ui_mode: Mapped[str | None]
    expires_ms: Mapped[int] = mapped_column(BigInteger)
    last_check_ms: Mapped[int] = mapped_column(BigInteger, default=0)
    transaction_reference: Mapped[str | None] = mapped_column(unique=True)

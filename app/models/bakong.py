from datetime import date

from sqlalchemy.orm import Mapped, mapped_column

from app.models.payments import Base


class BakongUsage(Base):
    __tablename__ = "bakong_usage"

    day: Mapped[date] = mapped_column(primary_key=True)
    count: Mapped[int]

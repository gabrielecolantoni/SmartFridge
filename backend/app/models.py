from datetime import date, datetime, timezone
from sqlalchemy import DateTime

from sqlalchemy import (
        String,
        Integer,
        Float,
        Date,
        ForeignKey,
        Boolean,
        text
        )

from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

class Product(Base):

    __tablename__ = "products"

    id: Mapped[int] = mapped_column(
            Integer,
            primary_key=True,
            index=True
            )

    barcode: Mapped[str | None] = mapped_column(
            String(50),
            unique=True,
            nullable=True
            )

    name: Mapped[str] = mapped_column(String(200))

    brand: Mapped[str | None] = mapped_column(
            String(100),
            nullable=True
            )

    category: Mapped[str | None] = mapped_column(
            String(100),
            nullable=True
            )

    kcal_100g: Mapped[float | None] = mapped_column(
            Float,
            nullable=True
            )
    
    protein_100g: Mapped[float | None] = mapped_column(
            Float,
            nullable=True
            )

    carbs_100g: Mapped[float | None] = mapped_column(
            Float,
            nullable=True
            )
    
    fat_100g: Mapped[float | None] = mapped_column(
            Float,
            nullable=True
            )

    nutrition_basis: Mapped[str] = mapped_column(
        String(10),
        default="100g",
        nullable=False
    )

    batches: Mapped[list["InventoryBatch"]] = relationship(
            back_populates="product"
            )

    image_url: Mapped[str | None] = mapped_column(
        String(1000), nullable=True
    )

    package_quantity: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    original_name: Mapped[str | None] = mapped_column(
        String(200), nullable=True
    )

    name_language: Mapped[str | None] = mapped_column(
        String(10), nullable=True
    )

class InventoryBatch(Base):

    __tablename__ = "inventory_batches"

    id: Mapped[int] = mapped_column(
            Integer,
            primary_key=True,
            index=True
            )

    product_id: Mapped[int] = mapped_column(
            ForeignKey("products.id")
            )

    quantity_initial: Mapped[float] = mapped_column(Float)

    quantity_remaining: Mapped[float] = mapped_column(Float)

    unit: Mapped[str] = mapped_column(
            String(20),
            default="g"
            )

    purchase_date: Mapped[date] = mapped_column(
            Date,
            default=date.today
            )

    expiry_date: Mapped[date | None] = mapped_column(
            Date,
            nullable=True
            )

    location: Mapped[str] = mapped_column(
            String(50),
            default="Dispensa"
            )

    product: Mapped["Product"] = relationship(
            back_populates="batches"
            )

class ConsumptionEvent(Base):
    __tablename__ = "consumption_events"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    batch_id: Mapped[int] = mapped_column(
        ForeignKey("inventory_batches.id"),
        nullable=False
    )

    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id"),
        nullable=False
    )

    quantity: Mapped[float] = mapped_column(Float)
    unit: Mapped[str] = mapped_column(String(20))

    consumed_at: Mapped[datetime] = mapped_column (
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(
            tzinfo=None
        ),
        nullable=False
    )

    kcal: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )
    
    protein: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )
    
    carbs: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )
    
    fat: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )

    is_cancelled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("0")
    )

    cancelled_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True
    )

    operation_id: Mapped[str | None] = mapped_column(
        String(36),
        nullable=True,
        index=True
    )


class ExpiryAlert(Base):
    __tablename__ = "expiry_alerts"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    batch_id: Mapped[int] = mapped_column(
        ForeignKey("inventory_batches.id"),
        unique=True,
        nullable=False
    )

    alert_type: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(
            timezone.utc
        ).replace(tzinfo=None),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(
            timezone.utc
        ).replace(tzinfo=None),
        nullable=False
    )

    is_read: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default=text("0"),
        nullable=False
    )

    read_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True
    )

    batch: Mapped["InventoryBatch"] = relationship()


class CategoryRule(Base):
    __tablename__ = "category_rules"

    key: Mapped[str] = mapped_column(String(200), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    default_expiry_days: Mapped[int | None] = mapped_column(Integer, nullable=True)


class DiscardEvent(Base):
    __tablename__ = "discard_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    batch_id: Mapped[int] = mapped_column(ForeignKey("inventory_batches.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    quantity: Mapped[float] = mapped_column(Float)
    unit: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(20))
    discarded_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)

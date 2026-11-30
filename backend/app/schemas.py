from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

# Gestione Prodotti

class ProductCreate(BaseModel):

    barcode: str | None = None

    name: str = Field(min_length=1, max_length=200)

    brand: str | None = None

    category: str | None = None

    kcal_100g: float | None = Field(default=None, ge=0)

    protein_100g: float | None = Field(default=None, ge=0)

    carbs_100g: float | None = Field(default=None, ge=0)

    fat_100g: float | None = Field(default=None, ge=0)

    nutrition_basis: Literal["100g", "100ml"] = "100g"

    image_url: str | None = Field(default=None, max_length=1000)

    package_quantity: str | None = Field(default=None, max_length=100)

    original_name: str | None = Field(default=None, max_length=200)

    name_language: str | None = Field(default=None, max_length=10)

class ProductResponse(ProductCreate):

    id: int

    model_config = ConfigDict(from_attributes=True)

class ProductUpdate(BaseModel):
    # Schema per modificare prodotti già esistenti

    barcode: str | None = Field(
        default=None,
        min_length=8,
        max_length=14
    )

    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=200
    )

    brand: str | None = None
    category: str | None = None

    kcal_100g: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    protein_100g: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    carbs_100g: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    fat_100g: float | None = Field(default=None, ge=0, allow_inf_nan=False)

    nutrition_basis: Literal["100g", "100ml"] | None = None

    image_url: str | None = Field(default=None, max_length=1000)

    package_quantity: str | None = Field(default=None, max_length=100)

    original_name: str | None = Field(default=None, max_length=200)

    name_language: str | None = Field(default=None, max_length=10)


    model_config = ConfigDict(extra="forbid")

# Gestione Lotti

class InventoryBatchCreate(BaseModel):
    @model_validator(mode="after")
    def normalize_unit(self):
        conversions = {
            "g": ("g", 1),
            "kg": ("g", 1000),
            "ml": ("ml", 1),
            "l": ("ml", 1000),
            "pcs": ("pcs", 1),
            "pz": ("pcs", 1),
            "pezzi": ("pcs", 1),
        }

        unit = self.unit.strip().lower()

        if unit not in conversions:
            raise ValueError(
                "Unità non valida: usare g, kg, ml, l o pcs"
            )

        normalized_unit, factor = conversions[unit]

        self.quantity_initial *= factor
        self.unit = normalized_unit

        return self

    product_id: int

    quantity_initial: float = Field(gt=0)

    unit: str = "g"

    purchase_date: date = Field(default_factory=date.today)

    expiry_date: date | None = None

    location: str = "Dispensa"

class InventoryBatchResponse(InventoryBatchCreate):

    id: int

    quantity_remaining: float

    model_config = ConfigDict(from_attributes=True)

class InventoryBatchUpdate(BaseModel):
    # Modifica parziale di un lotto di inventario

    quantity_initial: float | None = Field(
        default=None,
        gt=0
    )

    quantity_remaining: float | None = Field(
        default=None,
        ge=0
    )


    purchase_date: date | None = None
    expiry_date: date | None = None

    location : str | None = Field(
        default=None,
        min_length=1,
        max_length=50
    )

    model_config = ConfigDict(extra="forbid")

# Gestione Consumi
class ConsumptionCreate(BaseModel):
    batch_id: int = Field(gt=0)

    quantity: float = Field(gt=0)

    model_config = ConfigDict(extra="forbid")

class ConsumptionResponse(BaseModel):
    id: int

    batch_id: int
    product_id: int

    quantity: float
    unit: str

    consumed_at: datetime

    kcal: float | None = None
    protein: float | None = None
    carbs: float | None = None
    fat: float | None = None

    model_config = ConfigDict(from_attributes=True)

class FefoConsumptionCreate(BaseModel):
    # Consumo automatico disribuito su più lotti

    product_id: int = Field(gt = 0)

    quantity: float = Field(
        gt = 0,
        allow_inf_nan=False
    )

    unit: Literal["g", "ml", "pcs"]

    include_expired: bool = False

    model_config = ConfigDict(extra="forbid")
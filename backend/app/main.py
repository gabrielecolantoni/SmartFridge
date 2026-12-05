from contextlib import asynccontextmanager

import httpx
import math
import re
from sqlalchemy.exc import IntegrityError
from sqlalchemy import func
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from .database import engine, get_db, Base
from . import models, schemas
from .catalog import router as catalog_router
from .inventory import router as inventory_router
from .consumptions import router as consumption_router
from .fefo import router as fefo_router
from .nutrition import router as nutrition_router
from .expiry import router as expiry_router
from .dashboard import router as dashboard_router
from .alerts import router as alert_router
from .recommendation import router as reccomandation_router
from .barcode_lookup import router as barcode_router
from .categories import router as categories_router
from .ai.router import router as ai_router
from .shopping import router as shopping_router

# Open Food Facts
OFF_API_URL = "https://world.openfoodfacts.org/api/v3/product"
OFF_HEADERS = {
    "User-Agent": "SmartFridge/0.1 (Raspberry Pi home inventory)"
}

OFF_FIELDS = (
    "code,product_name,product_name_it,brands,categories,"
    "quantity,nutriments,image_front_url,lang"
)

@asynccontextmanager
async def lifespan(app: FastAPI):

    Base.metadata.create_all(bind=engine)

    yield

app = FastAPI(
    title="Smart Fridge API",
    description="Home food inventory and nutrition manager",
    version="0.1.0",
    lifespan=lifespan
)

app.include_router(catalog_router)
app.include_router(inventory_router)
app.include_router(consumption_router)
app.include_router(fefo_router)
app.include_router(nutrition_router)
app.include_router(expiry_router)
app.include_router(dashboard_router)
app.include_router(alert_router)
app.include_router(reccomandation_router)
app.include_router(barcode_router)
app.include_router(categories_router)
app.include_router(ai_router)
app.include_router(shopping_router)

def safe_float(value):
    """Converte un valore nutrizionale in float, se disponibile."""
    try:
        number = float(value) if value is not None else None
        return number if number is not None and math.isfinite(number) and number >= 0 else None
    except (TypeError, ValueError):
        return None

def detect_nutrition_basis(quantity):
    # Determina se il prodotto è espresos in grammi o millilitri

    if not quantity:
        return "100g"

    quantity = quantity.lower().replace(",", ".")

    if re.search(r"\d+(?:\.\d+)?\s*(ml|cl|l)\b", quantity):
        return "100ml"

    return "100g"

def get_nutritional_values(nutriments, basis):
    # Recupera esclusivamente i valori della base corretta.
    # Non converte nè mescola valori per 100g e 100ml

    suffix = "_100g"

    return {
        "kcal": safe_float(
            nutriments.get("energy-kcal" + suffix)
        ),

        "protein": safe_float(
            nutriments.get("proteins" + suffix)
        ),

        "carbs": safe_float(
            nutriments.get("carbohydrates" + suffix)
        ),

        "fat": safe_float(
            nutriments.get("fat" + suffix)
        )
    }

@app.get("/")
def root():

    return {
        "application": "Smart Fridge",
        "version": "0.1.0",
        "status": "running"
    }

@app.get("/health")
def health():

    return {"status": "ok"}

# Ricerca barcode su Open Food Facts
@app.get("/products/barcode/{barcode}")
def lookup_barcode(barcode: str):

    # Controllo formato barcode
    if not barcode.isascii() or not barcode.isdigit() or len(barcode) not in (8, 12, 13, 14):
        raise HTTPException(
            status_code=400,
            detail="Barcode non valido. Inserire 8, 12, 13 o 14 cifre."
        )

    url = f"{OFF_API_URL}/{barcode}"

    try:
        response = httpx.get(
            url,
            params={"fields": OFF_FIELDS},
            headers=OFF_HEADERS,
            timeout=10.0,
            follow_redirects=True
        )

        if response.status_code == 404:
            raise HTTPException(
                status_code = 404,
                detail="Prodotto non trovato su Open Food Facts."
            )

        response.raise_for_status()
        data = response.json()

    except HTTPException:
        raise

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Timeout durante la ricerca su Open Food Facts"
        )

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Errore di comunicazione con Open Food Facts"
        )

    except ValueError:
        raise HTTPException(
            status_code=502,
            detail="Risposta non valida da Open Food Facts"
        )

    product = data.get("product") if isinstance(data, dict) else None

    if not isinstance(product, dict) or not product:
        raise HTTPException(
            status_code=502,
            detail="Risposta incompleta da Open Food Facts"
        )

    nutriments = product.get("nutriments") or {}

    # name = (
    #     product.get("product_name_it")
    #     or product.get("product_name")
    #     or ""
    # ).strip()

    # if not name:
    #     name = "Prodotto senza nome"
    italian_name = (
        product.get("product_name_it") or ""
    ).strip()

    original_name = (
        product.get("product_name") or ""
    ).strip()

    if italian_name:
        name = italian_name
        name_language = "it"
    else:
        name = original_name or "Prodotto senza nome"
        name_language = product.get("lang")

    categories = product.get("categories") or ""
    category = (
        categories.split(",")[0].strip()
        if categories
        else None
    )

    # Base nutrizionale: 100g oppure 100ml
    quantity = product.get("quantity")
    nutrition_basis = detect_nutrition_basis(quantity)

    nutrition = get_nutritional_values(
        nutriments,
        nutrition_basis
    )

    return {
        "barcode": barcode,
        "name": name,
        "brand": product.get("brands"),
        "category": category,
        "quantity": product.get("quantity"),

        "kcal_100g": nutrition["kcal"],
        "protein_100g": nutrition["protein"],
        "carbs_100g": nutrition["carbs"],
        "fat_100g": nutrition["fat"],

        "nutrition_basis": nutrition_basis,

        "image_url": product.get("image_front_url"),
        "source": "Open Food Facts",

        "original_name": original_name or None,
        "name_language": name_language,
        "package_quantity": quantity
    }

#Gestione Prodotti
@app.post(
    "/products",
    response_model=schemas.ProductResponse,
    status_code=201
)
def create_product(
    product: schemas.ProductCreate,
    db: Session = Depends(get_db) 
):

    if product.barcode is not None:
        if (
            not product.barcode.isascii()
            or not product.barcode.isdigit()
            or len(product.barcode) not in (8, 12, 13, 14)
        ):
            raise HTTPException(status_code=422, detail="Barcode non valido")

        existing = db.query(models.Product).filter(
            models.Product.barcode == product.barcode
        ).first()

        if existing:
            raise HTTPException(
                status_code=409,
                detail="Barcode already registered"
            )

    new_product = models.Product(**product.model_dump())

    db.add(new_product)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Conflitto con un prodotto già registrato"
        )
    db.refresh(new_product)

    return new_product

@app.get(
    "/products",
    response_model=list[schemas.ProductResponse]
)
def get_products(db: Session = Depends(get_db)):

    return db.query(models.Product).all()

@app.get(
    "/products/{product_id}",
    response_model=schemas.ProductResponse
)
def get_product(
    product_id: int,
    db: Session = Depends(get_db)
):

    product = db.query(models.Product).filter(
        models.Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return product

@app.get("/inventory")
def get_inventory(db: Session = Depends(get_db)):

    batches = (
        db.query(models.InventoryBatch)
        .options(joinedload(models.InventoryBatch.product))
        .all()
    )

    discarded = dict(db.query(models.DiscardEvent.batch_id, func.sum(models.DiscardEvent.quantity))
                     .group_by(models.DiscardEvent.batch_id).all())

    return [
        {
            "batch_id": batch.id,
            "product_id": batch.product_id,
            "product": batch.product.name,
            "barcode": batch.product.barcode,
            "quantity_initial": batch.quantity_initial,
            "quantity_remaining": batch.quantity_remaining,
            "quantity_discarded": discarded.get(batch.id, 0),
            "unit": batch.unit,
            "purchase_date": batch.purchase_date,
            "expiry_date": batch.expiry_date,
            "location": batch.location
        } 
        for batch in batches
    ]


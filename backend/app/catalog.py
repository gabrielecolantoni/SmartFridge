from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import get_db
from . import models, schemas

router = APIRouter(
    tags=["Catalogo Prodotti"]
)

#Ricerca prodotto nel database locale
@router.get(
    "/products/by_barcode/{barcode}",
    response_model=schemas.ProductResponse
)
def get_product_by_barcode(
    barcode: str,
    db: Session = Depends(get_db)
):

    product = (
        db.query(models.Product)
        .filter(models.Product.barcode == barcode)
        .first()
    )

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Prodotto non presente nel catalogo locale"
        )

    return product

#Modifica prodotto esistente
@router.patch(
    "/products/{product_id}",
    response_model=schemas.ProductResponse
)
def update_product(
    product_id: int,
    changes: schemas.ProductUpdate,
    db: Session = Depends(get_db)
):

    product = (
        db.query(models.Product)
        .filter(models.Product.id == product_id)
        .first()
    )

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Prodotto non trovato"
        )

    update_data = changes.model_dump(
        exclude_unset=True
    )

    required_fields = (
        "name",
        "nutrition_basis"
    )

    for field in required_fields:
        if field in update_data and update_data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"il campo {field} non può essere null"
            )

    if "name" in update_data:
        update_data["name"] = update_data["name"].strip()
        if not update_data["name"]:
            raise HTTPException(status_code=422, detail="Il nome non può essere vuoto")

    if (
        "nutrition_basis" in update_data
        and update_data["nutrition_basis"] != product.nutrition_basis
    ):
        nutrients = {"kcal_100g", "protein_100g", "carbs_100g", "fat_100g"}
        if not nutrients.issubset(update_data):
            raise HTTPException(
                status_code=422,
                detail="Se cambi la base nutrizionale, specifica tutti i valori nutrizionali (anche null)"
            )

    new_barcode = update_data.get("barcode")

    if new_barcode is not None:
        if (
            not new_barcode.isascii()
            or not new_barcode.isdigit()
            or len(new_barcode) not in (8, 12, 13, 14)
        ):
            raise HTTPException(
                status_code=422,
                detail="Il barcode deve contenere 8, 12, 13 o 14 cifre"
            )

        duplicate = (
            db.query(models.Product)
            .filter(
                models.Product.barcode == new_barcode,
                models.Product.id != product_id
            ).first()
        )

        if duplicate:
            raise HTTPException(
                status_code=409,
                detail="Barcode già associato a un altro prodotto"
            )

    for field, value in update_data.items():
        setattr(product, field, value)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Conflitto con un prodotto già registrato"
        )

    db.refresh(product)

    return product
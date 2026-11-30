from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .database import get_db
from . import models

router = APIRouter(
    prefix="/barcode",
    tags=["Barcode Scanner"]
)

@router.get("/{barcode}")
def lookup_barcode(
    barcode: str,
    db: Session = Depends(get_db)
):
    if not barcode.isascii() or not barcode.isdigit():
        raise HTTPException(
            status_code=422,
            detail="Barcode non valido"
        )

    if len(barcode) not in (8, 12, 13, 14):
        raise HTTPException(
            status_code=422,
            detail="Lunghezza barcode non valida"
        )

    product = (
        db.query(models.Product)
        .filter(models.Product.barcode == barcode)
        .first()
    )

    if product is None:
        raise HTTPException(
            status_code = 404,
            detail = "Prodotto non presente nel catalogo"
        )

    return {
        "found": True,
        "product": {
            "id": product.id,
            "barcode": product.barcode,
            "name": product.name,
            "brand": product.brand,
            "category": product.category,
            "image_url": product.image_url,
            "nutrition_basis": product.nutrition_basis,
            "nutrition": {
                "kcal": product.kcal_100g,
                "protein": product.protein_100g,
                "carbs": product.carbs_100g,
                "fat": product.fat_100g
            }
        }
    }
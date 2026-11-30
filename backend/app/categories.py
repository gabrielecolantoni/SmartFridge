from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from .database import get_db
from .models import CategoryRule, Product

router = APIRouter(prefix="/categories", tags=["Categories"])

DEFAULT_CATEGORIES = (
    "Frutta", "Verdura", "Pane", "Carne fresca", "Pesce fresco",
    "Latticini", "Uova", "Pasta e riso", "Conserve", "Surgelati",
    "Legumi", "Cereali", "Biscotti", "Bevande", "Condimenti", "Altro",
)

def category_key(name: str) -> str:
    return name.strip().lower()

class CategorySettings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=100)
    default_expiry_days: int | None = Field(default=None, ge=1, le=3650, strict=True)

@router.get("", response_model=list[CategorySettings])
def list_categories(db: Session = Depends(get_db)):
    categories = {
        category_key(name): CategorySettings(name=name) for name in DEFAULT_CATEGORIES
    }
    names = db.scalars(select(Product.category).where(Product.category.is_not(None)).distinct().order_by(Product.category)).all()
    for raw in names:
        name = raw.strip()
        if name and len(name) <= 100:
            categories.setdefault(category_key(name), CategorySettings(name=name))
    for rule in db.scalars(select(CategoryRule)).all():
        categories[rule.key] = CategorySettings(name=rule.name, default_expiry_days=rule.default_expiry_days)
    return sorted(categories.values(), key=lambda item: category_key(item.name))

@router.put("", response_model=CategorySettings)
def save_category(settings: CategorySettings, db: Session = Depends(get_db)):
    name = settings.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Inserisci un nome categoria")
    key = category_key(name)
    stmt = insert(CategoryRule).values(
        key=key, name=name, default_expiry_days=settings.default_expiry_days
    )
    db.execute(stmt.on_conflict_do_update(
        index_elements=[CategoryRule.key],
        set_={"name": name, "default_expiry_days": settings.default_expiry_days},
    ))
    db.commit()
    return CategorySettings(name=name, default_expiry_days=settings.default_expiry_days)

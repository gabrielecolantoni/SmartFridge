from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    Field,
    StringConstraints,
    model_validator
)

MessageText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=1500
    )
]

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: MessageText

class ChatRequest(BaseModel):
    message: MessageText

    history: list[ChatMessage] = Field(
        default_factory=list,
        max_length=6
    )

    @model_validator(mode="after")
    def validate_context(self):
        total_chars = len(self.message) + sum(
            len(item.content)
            for item in self.history
        )

        if total_chars > 3500:
            raise ValueError(
                "Contesto troppo lungo per il modello locale"
            )

        return self

class InventoryContextMetadata(BaseModel):
    date: str
    total_groups: int
    included_groups: int
    total_products: int
    included_products: int
    partial: bool


class ChatResponse(BaseModel):
    model: str
    response: str
    duration_seconds: float
    tokens_generated: int
    tokens_per_second: float
    done_reason: str | None = None
    inventory_context: InventoryContextMetadata | None = None
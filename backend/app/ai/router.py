import json

from fastapi import APIRouter, HTTPException, Query
from starlette.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse

from .config import AI_MODEL
from .context import load_inventory_context, InventoryContextError

from .schemas import (
    ChatRequest,
    ChatResponse
)

from .client import (
    get_models,
    generate_chat,
    stream_chat,
    OllamaError,
    OllamaBusyError
)

router = APIRouter(
    prefix="/ai",
    tags=["AI Assistant"]
)

@router.get("/health")
async def ai_health():

    try:
        models = await get_models()

        if AI_MODEL not in models:
            raise HTTPException(
                status_code=503,
                detail="Modello AI non disponibile"
            )

        return {
            "status": "online",
            "provider": "ollama",
            "model": AI_MODEL,
            "model_available": True
        }

    except OllamaError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc)
        ) from exc

@router.get("/models")
async def ai_models():

    try:
        models = await get_models()

        return {
            "active_model": AI_MODEL,
            "available_models": models
        }

    except OllamaError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc)
        ) from exc

async def current_context(request: ChatRequest):
    try:
        return await run_in_threadpool(load_inventory_context, request)
    except InventoryContextError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/inventory-context")
async def ai_inventory_context(message: str = Query("Cosa ho in inventario?", min_length=1, max_length=1500)):
    if not message.strip():
        raise HTTPException(status_code=422, detail="Messaggio vuoto")
    context = await current_context(ChatRequest(message=message))
    return context.as_dict()


@router.post(
    "/chat",
    response_model=ChatResponse
)
async def ai_chat(request: ChatRequest):

    try:
        context = await current_context(request)
        return await generate_chat(request, context)

    except OllamaBusyError as exc:
        raise HTTPException(
            status_code=429,
            detail=str(exc)
        ) from exc

    except OllamaError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc)
        ) from exc

@router.post("/chat/stream")
async def ai_chat_stream(request: ChatRequest):

    context = await current_context(request)

    async def event_generator():

        try:
            async for event in stream_chat(request, context):

                yield json.dumps(
                    event,
                    ensure_ascii=False
                ) + "\n"

        except OllamaBusyError as exc:

            yield json.dumps({
                "type": "error",
                "code": "busy",
                "message": str(exc)
            }) + "\n"

        except OllamaError as exc:

            yield json.dumps({
                "type": "error",
                "code": "unavailable",
                "message": str(exc)
            }) + "\n"

    return StreamingResponse(
        event_generator(),

        media_type="application/x-ndjson",

        headers={
            "Cache-Control": "no-store"
        }
    )
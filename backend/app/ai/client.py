import asyncio
import json
import logging
from contextlib import asynccontextmanager

import httpx

from .config import (
    OLLAMA_URL,
    AI_MODEL,
    AI_NUM_THREADS,
    AI_NUM_CTX,
    AI_NUM_PREDICT,
    AI_TEMPERATURE,
    AI_KEEP_ALIVE,
    AI_TIMEOUT,
    AI_THINK
)

from .prompts import SYSTEM_PROMPT
from .schemas import ChatRequest
from .context import InventoryContext, MAX_INPUT_CHARS

logger = logging.getLogger(__name__)

generation_lock = asyncio.Lock()

class OllamaError(Exception):
    pass

class OllamaBusyError(Exception):
    pass

@asynccontextmanager
async def generation_slot():
    if generation_lock.locked():
        raise OllamaBusyError(
            "Assistente impegnato in un'altra richiesta"
        )

    async with generation_lock:
        yield

def create_client():
    return httpx.AsyncClient(
        base_url=OLLAMA_URL,
        timeout=httpx.Timeout(
            AI_TIMEOUT,
            connect=5.0
        ),
        trust_env=False
    )

def build_payload(
    request: ChatRequest,
    stream: bool = False,
    *, context: InventoryContext
):
    snapshot = context.as_prompt()
    messages = [{"role": "system", "content": SYSTEM_PROMPT + "\nSNAPSHOT JSON:\n" + snapshot}]

    # Preserve the latest complete turns within the combined character budget.
    remaining = MAX_INPUT_CHARS - len(snapshot) - len(request.message)
    history = []
    for i in range(len(request.history) - 1, 0, -2):
        user, assistant = request.history[i - 1:i + 1]
        if user.role != "user" or assistant.role != "assistant":
            break
        size = len(user.content) + len(assistant.content)
        if size > remaining:
            break
        history[0:0] = [user.model_dump(), assistant.model_dump()]
        remaining -= size
    messages.extend(history)

    messages.append({
        "role": "user",
        "content": request.message
    })

    return {
        "model": AI_MODEL,
        "messages": messages,
        "stream": stream,
        "think": AI_THINK,
        "keep_alive": AI_KEEP_ALIVE,

        "options": {
            "num_ctx": AI_NUM_CTX,
            "num_thread": AI_NUM_THREADS,
            "num_predict": AI_NUM_PREDICT,
            "temperature": AI_TEMPERATURE
        }
    }

def extract_metrics(result: dict):
    tokens = result.get("eval_count", 0)

    eval_duration = (
        result.get("eval_duration", 0) / 1e9
    )

    speed = (
        tokens / eval_duration
        if eval_duration > 0 else 0
    )

    return {
        "duration_seconds": round(
            result.get("total_duration", 0) / 1e9,
            2
        ),

        "tokens_generated": tokens,

        "tokens_per_second": round(speed, 2),

        "done_reason": result.get("done_reason")
    }

async def get_models():
    try:
        async with create_client() as client:
            response = await client.get(
                "/api/tags",
                timeout=5.0
            )

            response.raise_for_status()

            data = response.json()

            return [
                item["name"]
                for item in data["models"]
            ]

    except (
        httpx.HTTPError,
        ValueError,
        KeyError,
        TypeError
    ) as exc:
        logger.warning(
            "Errore recupero modelli Ollama: %s", exc
        )

        raise OllamaError(
            "Impossibile raggiungere Ollama"
        ) from exc

async def generate_chat(request: ChatRequest, context: InventoryContext):

    payload = build_payload(
        request,
        stream=False, context=context
    )

    async with generation_slot():
        try:
            async with create_client() as client:
                response = await client.post(
                    "/api/chat",
                    json=payload
                )

                response.raise_for_status()

                result = response.json()

                if result.get("error"):
                    raise OllamaError(
                        "Errore di generazione Ollama"
                    )

                if not result.get("done"):
                    raise OllamaError(
                        "Risposta Ollama incompleta"
                    )

                return {
                    "model": result.get(
                        "model", AI_MODEL
                    ),

                    "response": result["message"]["content"],

                    "inventory_context": context.metadata(),
                    **extract_metrics(result)
                }

        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            TypeError
        ) as exc:
            logger.warning(
                "Errore generazione AI: %s", exc
            )

            raise OllamaError(
                "Generazione della risposta non riuscita"
            ) from exc

async def stream_chat(request: ChatRequest, context: InventoryContext):

    payload = build_payload(
        request,
        stream=True, context=context
    )

    async with generation_slot():

        try:
            async with create_client() as client:

                async with client.stream(
                    "POST",
                    "/api/chat",
                    json=payload
                ) as response:

                    response.raise_for_status()

                    async for line in response.aiter_lines():

                        if not line:
                            continue

                        chunk = json.loads(line)

                        if chunk.get("error"):
                            raise OllamaError(
                                "Errore durante lo streaming"
                            )

                        content = chunk.get(
                            "message", {}
                        ).get("content", "")

                        if content:
                            yield {
                                "type": "delta",
                                "content": content
                            }

                        if chunk.get("done"):
                            yield {
                                "type": "done",
                                "model": AI_MODEL,
                                "inventory_context": context.metadata(),
                                **extract_metrics(chunk)
                            }

                            return

                    raise OllamaError(
                        "Streaming terminato prematuramente"
                    )

        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            TypeError
        ) as exc:
            logger.warning(
                "Errore streaming AI: %s", exc
            )

            raise OllamaError(
                "Streaming della risposta non riuscito"
            ) from exc
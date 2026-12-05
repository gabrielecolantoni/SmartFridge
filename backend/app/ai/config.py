import os

OLLAMA_URL = os.getenv(
    "OLLAMA_URL",
    "http://ollama:11434"
).rstrip("/")

AI_MODEL = os.getenv(
    "AI_MODEL",
    "qwen3.5:2b-q4_K_M"
)

AI_NUM_THREADS = int(os.getenv("AI_NUM_THREADS", "2"))
AI_NUM_CTX = int(os.getenv("AI_NUM_CTX", "2048"))
AI_NUM_PREDICT = int(os.getenv("AI_NUM_PREDICT", "256"))

AI_TEMPERATURE = float(
    os.getenv("AI_TEMPERATURE", "0.3")
)

AI_KEEP_ALIVE = os.getenv("AI_KEEP_ALIVE", "5m")
AI_TIMEOUT = float(os.getenv("AI_TIMEOUT", "300"))
AI_THINK = False
FROM python:3.12-slim

WORKDIR /app

# Create a non-root application user
RUN useradd --create-home --uid 1000 appuser

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Copy application source
COPY --chown=appuser:appuser ./app ./app

# Create persistent data directories
RUN mkdir -p /app/data/database /app/data/images \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

CMD ["uvicorn", "app.main:app", \
    "--host", "0.0.0.0", \
    "--port", "8000"]
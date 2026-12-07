# Stage 1: build React + Vite frontend
FROM node:24-slim AS frontend
WORKDIR /app/frontend
COPY app_build/frontend/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY app_build/frontend/ ./
RUN npm run build

# Stage 2: Python backend + static frontend
FROM python:3.13-slim
WORKDIR /app/backend
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=10000 STATIC_DIR=/app/static
RUN useradd --create-home --uid 10001 appuser
COPY app_build/backend/requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir -r requirements.txt
COPY app_build/backend/ ./
COPY --from=frontend /app/frontend/dist /app/static
RUN mkdir -p /data && chown -R appuser:appuser /app /data
USER appuser
EXPOSE 10000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"10000\")}/health', timeout=3)"
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1 --proxy-headers --forwarded-allow-ips='*'"]

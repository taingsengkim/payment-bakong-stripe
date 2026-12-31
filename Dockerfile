FROM node:24-alpine AS checkout
WORKDIR /checkout
COPY checkout/package.json checkout/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY checkout/index.html checkout/vite.config.js ./
COPY checkout/public/ ./public/
COPY checkout/src/ ./src/
RUN npm run build

FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
WORKDIR /service
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY main.py ./
COPY app/ ./app/
COPY khqr/ ./khqr/
COPY --from=checkout /checkout/dist/ ./checkout/dist/
USER 65532:65532
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

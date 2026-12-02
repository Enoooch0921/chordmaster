FROM ghcr.io/astral-sh/uv:0.12.5 AS uv
FROM python:3.12-slim-bookworm

COPY --from=uv /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project \
    && groupadd --gid 10001 chordmaster \
    && useradd --uid 10001 --gid 10001 --home-dir /state --no-create-home chordmaster \
    && install -d -m 0700 -o chordmaster -g chordmaster /state
COPY auth.py drafts.py server.py ./

ENV FASTMCP_HOME=/state BIND_HOST=0.0.0.0 PORT=3000 PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER 10001:10001
EXPOSE 3000
CMD ["/app/.venv/bin/python", "server.py"]

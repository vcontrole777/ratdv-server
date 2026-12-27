FROM python:3.12-slim

WORKDIR /app

RUN pip install --no-cache-dir fastapi "uvicorn[standard]" websockets

COPY server/ ./server/

# data/ (SQLite) e conf/ (campanhas) são volumes
RUN mkdir -p /app/data /app/conf

EXPOSE 4444 8443

CMD ["python", "-m", "uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8443"]

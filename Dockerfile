FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Instalar dependencias Python, gunicorn y azure-cli (para soportar DefaultAzureCredential con sesión de `az login`)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn azure-cli

COPY app.py .
COPY static ./static

EXPOSE 5000

CMD ["sh", "-c", "gunicorn --bind 0.0.0.0:${PORT:-5000} --workers 2 --threads 4 --timeout 120 app:app"]

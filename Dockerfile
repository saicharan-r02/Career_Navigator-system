# Build the page
FROM node:22-slim AS web
WORKDIR /web
COPY Frontend/package.json Frontend/package-lock.json ./
RUN npm ci
COPY Frontend/ ./
RUN npm run build

# Serve the page and the API from one small image
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 DATABASE_PATH=/data/career_navigator.db
WORKDIR /app
COPY ml_engine/requirements.txt ml_engine/
RUN pip install --no-cache-dir -r ml_engine/requirements.txt
COPY ml_engine/*.py ml_engine/
COPY --from=web /web/dist Frontend/dist
RUN useradd --system --uid 10001 app && mkdir /data && chown app /data
USER app
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=4s --start-period=30s \
  CMD python -c "import os,urllib.request;urllib.request.urlopen('http://127.0.0.1:%s/healthz' % os.getenv('PORT','5000'))"
# one worker so the in-memory rate limit is counted in one place
CMD ["sh", "-c", "exec gunicorn --chdir ml_engine --bind 0.0.0.0:${PORT:-5000} --workers 1 --threads 8 'api:create_app()'"]

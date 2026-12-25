"""Entry point for Vercel, where /tmp is the only folder the app can write to."""

import os

os.environ.setdefault("DATABASE_PATH", "/tmp/career_navigator.db")
os.environ.setdefault("TRUSTED_PROXIES", "1")

from api import create_app

app = create_app()

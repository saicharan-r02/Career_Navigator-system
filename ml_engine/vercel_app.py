import os

os.environ.setdefault("DATABASE_PATH", "/tmp/career_navigator.db")
os.environ.setdefault("TRUSTED_PROXIES", "1")

from api import create_app

app = create_app()

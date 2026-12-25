import os
import sys
import tempfile
from pathlib import Path

# tests never touch the real database, and import modules the way the server does
os.environ["DATABASE_PATH"] = str(Path(tempfile.mkdtemp()) / "test.db")
sys.path.insert(0, str(Path(__file__).parent))

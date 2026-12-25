import os
import sys
import tempfile
from pathlib import Path

# Keep tests isolated from the real database.
os.environ["DATABASE_PATH"] = str(Path(tempfile.mkdtemp()) / "test.db")
sys.path.insert(0, str(Path(__file__).parent))

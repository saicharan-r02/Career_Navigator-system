"""Run the development server:  python ml_engine/predict_logic.py"""

import logging
import os

from api import create_app

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

if __name__ == "__main__":
    port = int(os.getenv("PORT") or 5000)
    logging.getLogger("career_navigator").info("Career Navigator on http://127.0.0.1:%d", port)
    create_app().run(host="127.0.0.1", port=port, debug=False)

import hmac
import logging
import os
import re
import threading
import time
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

import database
from roadmaps import ROADMAPS, ROLE_INFO, parse_phase
from scoring import FEATURES, ROLES_BY_BRANCH, classify_subject, predict_career, role_profiles

log = logging.getLogger("career_navigator")

MAX_SUBJECTS = 120
MAX_SUBJECT_LENGTH = 200
EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,120}\.[^@\s]{2,24}$")
DEFAULT_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
PAGE_POLICY = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; "
    "base-uri 'none'; frame-ancestors 'none'"
)


class RateLimiter:
    """A fixed one-minute window per client, held in this process."""

    def __init__(self, per_minute):
        self.per_minute = per_minute
        self._hits = {}
        self._window = 0
        self._lock = threading.Lock()

    def allow(self, client, now=None):
        if self.per_minute <= 0:
            return True
        window = int((time.monotonic() if now is None else now) // 60)
        with self._lock:
            if window != self._window:
                self._window, self._hits = window, {}
            self._hits[client] = self._hits.get(client, 0) + 1
            return self._hits[client] <= self.per_minute


def role_catalogue():
    profiles = role_profiles()
    return [
        {
            "name": name,
            "slug": slug,
            "summary": summary,
            "branches": [branch for branch, roles in ROLES_BY_BRANCH.items() if name in roles],
            "phases": [parse_phase(text) for text in ROADMAPS[name]],
            "profile": profiles[name],
        }
        for name, (slug, summary) in ROLE_INFO.items()
    ]


def fail(message, status):
    return jsonify({"error": message}), status


def read_submission(payload):
    """Validate the request body. Returns (data, None) or (None, message)."""
    if not isinstance(payload, dict):
        return None, "Send a JSON object"
    branch = payload.get("branch")
    if branch not in ROLES_BY_BRANCH:
        return None, "Choose one of the listed branches"
    grades = payload.get("grades")
    if not isinstance(grades, dict) or not grades:
        return None, "No grades provided"
    if len(grades) > MAX_SUBJECTS:
        return None, "Too many subjects"
    for subject, grade in grades.items():
        if len(subject) > MAX_SUBJECT_LENGTH or not isinstance(grade, (str, int)):
            return None, "Each grade needs a subject name and a grade"
    email = str(payload.get("email") or "").strip()
    if email and not EMAIL.match(email):
        return None, "That email address does not look right"
    return {
        "branch": branch,
        "grades": grades,
        "email": email,
        "name": str(payload.get("full_name") or "Student")[:100],
        "academic_year": str(payload.get("academic_year") or "")[:20],
    }, None


def create_app(config=None):
    settings = {
        "STATIC_DIR": os.getenv("STATIC_DIR") or str(Path(__file__).resolve().parent.parent / "Frontend" / "dist"),
        "ALLOWED_ORIGINS": os.getenv("ALLOWED_ORIGINS", DEFAULT_ORIGINS),
        "ADMIN_TOKEN": os.getenv("ADMIN_TOKEN", ""),
        "RATE_LIMIT_PER_MINUTE": int(os.getenv("RATE_LIMIT_PER_MINUTE") or 30),
        "TRUSTED_PROXIES": int(os.getenv("TRUSTED_PROXIES") or 0),
    }
    settings.update(config or {})

    app = Flask(__name__, static_folder=None)
    app.config.update(settings, MAX_CONTENT_LENGTH=64 * 1024)
    # Behind a hosting proxy every request looks like it comes from the proxy, which would
    # make one visitor's requests count against everybody. Trust its X-Forwarded-For.
    if settings["TRUSTED_PROXIES"]:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=settings["TRUSTED_PROXIES"])
    origins = [o.strip() for o in settings["ALLOWED_ORIGINS"].split(",") if o.strip()]
    CORS(app, resources={r"/(api/.*|predict)": {"origins": origins}})
    limiter = RateLimiter(settings["RATE_LIMIT_PER_MINUTE"])
    database.init_db()

    def require_admin():
        """Stored records are private: these routes stay off until ADMIN_TOKEN is set."""
        token = app.config["ADMIN_TOKEN"]
        if not token:
            return fail("Not found", 404)
        if not hmac.compare_digest(request.headers.get("Authorization", "").encode(), f"Bearer {token}".encode()):
            return fail("Not authorised", 401)
        return None

    @app.after_request
    def harden(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.path.startswith("/api/") or request.path == "/predict":
            response.headers["Cache-Control"] = "no-store"
        else:
            response.headers["Content-Security-Policy"] = PAGE_POLICY
            if request.path.startswith("/assets/") and response.status_code == 200:
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response

    @app.errorhandler(Exception)
    def unexpected(error):
        if isinstance(error, HTTPException):
            return fail(error.description, error.code or 500)
        log.exception("Unhandled error")
        return fail("Something went wrong on our side.", 500)

    @app.get("/healthz")
    def healthz():
        return jsonify({"status": "ok", "roles": len(ROLE_INFO)})

    @app.get("/api/roles")
    def roles():
        return jsonify({"roles": role_catalogue(), "pillars": FEATURES})

    @app.post("/api/areas")
    def areas():
        """Which skill area each subject counts towards, so the page can draw grades as they are typed."""
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            data = {}
        subjects = data.get("subjects")
        if (
            not isinstance(subjects, list)
            or len(subjects) > 200
            or not all(isinstance(s, str) and len(s) <= 200 for s in subjects)
        ):
            return fail("Send up to 200 subject names.", 400)
        branch = data.get("branch") if isinstance(data.get("branch"), str) else None
        return jsonify({"areas": {s: classify_subject(s, branch) for s in subjects}})

    @app.post("/api/predict")
    @app.post("/predict")  # the address the first version used
    def predict():
        if not limiter.allow(request.remote_addr or "unknown"):
            response = jsonify({"error": "Too many requests. Try again in a minute."})
            response.headers["Retry-After"] = "60"
            return response, 429
        data, problem = read_submission(request.get_json(silent=True))
        if data is None:
            return fail(problem, 400)
        log.info("Matching branch=%s subjects=%d", data["branch"], len(data["grades"]))
        result = predict_career(data)
        if "error" in result:
            return jsonify(result), 400
        # A record is kept only when the student supplies an email address.
        if data["email"]:
            try:
                database.save_student_assessment(
                    email=data["email"],
                    full_name=data["name"],
                    branch=data["branch"],
                    academic_year=data["academic_year"],
                    grades=data["grades"],
                    predicted_role=result["prediction"],
                    pillar_stats=result["pillar_stats"],
                    roadmap=result["roadmap"],
                )
                result["saved"] = True
            except Exception:
                log.exception("Could not save the assessment")
        return jsonify(result)

    @app.get("/api/student/history")
    def history():
        refused = require_admin()
        if refused:
            return refused
        profile = database.get_student_profile_and_history(request.args.get("email", "").strip())
        return jsonify({"data": profile}) if profile else fail("Student not found", 404)

    @app.get("/api/analytics")
    def analytics():
        return require_admin() or jsonify({"data": database.get_platform_analytics()})

    static = Path(settings["STATIC_DIR"])
    if static.is_dir():

        @app.get("/")
        @app.get("/<path:name>")
        def page(name="index.html"):
            if name.startswith("api/"):
                return fail("Not found", 404)
            return send_from_directory(static, name)

    return app
"""Run from the repository root:  python -m pytest ml_engine -q"""
import json
import re
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))

import api
import database
import scoring as pl
from roadmaps import ROADMAPS, ROLE_INFO  # noqa: E402

SYLLABUS_JS = Path(__file__).resolve().parent.parent / "Frontend" / "src" / "data" / "syllabus.js"


def syllabus_by_branch():
    """Read the branch -> semester -> subjects table out of syllabus.js."""
    text = SYLLABUS_JS.read_text(encoding="utf-8")
    text = text[text.index("BRANCH_SYLLABUS"):]
    out, branch = {}, None
    for line in text.splitlines():
        m = re.match(r'\s{4}"([^"]+)":\s*\{', line)
        if m:
            branch = m.group(1)
            out[branch] = []
            continue
        if branch and re.match(r'\s{8}"Sem \d"', line):
            out[branch] += re.findall(r'"([^"]+)"', line.split(":", 1)[1])
    return out


NEUTRAL = re.compile(r"elective|project|seminar|internship|induction|skill development course$", re.I)


@pytest.mark.parametrize("name,branch,expected", [
    ("Operating Systems Lab", "CSE AI-ML", "systems"),
    ("Database Management Systems", "CSE", "systems"),
    ("Engineering Chemistry Laboratory", "CSE", "science"),
    ("Applied Physics Laboratory", "ECE", "science"),
    ("Programming for Problem Solving Laboratory", "CSE", "coding"),
    ("Data Structures Lab", "CSE", "coding"),
    ("Gender Sensitization Lab", "CSE", "theory"),
    ("English Language and Communication Skills Laboratory", "CSE", "theory"),
    ("Advanced English Communication Skills Lab", "ECE", "theory"),
    ("Business Economics & Financial Analysis", "CSE", "theory"),
    ("Machine Learning", "CSE AI-ML", "systems"),
    ("Analog and Digital Communications", "ECE", "hardware"),
    ("Advanced Communication Laboratory", "ECE", "hardware"),
    ("Network analysis and Synthesis", "ECE", "hardware"),
    ("Digital Signal Processing", "ECE", "hardware"),
    ("Data Communications and Computer Networks", "CSE IT", "systems"),
    ("Fluid Mechanics", "Civil", "civil_core"),
    ("Fluid Mechanics and Hydraulic Machines", "Mechanical", "mechanical_core"),
    ("Thermodynamics", "Mechanical", "mechanical_core"),
    ("Strength of Materials Laboratory", "Civil", "civil_core"),
    ("Matrices and Calculus", "CSE", "math"),
    ("Engineering Graphics", "Mechanical", "design"),
    ("Professional Elective - III Lab", "CSE", None),
    ("Open Elective-I", "CSE", None),
    ("Project Stage - I", "CSE", None),
])
def test_subject_classification(name, branch, expected):
    assert pl.classify_subject(name, branch) == expected


def test_every_subject_is_classified_or_deliberately_neutral():
    stray = []
    for branch, subjects in syllabus_by_branch().items():
        for s in subjects:
            if pl.classify_subject(s, branch) is None and not NEUTRAL.search(s):
                stray.append(f"{branch}: {s}")
    assert not stray, "unclassified subjects: " + "; ".join(sorted(set(stray)))


def test_syllabus_file_was_read():
    table = syllabus_by_branch()
    assert set(table) == {"CSE", "CSE AI-ML", "CSE IT", "CSE Data Science", "ECE", "Mechanical", "Civil"}
    assert sum(len(v) for v in table.values()) == 451


def all_grades(branch, grade):
    return {s: grade for s in syllabus_by_branch()[branch]}


def test_a_lab_does_not_count_as_coding():
    res = pl.predict_career({"branch": "ECE", "grades": {
        "Engineering Chemistry Laboratory": "10", "Applied Physics Laboratory": "10"}})
    assert res["pillar_counts"]["coding"] == 0
    assert res["pillar_counts"]["science"] == 2


def test_result_shape_and_relevant_pillars():
    res = pl.predict_career({"branch": "CSE AI-ML", "grades": all_grades("CSE AI-ML", "9")})
    assert res["prediction"] in ROADMAPS
    assert len(res["roadmap"]) == 6
    assert set(res["pillar_stats"]) == set(pl.FEATURES)
    assert "civil_core" not in res["relevant_pillars"]
    assert "coding" in res["relevant_pillars"]
    assert all(0 <= v <= 100 for v in res["pillar_stats"].values())


@pytest.mark.parametrize("branch", ["CSE", "CSE AI-ML", "CSE IT", "CSE Data Science", "ECE", "Mechanical", "Civil"])
def test_every_branch_gets_a_prediction(branch):
    for g in ("10", "7", "5"):
        res = pl.predict_career({"branch": branch, "grades": all_grades(branch, g)})
        assert "error" not in res, res
        assert res["prediction"] in ROADMAPS


@pytest.mark.parametrize("branch", list(pl.ROLES_BY_BRANCH))
def test_role_is_allowed_for_the_branch(branch):
    subjects = syllabus_by_branch()[branch]
    for grade in ("10", "8", "6", "4"):
        res = pl.predict_career({"branch": branch, "grades": {s: grade for s in subjects}})
        assert res["prediction"] in pl.ROLES_BY_BRANCH[branch]


def test_every_role_in_the_branch_table_has_a_roadmap():
    for roles in pl.ROLES_BY_BRANCH.values():
        for role in roles:
            assert role in pl.ROLES_BY_BRANCH["ECE"] + pl.ROLES_BY_BRANCH["Mechanical"] + pl.ROLES_BY_BRANCH["Civil"]
            assert role in ROADMAPS


def test_letter_grades_and_numbers_agree():
    a = pl.predict_career({"branch": "CSE", "grades": {"Data Structures": "A+"}})
    b = pl.predict_career({"branch": "CSE", "grades": {"Data Structures": "9"}})
    assert a["pillar_stats"] == b["pillar_stats"]


def test_bad_input_is_rejected_not_guessed():
    assert "error" in pl.predict_career({"branch": "CSE", "grades": {}})
    assert "error" in pl.predict_career({"branch": "CSE", "grades": {"Data Structures": "Z"}})
    assert "error" in pl.predict_career({"branch": "CSE", "grades": {"Data Structures": "11"}})
    assert "error" in pl.predict_career({"branch": "CSE", "grades": {"Open Elective-I": "9"}})


@pytest.fixture
def saved(monkeypatch):
    records = []
    monkeypatch.setattr(database, "save_student_assessment", lambda **kw: records.append(kw) or 1)
    return records


@pytest.fixture
def client(tmp_path):
    (tmp_path / "index.html").write_text("<!doctype html><title>page</title>", encoding="utf-8")
    app = api.create_app({"STATIC_DIR": str(tmp_path), "ADMIN_TOKEN": "", "RATE_LIMIT_PER_MINUTE": 0})
    app.config["TESTING"] = True
    return app.test_client()


BODY = {"branch": "CSE", "grades": {"Data Structures": "9"}}


@pytest.mark.parametrize("path", ["/api/predict", "/predict"])
def test_predict_does_not_store_a_student_without_email(client, saved, path):
    r = client.post(path, json=BODY)
    assert r.status_code == 200
    assert saved == [] and "saved" not in r.get_json()
    assert len(r.get_json()["phases"]) == 6
    assert r.get_json()["matches"][0]["role"] == r.get_json()["prediction"]


def test_predict_stores_when_email_is_given(client, saved):
    r = client.post("/api/predict", json={**BODY, "email": "a@college.in"})
    assert r.status_code == 200 and r.get_json()["saved"] is True
    assert saved[0]["email"] == "a@college.in"


@pytest.mark.parametrize(
    "body",
    [
        None,
        [],
        {"branch": "Astrology", "grades": {"x": "9"}},
        {"branch": "CSE", "grades": {}},
        {"branch": "CSE", "grades": ["Data Structures"]},
        {"branch": "CSE", "grades": {"Data Structures": {"nested": 1}}},
        {"branch": "CSE", "grades": {f"Subject {i}": "9" for i in range(121)}},
        {**BODY, "email": "not-an-address"},
    ],
)
def test_bad_requests_are_refused(client, saved, body):
    r = client.post("/api/predict", json=body)
    assert r.status_code == 400 and r.get_json()["error"]
    assert saved == []


def test_oversized_body_is_refused(client):
    r = client.post("/api/predict", data="x" * 70_000, content_type="application/json")
    assert r.status_code in (400, 413)


def test_errors_do_not_leak_exception_text(client, monkeypatch):
    def boom(_):
        raise RuntimeError("secret internal detail")

    monkeypatch.setattr(api, "predict_career", boom)
    r = client.post("/api/predict", json=BODY)
    assert r.status_code == 500
    assert "secret internal detail" not in json.dumps(r.get_json())


def test_stored_records_are_private_by_default(client):
    assert client.get("/api/student/history?email=a@college.in").status_code == 404
    assert client.get("/api/analytics").status_code == 404


def test_admin_token_opens_records(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "get_platform_analytics", lambda: {"total_students": 0})
    client = api.create_app({"ADMIN_TOKEN": "s3cret-token", "STATIC_DIR": str(tmp_path)}).test_client()
    assert client.get("/api/analytics").status_code == 401
    assert client.get("/api/analytics", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.get("/api/analytics", headers={"Authorization": "Bearer s3cret-token"}).status_code == 200


def test_rate_limit(tmp_path, saved):
    client = api.create_app({"RATE_LIMIT_PER_MINUTE": 2, "STATIC_DIR": str(tmp_path)}).test_client()
    assert [client.post("/api/predict", json=BODY).status_code for _ in range(3)] == [200, 200, 429]


def test_role_catalogue_is_complete(client):
    roles = client.get("/api/roles").get_json()["roles"]
    assert {r["name"] for r in roles} == set(ROADMAPS) == set(ROLE_INFO)
    assert len({r["slug"] for r in roles}) == len(roles)
    for role in roles:
        assert role["branches"], role["name"]
        assert all(p["title"] and p["items"] and p["milestone"] for p in role["phases"])


def test_page_headers(client):
    r = client.get("/")
    assert r.status_code == 200 and "script-src 'self'" in r.headers["Content-Security-Policy"]
    assert client.get("/api/nothing").status_code == 404
    assert client.get("/../api.py").status_code == 404


def test_rate_limit_separates_visitors_behind_a_proxy():
    from api import create_app

    app = create_app({"TRUSTED_PROXIES": 1, "RATE_LIMIT_PER_MINUTE": 1})
    client = app.test_client()
    send = lambda ip: client.post("/api/predict", json={}, headers={"X-Forwarded-For": ip}).status_code  # noqa: E731
    assert send("203.0.113.1") == 400
    assert send("203.0.113.1") == 429
    assert send("203.0.113.2") == 400


def test_areas_match_the_scoring_rules():
    from api import create_app

    client = create_app().test_client()
    names = ["Data Structures", "Engineering Chemistry Laboratory", "Fluid Mechanics", "Induction Programme"]
    areas = client.post("/api/areas", json={"branch": "Civil", "subjects": names}).get_json()["areas"]
    assert areas == dict(zip(names, ["coding", "science", "civil_core", None], strict=True))
    assert client.post("/api/areas", json={"subjects": "Physics"}).status_code == 400
    assert client.post("/api/areas", json={"subjects": ["x" * 201]}).status_code == 400


def test_every_role_has_a_profile():
    from api import create_app

    roles = create_app().test_client().get("/api/roles").get_json()["roles"]
    assert len(roles) == 11
    assert all(len(role["profile"]) == 9 and max(role["profile"].values()) > 50 for role in roles)

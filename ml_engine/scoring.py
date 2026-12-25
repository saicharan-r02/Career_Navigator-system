import re
from typing import Any

import pandas as pd
from sklearn.ensemble import RandomForestClassifier

from roadmaps import ROADMAPS, parse_phase

G_P = {'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'P': 4, 'F': 0}

FEATURES = ['coding', 'math', 'hardware', 'systems', 'theory', 'science', 'design', 'mechanical_core', 'civil_core']

PILLARS = {
    'coding': ['programming', 'java', 'python', 'data structures', 'node js', 'react js', 'django', 'prolog', 'lisp', 'pyswip', 'problem solving', 'software', 'flutter', 'ui design', 'algorithm', 'object oriented', 'devops', 'elements of computer science'],
    'math': ['calculus', 'matrices', 'differential', 'statistic', 'discrete', 'mathematics', 'probability', 'numerical', 'complex variables', 'stochastic', 'foundations', 'analysis'],
    'hardware': ['electrical', 'electronics', 'electronic', 'devices', 'circuits', 'logic design', 'microprocessor', 'analog', 'signals', 'signal processing', 'electromagnetic', 'transmission', 'communication', 'ic applications', 'microcontrollers', 'iot', 'iot architectures', 'internet of things', 'antennas', 'vlsi', 'microwave', 'embedded', 'instrumentation', 'control systems', 'network analysis'],
    'systems': ['database', 'database management', 'dbms', 'operating systems', 'visualization', 'r programming', 'power bi', 'sql', 'organization', 'architecture', 'simulation', 'networks', 'computer networks', 'data communications', 'cryptography', 'security', 'compiler', 'automata', 'big data', 'cloud', 'spark', 'machine learning', 'artificial intelligence', 'data science', 'analytics', 'deep learning', 'natural language', 'knowledge representation', 'nature inspired'],
    'theory': ['economics', 'english', 'sensitization', 'constitution', 'ethics', 'management', 'gender', 'communication skills', 'rights', 'intellectual property', 'professional practice'],
    'science': ['chemistry', 'physics', 'environmental science', 'biology'],
    'design': ['graphics', 'workshop', 'cad', 'cam', 'drawing', 'drafting', 'aided design', 'metrology', 'modelling'],
    'mechanical_core': ['thermodynamics', 'mechanics', 'metallurgy', 'production', 'thermal', 'kinematics', 'machine members', 'heat transfer', 'refrigeration', 'dynamics', 'machine tools', 'fluid', 'finite element', 'operations research', 'material science'],
    'civil_core': ['surveying', 'concrete', 'structural', 'geotechnical', 'transportation', 'hydrology', 'foundation', 'building materials', 'geology', 'strength of materials', 'hydraulics', 'quantity survey', 'project management', 'applied mechanics', 'water resources', 'environmental engineering', 'elements of civil', 'civil engineering software'],
}

_CS_ROLES = [
    'Full Stack Web Engineer (MERN/Next.js)', 'Data Scientist & Analytics Lead', 'DevOps & Platform Engineer',
    'Generative AI & LLM Engineer', 'Quantitative Analyst', 'IoT & Robotics Systems Architect',
]

# Roles each branch can be matched to. Edit this table to change what a branch can get.
ROLES_BY_BRANCH = {
    'CSE': _CS_ROLES,
    'CSE AI-ML': _CS_ROLES,
    'CSE IT': _CS_ROLES,
    'CSE Data Science': _CS_ROLES,
    'ECE': _CS_ROLES + ['VLSI & Chip Design Engineer'],
    'Mechanical': ['Robotic Manufacturing & Industry 4.0', 'Aerospace & Fluid Dynamics Researcher',
                   'IoT & Robotics Systems Architect', 'Data Scientist & Analytics Lead', 'Quantitative Analyst'],
    'Civil': ['Smart City & Urban Infrastructure Planner', 'Geotechnical & Foundation Expert',
              'Data Scientist & Analytics Lead', 'Quantitative Analyst'],
}

# The two "core" pillars follow the branch: fluid mechanics is a civil subject for a
# Civil student and a mechanical subject for a Mechanical student.
_BRANCH_CORE = {'Civil': 'civil_core', 'Mechanical': 'mechanical_core'}

_LAB_WORD = re.compile(r"\b(laboratory|lab)\b")


def _normalize(name):
    s = _LAB_WORD.sub(" ", name.lower())
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    return " " + re.sub(r"\s+", " ", s).strip()


_PATTERNS = [(pillar, kw, re.compile(r"(?<![a-z0-9])" + re.escape(kw))) for pillar, kws in PILLARS.items() for kw in kws]


def classify_subject(name, branch=None):
    """Return the pillar a subject belongs to, or None if it carries no skill signal."""
    s = _normalize(name)
    best, best_len = None, 0
    for pillar, kw, rx in _PATTERNS:
        if len(kw) > best_len and rx.search(s):
            best, best_len = pillar, len(kw)
    core = _BRANCH_CORE.get(branch or "")
    if core and best in ('mechanical_core', 'civil_core'):
        best = core
    return best


# The hand-written example profiles the matcher learns from, one column per profile.
TRAINING = {
    'coding':          [95, 85, 40, 30, 60, 50, 80, 20, 15, 10, 90, 45, 30, 95],
    'math':            [90, 80, 50, 40, 95, 60, 60, 75, 85, 70, 60, 50, 40, 95],
    'hardware':        [20, 30, 95, 85, 40, 30, 30, 20, 10, 10, 25, 90, 40, 20],
    'systems':         [70, 80, 40, 30, 60, 95, 50, 30, 20, 15, 85, 40, 20, 90],
    'theory':          [40, 50, 30, 90, 50, 40, 40, 60, 50, 50, 40, 30, 90, 40],
    'science':         [60, 60, 50, 40, 60, 70, 50, 90, 70, 80, 60, 50, 40, 50],
    'design':          [40, 50, 40, 90, 50, 40, 60, 85, 95, 90, 50, 40, 85, 40],
    'mechanical_core': [10, 10, 30, 10, 10, 10, 10, 95, 10, 10, 10, 20, 10, 10],
    'civil_core':      [10, 10, 10, 10, 10, 10, 10, 10, 95, 90, 10, 10, 10, 10],
    'target': [
        'Generative AI & LLM Engineer',
        'Generative AI & LLM Engineer',
        'IoT & Robotics Systems Architect',
        'DevOps & Platform Engineer',
        'Quantitative Analyst',
        'DevOps & Platform Engineer',
        'Full Stack Web Engineer (MERN/Next.js)',
        'Aerospace & Fluid Dynamics Researcher',
        'Smart City & Urban Infrastructure Planner',
        'Geotechnical & Foundation Expert',
        'Full Stack Web Engineer (MERN/Next.js)',
        'VLSI & Chip Design Engineer',
        'Robotic Manufacturing & Industry 4.0',
        'Data Scientist & Analytics Lead'
    ]
}


def role_profiles():
    """The average example profile of each role, as scores out of 100 per skill area."""
    d = pd.DataFrame(TRAINING)
    return {role: {f: round(float(v), 1) for f, v in row.items()} for role, row in d.groupby('target')[FEATURES].mean().iterrows()}


def train_m():
    d = pd.DataFrame(TRAINING)
    model = RandomForestClassifier(n_estimators=500, random_state=42)
    model.fit(d[FEATURES], d['target'])
    return model


GLOBAL_MODEL = train_m()


def grade_points(grade):
    """Grade point for '10', 9, 'A+' and so on. Raises ValueError for anything else."""
    text = str(grade).strip()
    if text.isdigit() and 0 <= int(text) <= 10:
        return int(text)
    if text in G_P:
        return G_P[text]
    raise ValueError(f"unrecognised grade {grade!r}")


def rank_roles(stats, branch=None):
    """Roles allowed for the branch, most similar first, with their share of the forest's vote."""
    x = pd.DataFrame([[stats[p] for p in FEATURES]], columns=FEATURES)
    proba = GLOBAL_MODEL.predict_proba(x)[0]
    allowed = set(ROLES_BY_BRANCH.get(branch or "", GLOBAL_MODEL.classes_))
    ranked = sorted(zip(proba, GLOBAL_MODEL.classes_, strict=True), key=lambda t: -t[0])
    kept = [(str(role), float(p)) for p, role in ranked if role in allowed]
    total = sum(p for _, p in kept) or 1.0
    return [(role, p / total) for role, p in kept]


def predict_career(user_data) -> dict[str, Any]:
    grades = user_data.get('grades') or {}
    branch = user_data.get('branch')
    if not grades:
        return {"error": "No grades provided"}

    scores = {p: [] for p in PILLARS}
    for subject, grade in grades.items():
        try:
            points = grade_points(grade)
        except ValueError:
            return {"error": f"Unrecognised grade for {subject}"}
        pillar = classify_subject(subject, branch)
        if pillar:
            scores[pillar].append(points * 10)

    stats = {p: round(sum(v) / len(v), 2) if v else 0 for p, v in scores.items()}
    counts = {p: len(v) for p, v in scores.items()}
    if not any(counts.values()):
        return {"error": "None of these subjects count towards a skill area"}

    ranked = rank_roles(stats, branch)
    prediction = ranked[0][0]
    return {
        "prediction": prediction,
        "matches": [{"role": role, "share": round(share, 3)} for role, share in ranked[:3]],
        "roadmap": ROADMAPS[prediction],
        "phases": [parse_phase(text) for text in ROADMAPS[prediction]],
        "pillar_stats": stats,
        "pillar_counts": counts,
        "relevant_pillars": [p for p in FEATURES if counts[p] > 0],
    }
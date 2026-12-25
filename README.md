# Career Navigator

Career Navigator turns an engineering student's grades into a landscape. Each skill area is a mountain whose height is the student's average in it, and each career role is a flag. The page draws a trail to the role the results resemble most, shows the six-phase roadmap as camps on a climb, and exports it as a PDF.

## Live app and demo

- **Live application:** [Open Career Navigator](https://career-navigator-system.vercel.app/)
- **Working demo and sample output:** 
![Watch the recorded walkthrough (MP4)](docs/demo/Career-Navigator-new-design.mp4)

![The map](docs/screenshots/01-home.png)

| Grades raise the land | A role's shape laid over it |
| --- | --- |
| ![Grade entry](docs/screenshots/03-grades.png) | ![Role page](docs/screenshots/02-roles.png) |

| Result | The climb |
| --- | --- |
| ![Result](docs/screenshots/04-result.png) | ![Roadmap camps](docs/screenshots/05-road.png) |

It covers seven branches (CSE, CSE AI-ML, CSE IT, CSE Data Science, ECE, Mechanical, Civil) and 11 roles.

## How a result is produced

1. Every subject is assigned to one of nine skill areas by keyword. A lab counts with its theory subject. Electives, projects, seminars and the induction programme are not counted.
2. A skill area's score is the mean of (grade point x 10) over its subjects.
3. A random forest compares the nine scores with example profiles. Only roles that fit the student's branch can come back (`ROLES_BY_BRANCH` in `ml_engine/scoring.py`).

The map is drawn on a canvas in the browser, with no map or 3D library. Drag it, or use the two buttons, to turn it. Every flag is also reachable as a link in the list under the map.

## What the model is, and is not

The model is trained on 14 example profiles written by hand for this project. It has not seen student records or placement data. The result says which example profile your grades resemble. It does not predict hiring, and the roadmaps are fixed text per role.

## Run it locally

Python 3.10 or newer and Node 22.12 or newer.

```bash
python -m pip install -r ml_engine/requirements.txt
npm install                      # root: starts both processes together
npm --prefix Frontend install
npm run dev                      # API on :5000, page on http://localhost:5173
```

To serve everything from one process, as in production:

```bash
npm --prefix Frontend run build
python ml_engine/predict_logic.py    # http://127.0.0.1:5000
```

## Deploy

`Dockerfile` builds the page and serves it with the API through gunicorn. `render.yaml` describes it for Render.

```bash
docker build -t career-navigator .
docker run -p 5000:5000 -v career-data:/data career-navigator
```

Settings are environment variables, listed in `.env.example`. Without a persistent disk mounted at `/data`, saved records are lost on every redeploy.

## Checks

```bash
python -m pip install -r ml_engine/requirements-dev.txt
ruff check ml_engine
python -m pytest ml_engine -q
cd Frontend && npm run lint && npm test && npm run build
```

`.github/workflows/ci.yml` runs the same steps.

## API

| Route | Purpose |
| --- | --- |
| `GET /api/roles` | Roles, their branches and phases |
| `POST /api/predict` | Match a set of grades |
| `POST /api/areas` | Which skill area each subject belongs to |
| `GET /healthz` | Health check |
| `GET /api/student/history?email=` | Stored results. Needs `ADMIN_TOKEN` |
| `GET /api/analytics` | Counts. Needs `ADMIN_TOKEN` |

```json
{
  "branch": "CSE",
  "academic_year": "Year 3, Semester 1",
  "email": "optional@example.com",
  "grades": { "Data Structures": "9", "Operating Systems": "8" }
}
```

Grades are 0 to 10, or O, A+, A, B+, B, C, P, F. The two admin routes answer 404 until `ADMIN_TOKEN` is set, then need `Authorization: Bearer <token>`. Predictions are limited to 30 a minute per visitor.

## Data

A record is stored only when the student gives an email address. It goes to SQLite (`DATABASE_PATH`), which is not encrypted. Milestone ticks and the grade draft stay in the student's browser.

## Layout

```
Frontend/src/
  views/        Home, Assess (grades), Road (result), Role
  components/   the map and the climb
  map/          terrain maths and canvas drawing
  lib/          API calls, grade handling, progress, PDF
  data/         subjects per branch and semester
ml_engine/
  api.py        Flask app and security headers
  scoring.py    subject classification and the model
  roadmaps.py   role summaries and phases
  database.py   stored assessments
```

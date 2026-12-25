# Career Navigator: how to apply

This is the complete new version. It replaces every earlier Career Navigator zip.

## Steps

1. Keep a copy of your current project.
2. Delete the files listed below.
3. Unzip over your project folder and say yes to replacing files.
4. Run:

```bash
python -m pip install -r ml_engine/requirements-dev.txt
python -m pytest ml_engine -q          # expect 67 passed

npm --prefix Frontend install
npm --prefix Frontend test             # expect 11 passed
npm --prefix Frontend run build
python ml_engine/predict_logic.py      # open http://127.0.0.1:5000
```

## Delete

- `Frontend/src/App.css`, `index.css`, `App.test.js`, `setupTests.js`, `reportWebVitals.js`, `index.js`, `styles.css` (unzipping brings a new `styles.css`)
- `Frontend/src/components/GradeForm.js`
- `Frontend/public/` (the whole folder)
- `Frontend/build/` and `Frontend/node_modules/` if present
- `Backend/` (the whole folder)
- `Frontend/src/components/Art.jsx`, `Carousel.jsx`, `Charts.jsx`, `Reveal.jsx` if you pasted the earlier Career-Navigator-app zip
- The eight `...-fig-1.png` to `...-fig-8.png` files in the project root
- `docs/screenshots/01-programme.png`, `02-grades.png`, `03-result.png` if you pasted the earlier zip
- `ml_engine/career_navigator.db` if nothing in it matters. The old code filled it with made-up `student_<time>@campus.edu` rows.

## What changed

- New interface built around one idea: your grades raise a landscape. Skills are mountains, careers are flags, and the roadmap is a climb with six camps. You can turn the map, pick a flag, and lay a role's shape over your own land to see the gap.
- A new API route, `/api/areas`, tells the page which mountain each subject belongs to, so the land rises while grades are being entered.
- Create React App is replaced by Vite. `REACT_APP_API_URL` is now `VITE_API_URL`.
- The API is split into `api.py`, `scoring.py`, `roadmaps.py`. `predict_logic.py` only starts it.
- Security: input limits, rate limit, security headers, and stored records are private unless `ADMIN_TOKEN` is set.
- The unused milestone toggle route was removed. Ticks are kept in the browser.
- Added `Dockerfile`, `render.yaml`, CI.

## If you host the page and API separately

Set `VITE_API_URL` when building the page, `ALLOWED_ORIGINS` on the API, and set the static host's output folder to `Frontend/dist`. Hosting both with the `Dockerfile` avoids all of this.

## Checked, and not checked

- Checked: 67 API tests, 11 page tests, lint, build, and a click-through in Chrome against the real API at desktop and phone widths, including the PDF download.
- Not checked: Docker build, the CI run, a Render deploy, a real phone.

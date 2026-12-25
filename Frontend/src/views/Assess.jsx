import { useEffect, useMemo, useState } from 'react'
import Land from '../components/Land.jsx'
import { getAreas, predict } from '../lib/api.js'
import { load, save } from '../lib/store.js'
import { BRANCHES, GRADE_OPTIONS, YEAR_OPTIONS, buildPayload, fillBlanks, groupsFor, keyOf, summarise, yearLabel } from '../lib/grades.js'
import { areaScores } from '../map/terrain.js'
import { useFlags } from '../lib/useFlags.js'

const semName = (sem) => sem.replace('Sem', 'Semester')
const centre = () => ({ x: 0.5, y: 0.56, size: 1.05 })

export default function Assess({ initialBranch, roles, onResult }) {
  const [draft, setDraft] = useState(() => {
    const stored = load('draft', {})
    const branch = BRANCHES.includes(initialBranch) ? initialBranch : BRANCHES.includes(stored.branch) ? stored.branch : 'CSE'
    return { branch, year: YEAR_OPTIONS.includes(stored.year) ? stored.year : '3-1', entered: stored.branch === branch ? stored.entered || {} : {} }
  })
  const [email, setEmail] = useState('')
  const [tab, setTab] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [areas, setAreas] = useState({})
  const { branch, year, entered } = draft
  const flags = useFlags(roles)

  useEffect(() => save('draft', draft), [draft])

  const groups = useMemo(() => groupsFor(branch, year), [branch, year])

  // ask the server once per programme which mountain each subject belongs to
  useEffect(() => {
    let current = true
    const names = buildPayload(groups, Object.fromEntries(groups.flatMap((g) => g.subjects.map((s) => [keyOf(g.sem, s), '1']))))
    getAreas(branch, Object.keys(names))
      .then((a) => current && setAreas(a))
      .catch((e) => current && setError(e.message))
    return () => {
      current = false
    }
  }, [branch, groups])

  const payload = useMemo(() => buildPayload(groups, entered), [groups, entered])
  const scores = useMemo(() => areaScores(areas, payload), [areas, payload])
  const totals = summarise(groups, entered)
  const group = groups[Math.min(tab, groups.length - 1)]
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const emailOk = !email.trim() || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email.trim())

  const submit = async () => {
    setError('')
    setBusy(true)
    try {
      const body = { branch, academic_year: yearLabel(year), grades: payload }
      if (email.trim()) body.email = email.trim()
      const result = await predict(body)
      onResult({ result, branch, year })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <section className="survey">
      <div className="survey-map">
        <Land data={{ scores, flags, focus: null, labels: true }} centre={centre} label={`Your skill land from ${totals.graded} graded subjects`} />
        <p className="survey-count">
          <b>{totals.graded}</b> of {totals.total} subjects graded
          {totals.graded > 0 && <span> · average {totals.average.toFixed(1)}</span>}
        </p>
      </div>

      <div className="survey-form">
        <h1>Raise your land</h1>
        <div className="pickers">
          <label>
            Branch
            <select value={branch} onChange={(e) => (set({ branch: e.target.value, entered: {} }), setTab(0))}>
              {BRANCHES.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
          <label>
            You are in
            <select value={year} onChange={(e) => (set({ year: e.target.value }), setTab(0))}>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {yearLabel(y)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="sem-tabs" role="group" aria-label="Semesters">
          {groups.map((g, i) => {
            const s = summarise([g], entered)
            return (
              <button key={g.sem} type="button" aria-pressed={g === group} onClick={() => setTab(i)}>
                {semName(g.sem)}
                <small>
                  {s.graded}/{s.total}
                </small>
                <i style={{ width: `${(s.graded / s.total) * 100}%` }} />
              </button>
            )
          })}
        </div>

        {group && (
          <>
            <div className="fill-row">
              <span>Fill blanks in this semester with</span>
              {GRADE_OPTIONS.slice(0, 5).map((o) => (
                <button key={o.value} type="button" className="chip" onClick={() => set({ entered: fillBlanks(entered, group, o.value) })}>
                  {o.letter}
                </button>
              ))}
            </div>
            <ul className="subjects" key={group.sem}>
              {group.subjects.map((subject) => {
                const key = keyOf(group.sem, subject)
                return (
                  <li key={subject} className={entered[key] ? 'graded' : ''}>
                    <span id={`s-${key}`}>{subject}</span>
                    <div className="grade-chips" role="group" aria-labelledby={`s-${key}`}>
                      {GRADE_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          aria-pressed={entered[key] === o.value}
                          title={`${o.letter} is ${o.value} points`}
                          onClick={() => set({ entered: { ...entered, [key]: entered[key] === o.value ? '' : o.value } })}
                        >
                          {o.letter}
                        </button>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}

        {tab < groups.length - 1 && (
          <button type="button" className="btn quiet" onClick={() => setTab(tab + 1)}>
            Next: {semName(groups[tab + 1].sem)} →
          </button>
        )}

        <label className="field">
          Email <span>(optional)</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!emailOk} />
          <small>Leave it empty and the server stores nothing.</small>
        </label>

        {error && (
          <p className="banner" role="alert">
            {error}
          </p>
        )}

        <div className="dock">
          <span>{totals.graded === 0 ? 'Grade a subject to see land appear' : 'Ready when you are'}</span>
          <button type="button" className="btn" disabled={busy || totals.graded === 0 || !emailOk} onClick={submit}>
            {busy ? 'Surveying…' : 'Find my flag'}
          </button>
        </div>
      </div>
    </section>
  )
}

import { useState } from 'react'
import Climb from '../components/Climb.jsx'
import Land from '../components/Land.jsx'
import { skillRows } from '../lib/roles.js'
import { completed, streak } from '../lib/progress.js'
import { yearLabel } from '../lib/grades.js'
import { useFlags } from '../lib/useFlags.js'

const centre = (w) => (w > 900 ? { x: 0.68, y: 0.56, size: 0.98 } : { x: 0.5, y: 0.56, size: 1.02 })

export default function Road({ saved, roles, done, onToggle, onReset }) {
  const [pdfBusy, setPdfBusy] = useState(false)
  const [compare, setCompare] = useState(null)
  const flags = useFlags(roles)

  if (!saved) {
    return (
      <section className="empty">
        <h1>No land yet</h1>
        <p>Grade a few subjects and your map and climb appear here.</p>
        <a className="btn big" href="#/start">
          Raise my land
        </a>
      </section>
    )
  }

  const { result, branch, year } = saved
  const matched = roles?.find((r) => r.name === result.prediction)
  const against = roles?.find((r) => r.name === compare)
  const rows = skillRows(result)
  const count = completed(done)
  const days = streak(done)

  const exportPdf = async () => {
    setPdfBusy(true)
    const { downloadPdf } = await import('../lib/pdf.js')
    downloadPdf(saved)
    setPdfBusy(false)
  }

  return (
    <>
      <section className="hero result">
        <Land
          data={{ scores: result.pillar_stats, flags, focus: (against || matched)?.slug || null, ghost: against?.profile || null, trail: !against, labels: true }}
          centre={centre}
          label={`Your skill land with a trail to ${result.prediction}`}
        />
        <div className="hero-words">
          <p className="kicker">
            Your flag · {branch} · {yearLabel(year)}
          </p>
          <h1>{result.prediction}</h1>
          {matched && <p>{matched.summary}</p>}
          <div className="row">
            <button type="button" className="btn" onClick={exportPdf} disabled={pdfBusy}>
              {pdfBusy ? 'Preparing…' : 'Download PDF'}
            </button>
            <button type="button" className="btn quiet" onClick={onReset}>
              Start again
            </button>
          </div>
        </div>
        {result.matches && (
          <div className="now">
            <p className="kicker">Lay a role’s shape over your land</p>
            <div className="overlays">
              {result.matches.map((m) => (
                <button key={m.role} type="button" aria-pressed={compare === m.role} onClick={() => setCompare(compare === m.role ? null : m.role)}>
                  <b>{Math.round(m.share * 100)}%</b> {m.role}
                </button>
              ))}
            </div>
            <p className="hint">
              {against ? 'The pink net is what this role’s example profile asks for. Where it stands above your land is the gap.' : 'Percentages are the model’s vote among roles open to your branch.'}
            </p>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Your climb</h2>
          <p>
            {count} of {result.phases.length} milestones{days > 0 && ` · ${days}-day streak`}
          </p>
        </div>
        <Climb key={result.prediction} phases={result.phases} done={done} onToggle={onToggle} />
        <p className="hint">Ticks are kept in this browser.</p>
      </section>

      <section className="section">
        <h2>Your mountains</h2>
        <table className="scores">
          <thead>
            <tr>
              <th scope="col">Skill area</th>
              <th scope="col">Height</th>
              <th scope="col">Subjects</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  {r.label}
                  <i style={{ width: `${r.score}%` }} aria-hidden="true" />
                </td>
                <td>{Math.round(r.score)}</td>
                <td>{r.subjects}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint">A starting point, not a forecast. Talk to a faculty advisor or someone in the field before you commit.</p>
      </section>
    </>
  )
}

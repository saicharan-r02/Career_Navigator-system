import { useState } from 'react'

const climbed = (done, count) => {
  let n = 0
  while (n < count && done[n]) n += 1
  return n
}

/** The roadmap as a mountain to climb: one camp per phase, higher is later. */
export default function Climb({ phases, done = null, onToggle }) {
  const [open, setOpen] = useState(() => (done ? Math.min(climbed(done, phases.length), phases.length - 1) : 0))
  const camps = phases.map((_, i) => ({
    x: 70 + (i * 860) / (phases.length - 1),
    y: 250 - (i / (phases.length - 1)) ** 1.15 * 190 - (i % 2) * 14,
  }))
  const ridge = [{ x: 28, y: 282 }, ...camps, { x: 1000, y: 34 }]
  const line = ridge.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
  const at = done ? climbed(done, phases.length) : 0
  const here = at ? camps[at - 1] : ridge[0]
  const phase = phases[open]

  return (
    <div className="climb">
      <div className="ridge">
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M0 290 ${line.slice(0).replace('M', 'L')} L1000 300 L0 300Z`} className="ridge-rock" />
          <path d={line} className="ridge-path" />
          {done && <path d={ridge.slice(0, at + 1).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')} className="ridge-done" />}
        </svg>
        {camps.map((camp, i) => (
          <button
            key={phases[i].title}
            type="button"
            className={`camp ${done?.[i] ? 'done' : ''}`}
            style={{ left: `${camp.x / 10}%`, top: `${camp.y / 3}%` }}
            aria-pressed={i === open}
            aria-label={`Camp ${i + 1}: ${phases[i].title}${done?.[i] ? ', done' : ''}`}
            onClick={() => setOpen(i)}
          >
            {done?.[i] ? '✓' : i + 1}
          </button>
        ))}
        {done && (
          <span className="climber" style={{ left: `${here.x / 10}%`, top: `${here.y / 3}%` }} aria-hidden="true">
            you
          </span>
        )}
      </div>

      <article className="camp-card" key={open}>
        <p className="kicker">
          Camp {open + 1} of {phases.length}
        </p>
        <h3>{phase.title}</h3>
        <ul>
          {phase.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {phase.milestone &&
          (done ? (
            <label className="milestone">
              <input type="checkbox" checked={Boolean(done[open])} onChange={() => onToggle(open)} />
              <span>
                <b>Milestone</b> {phase.milestone}
              </span>
            </label>
          ) : (
            <p className="milestone">
              <span>
                <b>Milestone</b> {phase.milestone}
              </span>
            </p>
          ))}
        <div className="camp-nav">
          <button type="button" className="btn quiet" disabled={open === 0} onClick={() => setOpen(open - 1)}>
            ← Lower camp
          </button>
          <button type="button" className="btn quiet" disabled={open === phases.length - 1} onClick={() => setOpen(open + 1)}>
            Higher camp →
          </button>
        </div>
      </article>
    </div>
  )
}

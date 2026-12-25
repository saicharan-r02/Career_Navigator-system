import { useCallback, useEffect, useState } from 'react'
import Land, { reducedMotion } from '../components/Land.jsx'
import { useFlags } from '../lib/useFlags.js'

// where the island sits: beside the headline on wide screens, above it on phones
const centre = (w) => (w > 900 ? { x: 0.69, y: 0.57, size: 1.04 } : { x: 0.5, y: 0.56, size: 1.02 })

export default function Home({ roles, saved, count }) {
  const flags = useFlags(roles)
  const [shown, setShown] = useState(0)
  const [touring, setTouring] = useState(() => !reducedMotion())
  const role = roles?.[shown]

  useEffect(() => {
    if (!touring || !roles) return undefined
    const timer = window.setInterval(() => setShown((i) => (i + 1) % roles.length), 4200)
    return () => window.clearInterval(timer)
  }, [touring, roles])

  const pick = useCallback(
    (slug) => {
      setTouring(false)
      setShown(Math.max(0, roles?.findIndex((r) => r.slug === slug) ?? 0))
    },
    [roles],
  )

  return (
    <>
      <section className="hero">
        <Land
          data={{ scores: role?.profile || {}, flags, focus: role?.slug || null, labels: true }}
          onPick={pick}
          centre={centre}
          label={role ? `A map shaped by the skills of an example ${role.name} profile` : 'A map of skills'}
        />
        <div className="hero-words">
          <h1>Your grades have a shape.</h1>
          <p>Every skill is a mountain and every career a flag. Enter your results, watch your own land rise, and climb to the flag it points at.</p>
          <div className="row">
            <a className="btn big" href="#/start">
              Raise my land
            </a>
            {saved && (
              <a className="btn big quiet" href="#/road">
                Back to my climb ({count}/{saved.result.phases.length})
              </a>
            )}
          </div>
        </div>
        {role && (
          <div className="now">
            <p className="kicker">The land this flag asks for</p>
            <h2>{role.name}</h2>
            <p>{role.summary}</p>
            <div className="row">
              <a className="link" href={`#/role/${role.slug}`}>
                See the climb →
              </a>
              <button type="button" className="link" onClick={() => setTouring((t) => !t)}>
                {touring ? 'Pause tour' : 'Play tour'}
              </button>
            </div>
          </div>
        )}
      </section>

      {roles && (
        <section className="section">
          <h2>Eleven flags to climb to</h2>
          <ol className="index">
            {roles.map((r) => (
              <li key={r.slug}>
                <a href={`#/role/${r.slug}`}>
                  <span className="bars" aria-hidden="true">
                    {Object.entries(r.profile).map(([area, score]) => (
                      <i key={area} style={{ height: `${score}%` }} />
                    ))}
                  </span>
                  <span>
                    <b>{r.name}</b>
                    <small>Open to {r.branches.length} of 7 branches</small>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="section how">
        <h2>How the land is made</h2>
        <div>
          <p>
            <b>Each subject belongs to a mountain.</b> A lab counts with its theory subject. Electives and projects are left out.
          </p>
          <p>
            <b>A mountain’s height is your average</b> grade point in that area, out of 100.
          </p>
          <p>
            <b>The match is a small model</b> that compares your heights with 14 example profiles written for this project. It is a starting point, not a forecast.
          </p>
        </div>
      </section>
    </>
  )
}

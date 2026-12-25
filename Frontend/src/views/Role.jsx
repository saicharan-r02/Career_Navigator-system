import Climb from '../components/Climb.jsx'
import Land from '../components/Land.jsx'
import { useFlags } from '../lib/useFlags.js'

const centre = (w) => (w > 900 ? { x: 0.69, y: 0.56, size: 0.98 } : { x: 0.5, y: 0.56, size: 1.02 })

export default function Role({ slug, roles, saved }) {
  const flags = useFlags(roles)
  if (!roles) return <div className="skeleton" aria-label="Loading" />
  const role = roles.find((r) => r.slug === slug)
  if (!role) {
    return (
      <section className="empty">
        <h1>No flag by that name</h1>
        <a className="btn" href="#/">
          Back to the map
        </a>
      </section>
    )
  }
  const yours = saved?.result.pillar_stats
  return (
    <>
      <section className="hero result">
        <Land
          data={{ scores: yours || role.profile, ghost: yours ? role.profile : null, flags, focus: role.slug, labels: true }}
          centre={centre}
          label={yours ? `Your land with the shape ${role.name} asks for laid over it` : `The land of an example ${role.name} profile`}
        />
        <div className="hero-words">
          <p className="kicker">Open to {role.branches.join(', ')}</p>
          <h1>{role.name}</h1>
          <p>{role.summary}</p>
          {yours && <p className="hint">Your land, with this role’s example profile as a pink net.</p>}
          <div className="row">
            <a className="btn" href="#/start">
              Check my grades
            </a>
            <a className="btn quiet" href="#/">
              All flags
            </a>
          </div>
        </div>
      </section>
      <section className="section">
        <h2>The climb</h2>
        <Climb key={role.slug} phases={role.phases} />
      </section>
    </>
  )
}

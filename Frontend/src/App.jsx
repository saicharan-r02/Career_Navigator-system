import { useCallback, useEffect, useState } from 'react'
import { getRoles } from './lib/api.js'
import { load, save } from './lib/store.js'
import { completed, toggleMilestone } from './lib/progress.js'
import Home from './views/Home.jsx'
import Assess from './views/Assess.jsx'
import Road from './views/Road.jsx'
import Role from './views/Role.jsx'

const parseRoute = () => {
  const [path, query = ''] = window.location.hash.replace(/^#\/?/, '').split('?')
  const [view = '', id = ''] = path.split('/')
  return { view, id, params: new URLSearchParams(query) }
}

export default function App() {
  const [route, setRoute] = useState(parseRoute)
  const [roles, setRoles] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(() => load('result', null))
  const [done, setDone] = useState(() => load('done', {}))

  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const fetchRoles = useCallback(() => {
    setError('')
    getRoles()
      .then(setRoles)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(fetchRoles, [fetchRoles])

  useEffect(() => save('result', saved), [saved])
  useEffect(() => save('done', done), [done])

  const onResult = (next) => {
    // a different role means a different roadmap, so earlier ticks no longer apply
    if (next.result.prediction !== saved?.result.prediction) setDone({})
    setSaved(next)
    window.location.hash = '#/road'
  }

  let view
  if (route.view === 'start') view = <Assess key={route.params.get('branch')} initialBranch={route.params.get('branch')} roles={roles} onResult={onResult} />
  else if (route.view === 'road')
    view = (
      <Road
        saved={saved}
        roles={roles}
        done={done}
        onToggle={(i) => setDone((d) => toggleMilestone(d, i))}
        onReset={() => {
          setSaved(null)
          setDone({})
          window.location.hash = '#/start'
        }}
      />
    )
  else if (route.view === 'role') view = <Role slug={route.id} roles={roles} saved={saved} />
  else view = <Home roles={roles} saved={saved} count={completed(done)} />

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
        Skip to content
      </a>
      <header className="nav">
        <a href="#/" className="logo">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M2 27 12 10l5 8 4-6 9 15Z" fill="currentColor" />
            <path d="M12 10V3l7 3-7 3" fill="#e4572e" stroke="#e4572e" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          Career Navigator
        </a>
        <nav aria-label="Main">
          <a href="#/" aria-current={route.view === '' ? 'page' : undefined}>
            Map
          </a>
          <a href="#/start" aria-current={route.view === 'start' ? 'page' : undefined}>
            My grades
          </a>
          <a href="#/road" aria-current={route.view === 'road' ? 'page' : undefined}>
            My climb
          </a>
        </nav>
      </header>
      <main id="main" tabIndex={-1} key={`${route.view}/${route.id}`} className="page-enter">
        {error && (
          <div className="banner" role="alert">
            {error}{' '}
            <button type="button" className="link" onClick={fetchRoles}>
              Try again
            </button>
          </div>
        )}
        {view}
      </main>
      <footer className="footer">
        <p>
          Matches compare your grades with 14 example profiles written for this project. It does not predict placements.
        </p>
      </footer>
    </>
  )
}
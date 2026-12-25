const BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '')

async function request(path, options) {
  let response
  try {
    response = await fetch(`${BASE}${path}`, options)
  } catch {
    throw new Error('Could not reach the server. Check that the API is running, then try again.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) throw new Error(body?.error || `The server answered with an error (${response.status}).`)
  return body
}

export const getRoles = () => request('/api/roles').then((b) => b.roles)

export const getAreas = (branch, subjects) =>
  request('/api/areas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ branch, subjects }),
  }).then((b) => b.areas)

export const predict = (payload) =>
  request('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

const PREFIX = 'career-navigator.v2.'

export function load(name, fallback, storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(PREFIX + name)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function save(name, value, storage = globalThis.localStorage) {
  try {
    if (value === null) storage.removeItem(PREFIX + name)
    else storage.setItem(PREFIX + name, JSON.stringify(value))
  } catch {
    // storage blocked or full: the app still works for this visit
  }
}

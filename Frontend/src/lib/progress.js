// Which roadmap milestones are done, and on which days work was recorded.
export const dayKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function toggleMilestone(done, index, now = new Date()) {
  const next = { ...done }
  if (next[index]) delete next[index]
  else next[index] = dayKey(now)
  return next
}

export const completed = (done) => Object.keys(done).length

/** Consecutive days with a finished milestone, counting back from today or yesterday. */
export function streak(done, now = new Date()) {
  const days = new Set(Object.values(done))
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  while (days.has(dayKey(cursor))) {
    count += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}

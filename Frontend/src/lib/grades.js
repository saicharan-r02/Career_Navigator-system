import { BRANCH_SYLLABUS, YEAR_SEMESTER_MAP } from '../data/syllabus.js'

export const GRADE_OPTIONS = [
  { value: '10', letter: 'O' },
  { value: '9', letter: 'A+' },
  { value: '8', letter: 'A' },
  { value: '7', letter: 'B+' },
  { value: '6', letter: 'B' },
  { value: '5', letter: 'C' },
  { value: '4', letter: 'P' },
  { value: '0', letter: 'F' },
]

export const BRANCHES = Object.keys(BRANCH_SYLLABUS)
export const YEAR_OPTIONS = Object.keys(YEAR_SEMESTER_MAP).filter((k) => YEAR_SEMESTER_MAP[k].length > 0)

export const yearLabel = (key) => {
  const [year, sem] = key.split('-')
  return `Year ${year}, Semester ${sem}`
}

export const keyOf = (sem, subject) => `${sem}|${subject}`

export const groupsFor = (branch, yearSem) =>
  (YEAR_SEMESTER_MAP[yearSem] || [])
    .filter((sem) => BRANCH_SYLLABUS[branch]?.[sem])
    .map((sem) => ({ sem, subjects: BRANCH_SYLLABUS[branch][sem] }))

// Grades are sent keyed by subject name. A name that repeats within a branch gets
// its semester added so neither entry overwrites the other.
export function buildPayload(groups, entered) {
  const payload = {}
  for (const { sem, subjects } of groups) {
    for (const subject of subjects) {
      const value = entered[keyOf(sem, subject)]
      if (!value) continue
      payload[subject in payload ? `${subject} (${sem})` : subject] = value
    }
  }
  return payload
}

export function summarise(groups, entered) {
  let total = 0
  let graded = 0
  let points = 0
  for (const { sem, subjects } of groups) {
    for (const subject of subjects) {
      total += 1
      const value = entered[keyOf(sem, subject)]
      if (value) {
        graded += 1
        points += Number(value)
      }
    }
  }
  return { total, graded, average: graded ? points / graded : 0 }
}

/** Give every ungraded subject of one semester the same grade. */
export function fillBlanks(entered, group, value) {
  const next = { ...entered }
  for (const subject of group.subjects) next[keyOf(group.sem, subject)] ||= value
  return next
}

// The maths of the skill land: each skill area is a mountain whose height is its score.
// Coordinates run from -1 to 1 across the map. Kept free of drawing code so it can be tested.

export const AREAS = ['coding', 'systems', 'math', 'science', 'theory', 'design', 'mechanical_core', 'civil_core', 'hardware']

/** Where each skill's mountain stands: evenly around the map, related skills side by side. */
export const PEAKS = Object.fromEntries(
  AREAS.map((area, i) => {
    const angle = (i / AREAS.length) * Math.PI * 2 - Math.PI / 2
    return [area, { x: Math.cos(angle) * 0.62, y: Math.sin(angle) * 0.62 }]
  }),
)

const SPREAD = 2 * 0.19 ** 2

/** Land height at a point, 0 (sea) to about 1 (a full-marks summit). */
export function heightAt(x, y, scores) {
  let sum = 0
  for (const area of AREAS) {
    const score = scores[area] || 0
    if (!score) continue
    const peak = PEAKS[area]
    const bump = (score / 100) ** 1.7 * Math.exp(-((x - peak.x) ** 2 + (y - peak.y) ** 2) / SPREAD)
    sum += bump ** 3
  }
  // a little roughness, fading out at the edge so the sea stays flat
  const rough = 0.022 * (Math.sin(x * 13 + y * 5) * Math.cos(y * 11 - x * 7) + 1)
  const shore = Math.max(0, 1 - (x * x + y * y) ** 2)
  return (Math.cbrt(sum) + rough) * shore
}

/** Mean grade point x 10 per skill area: the same rule the server uses. */
export function areaScores(areas, grades) {
  const totals = {}
  for (const [subject, grade] of Object.entries(grades)) {
    const area = areas[subject]
    if (!area) continue
    totals[area] ||= [0, 0]
    totals[area][0] += Number(grade) * 10
    totals[area][1] += 1
  }
  return Object.fromEntries(Object.entries(totals).map(([area, [sum, n]]) => [area, sum / n]))
}

/** Each role's flag stands between the mountains its profile leans on, never on top of another. */
export function flagSpots(roles) {
  const spots = roles.map((role) => {
    let x = 0
    let y = 0
    let total = 0
    for (const area of AREAS) {
      const weight = ((role.profile[area] || 0) / 100) ** 6
      x += PEAKS[area].x * weight
      y += PEAKS[area].y * weight
      total += weight
    }
    return { slug: role.slug, x: total ? x / total : 0, y: total ? y / total : 0 }
  })
  const gap = 0.24
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i]
        const b = spots[j]
        let dx = b.x - a.x
        let dy = b.y - a.y
        let d = Math.hypot(dx, dy)
        if (d >= gap) continue
        const push = (gap - d) / 2
        if (d < 1e-4) {
          // on top of each other: any direction will do, but it must differ per pair
          dx = Math.cos(i + j)
          dy = Math.sin(i + j)
          d = 1
        }
        a.x -= (dx / d) * push
        a.y -= (dy / d) * push
        b.x += (dx / d) * push
        b.y += (dy / d) * push
      }
    }
  }
  return Object.fromEntries(spots.map((s) => [s.slug, { x: s.x, y: s.y }]))
}

/** Turn a map point and height into screen position. `depth` grows towards the viewer. */
export function project(x, y, h, view) {
  const cos = Math.cos(view.turn)
  const sin = Math.sin(view.turn)
  const rx = x * cos - y * sin
  const ry = x * sin + y * cos
  return { sx: view.cx + rx * view.scale, sy: view.cy + ry * view.scale * 0.56 - h * view.scale * 0.56, depth: ry }
}

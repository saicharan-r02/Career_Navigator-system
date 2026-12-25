export const SKILL_LABELS = {
  coding: 'Coding',
  math: 'Mathematics',
  hardware: 'Electronics',
  systems: 'Systems and data',
  theory: 'Humanities',
  science: 'Sciences',
  design: 'Design',
  mechanical_core: 'Mechanical core',
  civil_core: 'Civil core',
}

export const skillRows = (result) =>
  (result.relevant_pillars || Object.keys(result.pillar_stats))
    .map((key) => ({
      key,
      label: SKILL_LABELS[key] || key,
      score: result.pillar_stats[key] ?? 0,
      subjects: result.pillar_counts?.[key] ?? 0,
    }))
    .sort((a, b) => b.score - a.score)

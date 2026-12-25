import { jsPDF } from 'jspdf'
import { yearLabel } from './grades.js'
import { skillRows } from './roles.js'

export const CAVEAT =
  'This is a match between your grades and 11 example career profiles, not a prediction of placement outcomes. ' +
  'Use it as a starting point and talk to a faculty advisor or someone working in the field before you commit.'

export function downloadPdf({ result, branch, year }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const margin = 20
  let y = 24

  const ensure = (need) => {
    if (y + need > height - 18) {
      doc.addPage()
      y = 24
    }
  }
  const write = (text, { font = 'helvetica', style = 'normal', size = 10.5, gap = 5, indent = 0, after = 0 } = {}) => {
    doc.setFont(font, style)
    doc.setFontSize(size)
    doc.setTextColor(28, 39, 68)
    for (const line of doc.splitTextToSize(text, width - margin * 2 - indent)) {
      ensure(gap)
      doc.text(line, margin + indent, y)
      y += gap
    }
    y += after
  }

  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
  write('Career roadmap', { font: 'times', style: 'bold', size: 22, gap: 9 })
  write(result.prediction, { font: 'times', size: 15, gap: 7 })
  write(`${branch}, ${yearLabel(year)}. Prepared ${date}.`, { size: 10, after: 3 })
  write(CAVEAT, { size: 9.5, gap: 4.5, after: 6 })

  write('Skill areas from your grades', { font: 'times', style: 'bold', size: 13, gap: 7 })
  for (const row of skillRows(result)) {
    ensure(5.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10.5)
    doc.text(row.label, margin, y)
    doc.text(`${Math.round(row.score)} / 100`, margin + 80, y)
    doc.text(`${row.subjects} subject${row.subjects === 1 ? '' : 's'}`, margin + 110, y)
    y += 5.5
  }
  y += 6

  write('Roadmap', { font: 'times', style: 'bold', size: 13, gap: 7 })
  result.phases.forEach((phase, i) => {
    ensure(18)
    write(`Phase ${i}: ${phase.title}`, { style: 'bold', size: 11.5, gap: 6 })
    for (const item of phase.items) write(`- ${item}`, { indent: 3 })
    if (phase.milestone) write(`Milestone: ${phase.milestone}`, { style: 'bold', indent: 3 })
    y += 5
  })

  doc.save(`${result.prediction.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}-roadmap.pdf`)
}

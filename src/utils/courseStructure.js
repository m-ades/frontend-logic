import { compareSubchapterLabels } from './assignmentSort.js'
import { formatChapterLabel, formatSubchapterLabel } from './chapterLabels.js'

// groups activities into chapter and subchapter sections in course order
export const buildCourseStructure = (assignments, sectionTitle, logicSystem, toActivity) => {
  const chapters = new Map()
  const chapterSortValues = new Map()

  assignments.forEach((assignment) => {
    const chapterNum = Number(assignment.chapter) || null
    const chapterLabel = formatChapterLabel(chapterNum, logicSystem)
    const subLabel = formatSubchapterLabel(assignment.subchapter, sectionTitle, logicSystem)
    const chapterEntry = chapters.get(chapterLabel) || new Map()
    const items = chapterEntry.get(subLabel) || []
    items.push(toActivity(assignment))
    chapterEntry.set(subLabel, items)
    chapters.set(chapterLabel, chapterEntry)
    chapterSortValues.set(chapterLabel, chapterNum)
  })

  const compareLabels = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

  return Array.from(chapters.entries())
    .sort(([labelA], [labelB]) => {
      const aNum = chapterSortValues.get(labelA)
      const bNum = chapterSortValues.get(labelB)
      if (aNum !== null && bNum !== null) return aNum - bNum
      if (aNum !== null) return -1
      if (bNum !== null) return 1
      return compareLabels(labelA, labelB)
    })
    .map(([chapterLabel, subMap]) => ({
      id: chapterLabel,
      title: chapterLabel,
      subchapters: Array.from(subMap.entries())
        .sort(([a], [b]) => compareSubchapterLabels(a, b))
        .map(([subLabel, items]) => ({
          id: `${chapterLabel}-${subLabel}`,
          title: subLabel,
          activities: items,
        })),
    }))
}

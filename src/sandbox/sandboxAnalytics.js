import { percentile } from '../utils/numberUtils.js'
import { calculateAverage } from '../utils/GradebookUtils.js'
import { dropLowest } from '@logic-app/logic-engine/grading.js'
import { CLASSMATE_SCORES, SANDBOX_COURSE } from './mockData.js'

const UPCOMING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

// the demo has no late windows, extensions or accommodations so the due date is the cutoff
export const isPastDue = (assignment, now = Date.now()) => now > Date.parse(assignment.due_at)

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

/*
calculate demo averages using individual deadlines and the course drop count
count missing work as zero and return a null average for students without eligible scores
*/
export function buildInstructorGradebook({ students, assignments, dropLowestN, deadlines, accommodations }, now = Date.now()) {
  const published = assignments.filter((assignment) => !assignment.isLocked && assignment.questionCount > 0)
  return students.map((student) => {
    const extraDays = accommodations?.[student.id]?.extra_late_days ?? 0
    const scores = []
    for (const assignment of published) {
      const due = Date.parse(assignment.dueAt)
      const extension = deadlines?.[student.id]?.[assignment.id]?.extension_due_at
      const adjusted = Math.max(due, Date.parse(extension) || due) + extraDays * 86400000
      if (adjusted < now) scores.push(student.grades[assignment.id] ?? 0)
    }
    return { ...student, average: calculateAverage(dropLowest(scores, dropLowestN)) }
  })
}

// browser copy of the student dashboard route in backend/routes/analytics.js, cut to the fields the dashboard reads
export const buildStudentDashboard = (assignments, grades, now) => {
  const gradeById = new Map(grades.map((grade) => [grade.assignment_id, grade]))
  return {
    assignments: {
      completed: assignments.filter((assignment) => assignment.completed).length,
      pastDueDateCount: assignments.filter((assignment) => isPastDue(assignment, now)).length,
      total: assignments.length,
      upcomingList: assignments
        .filter((assignment) => !isPastDue(assignment, now) && Date.parse(assignment.due_at) <= now + UPCOMING_WINDOW_MS)
        .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at))
        .slice(0, 4),
    },
    assignmentGrades: assignments.map((assignment) => gradeById.get(assignment.id) ?? {
      assignment_id: assignment.id,
      final_score: 0,
      max_score: assignment.total_points,
      Assignment: assignment,
    }),
    assignmentTimes: assignments
      .filter((assignment) => assignment.completed)
      .map((assignment) => ({
        assignment_id: assignment.id,
        title: assignment.title,
        minutes: assignment.proofs.reduce((sum, proof) => sum + proof.activeMs, 0) / 60000,
        last_worked_at: assignment.submitted_at,
      }))
      .filter((entry) => entry.minutes > 0)
      .sort((a, b) => Date.parse(b.last_worked_at) - Date.parse(a.last_worked_at)),
  }
}

/*
browser copy of the gradebook summary route, where the demo student and the classmates make up the class
a student without a grade row counts as zero once the assignment is past due
*/
export const buildGradebookSummary = (assignments, grades, now) => {
  const gradeById = new Map(grades.map((grade) => [grade.assignment_id, grade]))
  const ownScores = assignments.map((assignment) => {
    const grade = gradeById.get(assignment.id)
    if (grade) return (grade.final_score / grade.max_score) * 100
    return isPastDue(assignment, now) ? 0 : null
  })
  const students = [...CLASSMATE_SCORES, ownScores]
  const studentAverages = students
    .map((scores) => scores.filter((_, index) => isPastDue(assignments[index], now)))
    .filter((scores) => scores.length > 0)
    .map((scores) => average(dropLowest(scores, SANDBOX_COURSE.dropLowestN)))
  return {
    assignments: assignments.map((assignment, index) => {
      const fractions = students.map((scores) => scores[index]).filter((score) => score != null).map((score) => score / 100)
      return { ...assignment, avg_percent: average(fractions), median_percent: percentile(fractions, 0.5) }
    }),
    class_avg_with_drop: studentAverages.length > 0 ? average(studentAverages) : null,
  }
}

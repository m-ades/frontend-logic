import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeStudentGrades } from '../src/utils/gradingUtils.js'
import { buildInstructorGradebook } from '../src/sandbox/sandboxAnalytics.js'

const past = '2026-01-01T00:00:00Z'
const now = Date.parse('2026-01-02T00:00:00Z')
const future = '2026-01-03T00:00:00Z'

const grade = (id, score, fields) => ({
  Assignment: { id, is_locked: false, total_points: 100, due_date: past, ...fields },
  final_score: score,
})

test('two scores still count until a third assignment passes its adjusted due date', () => {
  for (const extension of [{ effective_due_at: future }, { policy: { due_at: future } }]) {
    const grades = [
      grade(1, 60), grade(2, 100), grade(3, 20, extension),
      grade(4, 0, { is_locked: true }), grade(5, 0, { total_points: 0 }),
      grade(6, 0, { kind: 'practice' }), grade(7, 0, { due_date: null }),
    ]
    const before = summarizeStudentGrades(grades, 2, now)
    assert.equal(before.average, 80)
    assert.deepEqual(before.dropped, [])
    const after = summarizeStudentGrades(grades, 2, Date.parse(future) + 1)
    assert.equal(after.average, 100)
    assert.deepEqual(after.dropped.map(score => score.id), [1, 3])
  }
})

test('missing work counts as zero and partial drops never apply', () => {
  const grades = [grade(1, 60), grade(2, 90), grade(3, undefined)]
  assert.equal(summarizeStudentGrades([], 2, now).average, null)
  assert.equal(summarizeStudentGrades(grades, 0, now).average, 50)
  assert.equal(summarizeStudentGrades(grades, 1, now).average, 75)
  assert.equal(summarizeStudentGrades(grades, 3, now).average, 50)
  const result = summarizeStudentGrades(grades, 2, now)
  assert.equal(result.average, 90)
  assert.deepEqual(result.dropped.map(score => score.id), [1, 3])
})

test('the same grades follow each course policy independently', () => {
  const grades = [20, 40, 60, 80].map((score, index) => grade(index + 1, score))
  assert.equal(summarizeStudentGrades(grades, 2, now).average, 70)
  const before = summarizeStudentGrades(grades, 4, now)
  assert.equal(before.average, 50)
  assert.deepEqual(before.dropped, [])

  grades.push(grade(5, 100))
  const after = summarizeStudentGrades(grades, 4, now)
  assert.equal(after.average, 100)
  assert.deepEqual(after.dropped.map(score => score.id), [1, 2, 3, 4])
  assert.equal(summarizeStudentGrades(grades, 0, now).average, 60)
  assert.equal(summarizeStudentGrades(grades.slice(0, 2), 1, now).average, 40)
})

test('the instructor demo applies each course setting after individual extensions', () => {
  const course = {
    assignments: [1, 2, 3].map(id => ({ id, questionCount: 1, dueAt: past, isLocked: false })),
    students: [1, 2].map(id => ({ id, grades: { 1: 60, 2: 90 } })),
    deadlines: { 2: { 3: { extension_due_at: future } } },
  }
  const averages = dropLowestN => buildInstructorGradebook({ ...course, dropLowestN }, now).map(s => s.average)
  assert.deepEqual(averages(2), [90, 75])
  assert.deepEqual(averages(0), [50, 75])
})

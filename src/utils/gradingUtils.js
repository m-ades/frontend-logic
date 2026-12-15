import { numberOrNull } from "./numberUtils.js";
import { dropLowest, dropStartsAt } from "@logic-app/logic-engine/grading.js";

// show when the selected drop count takes effect or indicate that drops are disabled
export function describeDropPolicy(dropLowestN) {
  const threshold = dropStartsAt(dropLowestN);
  if (threshold === null) return "No scores dropped.";
  const scores = dropLowestN === 1 ? "lowest score drops" : `lowest ${dropLowestN} scores drop`;
  return `The ${scores} once ${threshold} assignments are past due.`;
}

/*
return eligible scores and identify which ones the average excludes
count missing work as zero after the adjusted due date
return a null average when no scores qualify
*/
export function summarizeStudentGrades(grades, dropLowestN, now = Date.now()) {
  const scores = [];
  for (const grade of grades) {
    const assignment = grade.Assignment;
    if (assignment?.is_locked !== false || assignment.kind === "practice") continue;
    const due = assignment.effective_due_at ?? assignment.policy?.due_at ?? assignment.due_at ?? assignment.due_date;
    const max = grade.max_score ?? assignment.total_points;
    if (!(Date.parse(due) < now && max > 0 && (assignment.total_points ?? max) > 0)) continue;
    scores.push({
      id: assignment.id,
      title: assignment.title || "Assignment",
      percent: ((grade.final_score ?? grade.raw_score ?? 0) / max) * 100,
    });
  }
  const kept = dropLowest(scores, dropLowestN, (a, b) => a.percent - b.percent || a.id - b.id);
  const counted = new Set(kept);
  return {
    scores,
    dropped: scores.filter((score) => !counted.has(score)),
    average: kept.length ? kept.reduce((sum, score) => sum + score.percent, 0) / kept.length : null,
  };
}

// selects the highest lower bound cleared without rounding and returns no match for invalid grades
function findGrade(percentage, gradingScale) {
  const value = numberOrNull(percentage);
  if (value === null) return undefined;
  return [...gradingScale]
    .sort((a, b) => b.minPercent - a.minPercent)
    .find((grade) => value >= grade.minPercent);
}

// returns the letter for the unrounded percentage or a dash when no grade matches
export function getLetterGrade(percentage, gradingScale = getDefaultGradingScale()) {
  const grade = findGrade(percentage, gradingScale);

  return grade ? grade.letter : "—";
}

// returns the color for the unrounded percentage or default when no grade matches
export function getGradeColor(percentage, gradingScale = getDefaultGradingScale()) {
  const grade = findGrade(percentage, gradingScale);

  return grade ? grade.color : "default";
}

// returns the standard chip color for the unrounded percentage or default when unavailable
export function getGradeColorVariant(percentage, gradingScale = getDefaultGradingScale()) {
  const grade = findGrade(percentage, gradingScale);

  if (!grade) return "default";

  // Map common colors to MUI variants
  const colorMap = {
    "#10b981": "success", // green
    "#6366f1": "info", // blue
    "#f59e0b": "warning", // yellow/orange
    "#f97316": "warning", // orange
    "#ef4444": "error", // red
  };

  return colorMap[grade.color] || "default";
}

// counts unrounded student averages in scale order with default scale fallback and skips missing or unmatched grades
export function calculateGradeDistribution(averages, gradingScale) {
  const scale = Array.isArray(gradingScale) ? gradingScale : getDefaultGradingScale();
  const distribution = scale.map((grade) => ({
    grade: grade.letter,
    range: `${grade.minPercent}-${grade.maxPercent}`,
    count: 0,
    color: grade.color,
    minPercent: grade.minPercent,
    maxPercent: grade.maxPercent,
  }));

  averages.forEach((average) => {
    const grade = findGrade(average, scale);
    if (grade) distribution[scale.indexOf(grade)].count++;
  });

  return distribution;
}

// checks the unrounded percentage against the lowest passing bound and returns false for invalid grades
export function isPassingGrade(percentage, gradingScale) {
  percentage = numberOrNull(percentage);
  if (percentage === null) {
    return false;
  }

  // Sort grading scale by minPercent to find the lowest grade
  const sortedScale = [...gradingScale].sort(
    (a, b) => a.minPercent - b.minPercent
  );

  // If there's only one grade level, use a default threshold of 60
  if (sortedScale.length <= 1) {
    return percentage >= 60;
  }

  // A passing grade is anything above the lowest grade level
  const lowestPassingGrade = sortedScale[1]; // Second lowest (skip F or equivalent)
  return percentage >= lowestPassingGrade.minPercent;
}

/**
 * Get default grading scale (traditional letter grades)
 * @returns {Array} Default grading scale
 */
export function getDefaultGradingScale() {
  return [
    { letter: "A", minPercent: 90, maxPercent: 100, color: "#10b981" },
    { letter: "B", minPercent: 80, maxPercent: 89, color: "#6366f1" },
    { letter: "C", minPercent: 70, maxPercent: 79, color: "#f59e0b" },
    { letter: "D", minPercent: 60, maxPercent: 69, color: "#f97316" },
    { letter: "F", minPercent: 0, maxPercent: 59, color: "#ef4444" },
  ];
}

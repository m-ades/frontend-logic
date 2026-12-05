const DAY_MS = 24 * 60 * 60 * 1000
const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY_MS).toISOString()

// due dates count from the visit start so a fresh demo always lands mid semester
const ASSIGNMENT_DAY_OFFSETS = [-9, -2, 4]

const BASIC_RULES = ['AS', 'R', '∧I', '∧E', '∨I', '∨E', '→I', '→E', '↔I', '↔E', '¬I', '¬E', 'X', 'IP']
const ADDITIONAL_RULES = [...BASIC_RULES, 'DS', 'MT', 'DNE', 'LEM', 'DeM']
const FOL_RULES = [...BASIC_RULES, '∀E', '∀I', '∃I', '∃E']

const withProofDefaults = (proofs) => proofs.map((proof) => ({ questionId: proof.id, attemptLimit: 3, ...proof }))

export const SANDBOX_USER = {
  id: 'sandbox-student',
  username: 'Demo Student',
  role: 'student',
}

export const SANDBOX_COURSE = {
  id: 'sandbox-course-1',
  name: 'Intro Logic Sandbox',
  code: 'LOGIC-DEMO',
  semester: 'Demo Session',
  status: 'current',
  studentCount: 16,
  color: '#536DFE',
  logicSystem: 'fitch',
  logic_system: 'fitch',
  gradingScale: [
    { letter: 'A', minPercent: 90, maxPercent: 100, color: '#10b981' },
    { letter: 'B', minPercent: 80, maxPercent: 89, color: '#6366f1' },
    { letter: 'C', minPercent: 70, maxPercent: 79, color: '#f59e0b' },
    { letter: 'D', minPercent: 60, maxPercent: 69, color: '#f97316' },
    { letter: 'F', minPercent: 0, maxPercent: 59, color: '#ef4444' },
  ],
}

// percent per assignment for the demo student's classmates, the instructor demo grades the same class
export const CLASSMATE_SCORES = [
  [96, 94, 95],
  [95, 93, 92],
  [94, 92, 91],
  [93, 91, 90],
  [92, 90, 89],
  [88, 86, 85],
  [87, 85, 84],
  [86, 84, 83],
  [85, 83, 82],
  [84, 82, 81],
  [78, 76, 75],
  [77, 75, 74],
  [76, 74, 73],
  [67, 65, 63],
  [56, 54, 52],
]

const derivation = (id, description, premises, conclusion, allow) => ({
  id,
  type: 'derivation',
  description,
  premises,
  conclusion,
  ruleset: { allow },
})

const ADDITIONAL_PROMPT = 'Give a proof for the following argument. You may use the basic rules and the additional rules for TFL.'
const BASIC_PROMPT = 'Give a proof for the following argument, using the basic rules for TFL.'
const FOL_PROMPT = 'Give a proof for the following argument, using the basic rules for FOL.'
const TFL_TRANSLATION_PROMPT = 'Using the symbolization key given, symbolize this English sentence in TFL.'
const MURDER_KEY = [
  'A: Mister Ace was murdered',
  'B: The butler did it',
  'C: The cook did it',
  'D: The Duchess is lying',
  'E: Mister Edge was murdered',
  'F: The murder weapon was a frying pan',
]

const SANDBOX_ASSIGNMENTS = [
  {
    id: 'sandbox-assignment-1',
    title: 'Assignment 1',
    description: 'Semantic concepts',
    chapter: 3,
    subchapter: '12',
    proofs: [
      // exercise 12.E.4 on section 12.3 equivalence
      {
        id: 'fx-a1-q1',
        type: 'truth-table',
        description: 'Use a complete truth table to determine whether these two sentences are logically equivalent.',
        truthTable: {
          kind: 'equivalence',
          statements: ['A ∨ (B ∧ C)', '(A ∨ B) ∧ (A ∨ C)'],
          options: { question: true, partialcredit: true },
        },
        partialCredit: true,
      },
      // exercise 12.C.5 on section 12.5 validity
      {
        id: 'fx-a1-q2',
        type: 'truth-table',
        description: 'Use a complete truth table to determine whether this argument is valid or invalid. If it is invalid, mark a row that shows it.',
        truthTable: {
          kind: 'argument',
          statements: ['(B ∧ A) → C', '(C ∧ A) → B', '(C ∧ B) → A'],
          options: { question: true, partialcredit: true, highlightWitnessRow: true },
        },
        partialCredit: true,
      },
      // argument of exercise 5.G.2 tested for validity as in section 12.5
      {
        id: 'fx-a1-q3',
        type: 'combo-translation-truth-table',
        answer: { argument: 'R ∨ S / R → D / S → C // D ∨ C' },
        comboTranslationTruthTable: {
          prompt: 'Symbolize the argument in TFL, then use a complete truth table to determine whether it is valid.\n\n"It will either rain or snow on Tuesday. If it rains, Neville will be sad. If it snows, Neville will be cold. Therefore, Neville will either be sad or cold on Tuesday."\n\nSymbolization key:\nR: It rains on Tuesday\nS: It snows on Tuesday\nD: Neville is sad on Tuesday\nC: Neville is cold on Tuesday',
          options: { partialcredit: true },
        },
        partialCredit: true,
      },
    ],
  },
  {
    id: 'sandbox-assignment-2',
    title: 'Assignment 2',
    description: 'Additional rules for TFL',
    chapter: 4,
    subchapter: '19',
    proofs: [
      // exercises 19.B.1 to 19.B.4
      derivation('fx-a2-q1', ADDITIONAL_PROMPT, ['E ∨ F', 'F ∨ G', '¬F'], 'E ∧ G', ADDITIONAL_RULES),
      derivation('fx-a2-q2', ADDITIONAL_PROMPT, ['M ∨ (N → M)'], '¬M → ¬N', ADDITIONAL_RULES),
      derivation('fx-a2-q3', ADDITIONAL_PROMPT, ['(M ∨ N) ∧ (O ∨ P)', 'N → P', '¬P'], 'M ∧ O', ADDITIONAL_RULES),
      derivation('fx-a2-q4', ADDITIONAL_PROMPT, ['(X ∧ Y) ∨ (X ∧ Z)', '¬(X ∧ D)', 'D ∨ M'], 'M', ADDITIONAL_RULES),
      // exercise 19.A.2
      {
        id: 'fx-a2-q5',
        type: 'proof-argument-extraction',
        prompt: 'The following proof is missing its citations (rule and line numbers). Add them wherever they are required, then write down the argument that corresponds to the proof.',
        prems: ['L ↔ ¬O', 'L ∨ ¬O'],
        lines: ['¬L', '¬O', 'L', '⊥', '¬¬L', 'L'],
        justifications: ['', '', '', '', '', ''],
        assumptionScopes: [{ start: 0, end: 3 }],
        ruleset: { allow: ADDITIONAL_RULES },
      },
    ],
  },
  {
    id: 'sandbox-assignment-3',
    title: 'Assignment 3',
    description: 'Basic rules for FOL',
    chapter: 7,
    subchapter: '36',
    proofs: [
      // exercise 24.B.2
      {
        id: 'fx-a3-q1',
        type: 'symbolic-translation',
        answer: '∀x(S(x) → ¬K(x))',
        translation: {
          prompt: 'Using the following symbolization key, where the domain is all people, symbolize this sentence in FOL.',
          sentence: 'No spy knows the combination to the safe.',
          symbolizationKey: [
            'K(x): x knows the combination to the safe',
            'S(x): x is a spy',
            'V(x): x is a vegetarian',
            'h: Hofthor',
            'i: Ingmar',
          ],
          options: { pred: true, hints: true },
        },
      },
      // exercise 36.E.2
      derivation('fx-a3-q2', FOL_PROMPT, ['∀x(A(x) → B(x))', '∃xA(x)'], '∃xB(x)', FOL_RULES),
      // exercise 36.C for Barbara from exercise 24.A.1
      derivation('fx-a3-q3', 'Barbara: All G are F. All H are G. So: All H are F. Give a proof for its symbolization in FOL, using the basic rules for FOL.', ['∀x(G(x) → F(x))', '∀x(H(x) → G(x))'], '∀x(H(x) → F(x))', FOL_RULES),
      // argument of exercise 24.D.1 proved with the rules of chapter 36
      {
        id: 'fx-a3-q4',
        type: 'combo-translation-derivation',
        answer: { argument: 'L(a) / ∀x(L(x) → H(x)) // H(a)' },
        comboTranslationDerivation: {
          prompt: 'Symbolize the argument in FOL, then give a proof for it using the basic rules for FOL.\n\n"Willard is a logician. All logicians wear funny hats. So Willard wears a funny hat."\n\nDomain: people\nSymbolization key:\nL(x): x is a logician\nH(x): x wears a funny hat\na: Willard',
          ruleset: { allow: FOL_RULES },
        },
      },
    ],
  },
]

const SANDBOX_PRACTICES = [
  {
    id: 'sandbox-practice-1',
    title: 'Connectives',
    description: 'Symbolizing English sentences in TFL',
    chapter: 2,
    subchapter: '5',
    proofs: [
      // exercise 5.A.6 on section 5.6 unless
      {
        id: 'fx-p1-q1',
        type: 'multiple-choice',
        multipleChoice: {
          prompt: '<p>Symbolization key:<br>M: Those creatures are men in suits<br>C: Those creatures are chimpanzees<br>G: Those creatures are gorillas</p><p>"Unless those creatures are men in suits, they are either chimpanzees or they are gorillas."</p>',
          subquestions: [
            {
              prompt: 'Which of these are acceptable symbolizations of the sentence? Select all that apply.',
              choices: ['M ∨ (C ∨ G)', '¬M → (C ∨ G)', 'M → (C ∨ G)', '(C ∨ G) → M'],
              multiSelect: true,
              answerIndices: [0, 1],
            },
          ],
        },
      },
      // exercise 5.A.4
      {
        id: 'fx-p1-q2',
        type: 'symbolic-translation',
        answer: '¬(C ∨ G)',
        translation: {
          prompt: TFL_TRANSLATION_PROMPT,
          sentence: 'Those creatures are neither gorillas nor chimpanzees.',
          symbolizationKey: [
            'M: Those creatures are men in suits',
            'C: Those creatures are chimpanzees',
            'G: Those creatures are gorillas',
          ],
          options: { pred: false, hints: true },
        },
      },
      // exercise 5.B.5
      {
        id: 'fx-p1-q3',
        type: 'symbolic-translation',
        answer: 'C → D',
        translation: {
          prompt: TFL_TRANSLATION_PROMPT,
          sentence: 'The cook did it only if the Duchess is lying.',
          symbolizationKey: MURDER_KEY,
          options: { pred: false, hints: true },
        },
      },
      // exercise 5.B.8
      {
        id: 'fx-p1-q4',
        type: 'symbolic-translation',
        answer: 'A ↔ ¬E',
        translation: {
          prompt: TFL_TRANSLATION_PROMPT,
          sentence: 'Mister Ace was murdered if and only if Mister Edge was not murdered.',
          symbolizationKey: MURDER_KEY,
          options: { pred: false, hints: true },
        },
      },
      // exercise 5.C.6
      {
        id: 'fx-p1-q5',
        type: 'symbolic-translation',
        answer: '(E₁ ∧ E₂) ∧ ¬(S₁ ∨ S₂)',
        translation: {
          prompt: TFL_TRANSLATION_PROMPT,
          sentence: 'Both Ava and Harrison are electricians, but neither of them find it satisfying.',
          symbolizationKey: [
            'E₁: Ava is an electrician',
            'E₂: Harrison is an electrician',
            'F₁: Ava is a firefighter',
            'F₂: Harrison is a firefighter',
            'S₁: Ava is satisfied with her career',
            'S₂: Harrison is satisfied with his career',
          ],
          options: { pred: false, hints: true },
        },
      },
    ],
  },
  {
    id: 'sandbox-practice-2',
    title: 'Partial truth tables',
    description: 'Testing sentences one line at a time',
    chapter: 3,
    subchapter: '15',
    proofs: [
      // worked example of section 15.1 including the values it leaves open
      {
        id: 'fx-p2-q1',
        type: 'partial-truth-table',
        partialTruthTable: {
          prompt: 'This partial truth table shows that the sentence is not a tautology. Fill in every value that the false main connective forces with T or F, and write U where the value is not determined.',
          statement: '(U ∧ T) → (S ∧ W)',
          row: [null, null, null, 'F', null, null, null],
        },
      },
      // exercise 15.D.10
      {
        id: 'fx-p2-q2',
        type: 'partial-truth-table',
        partialTruthTable: {
          prompt: 'Show that this sentence is not a tautology. Complete the line on which it is false, writing U for any value that is not determined.',
          statement: '(A ∧ B) → [(A ∧ C) ∨ (B ∧ D)]',
          row: [null, null, null, 'F', null, null, null, null, null, null, null],
        },
      },
      // the line of exercise 15.H.10 that makes every premise true
      {
        id: 'fx-p2-q3',
        type: 'single-row-truth-table',
        singleRowTruthTable: {
          prompt: 'In the argument ¬A → B, ¬B → C, ¬C → A ∴ ¬A → (¬B ∨ ¬C), every premise is true when A is false and B and C are true. Complete this line for the conclusion and say whether the conclusion is true or false on it.',
          statement: '¬A → (¬B ∨ ¬C)',
          interpretation: { A: false, B: true, C: true },
        },
      },
      // exercise 15.E.3
      {
        id: 'fx-p2-q4',
        type: 'truth-table',
        description: 'Determine whether this sentence is a tautology, a contradiction, or a contingent sentence, using a complete truth table.',
        truthTable: {
          kind: 'formula',
          statement: '[(A → B) → A] → A',
          options: { question: true, partialcredit: true },
        },
        partialCredit: true,
      },
      // exercise 15.E.2, a tautology is true on every valuation
      {
        id: 'fx-p2-q5',
        type: 'evaluate-truth',
        evaluateTruth: '(A → B) ∨ (B → A)',
        answer: true,
      },
    ],
  },
  {
    id: 'sandbox-practice-3',
    title: 'Basic rules for TFL',
    description: 'Natural deduction proofs with the basic rules',
    chapter: 4,
    subchapter: '17',
    proofs: [
      // exercises 17.C.3, 17.C.5, 17.C.8 and 17.C.11
      derivation('fx-p3-q1', BASIC_PROMPT, ['A → (B → C)'], '(A ∧ B) → C', BASIC_RULES),
      derivation('fx-p3-q2', BASIC_PROMPT, ['(C ∧ D) ∨ E'], 'E ∨ D', BASIC_RULES),
      derivation('fx-p3-q3', BASIC_PROMPT, ['(Z ∧ K) ∨ (K ∧ M)', 'K → D'], 'D', BASIC_RULES),
      derivation('fx-p3-q4', BASIC_PROMPT, ['¬(P → Q)'], '¬Q', BASIC_RULES),
      // exercise 17.B.2
      {
        id: 'fx-p3-q5',
        type: 'proof-argument-extraction',
        prompt: 'The following proof is missing its citations (rule and line numbers). Add them, to turn it into a bona fide proof. Additionally, write down the argument that corresponds to the proof.',
        prems: ['A → D'],
        lines: ['A ∧ B', 'A', 'D', 'D ∨ E', '(A ∧ B) → (D ∨ E)'],
        justifications: ['', '', '', '', ''],
        assumptionScopes: [{ start: 0, end: 3 }],
        ruleset: { allow: BASIC_RULES },
      },
    ],
  },
]

const withActivityFields = (item, kind) => ({
  ...item,
  course_id: SANDBOX_COURSE.id,
  kind,
  is_locked: false,
  total_points: item.proofs.length * 100,
  proofs: withProofDefaults(item.proofs),
})

export const getSandboxAssignments = (sessionStart = Date.now()) => (
  SANDBOX_ASSIGNMENTS.map((assignment, index) => {
    const dueAt = addDays(sessionStart, ASSIGNMENT_DAY_OFFSETS[index])
    return {
      ...withActivityFields(assignment, 'assignment'),
      due_at: dueAt,
      due_date: dueAt,
      // the demo closes submissions at the due date
      late_window_days: 0,
    }
  })
)

export const getSandboxPractices = () => (
  SANDBOX_PRACTICES.map((practice) => withActivityFields(practice, 'practice'))
)

## Hunter Logic Frontend
The student and instructor web app for Hunter Logic, a courseware platform for symbolic logic classes. It gives real time feedback on natural deduction proofs, truth tables, and symbolizations in propositional and predicate logic as students work, then regrades every submission on the server.

[![build and budget](https://github.com/m-ades/frontend-logic/actions/workflows/budget.yml/badge.svg)](https://github.com/m-ades/frontend-logic/actions/workflows/budget.yml)
[![license gpl v3](https://img.shields.io/badge/license-gpl%20v3-blue)](LICENSE)
[![node 22](https://img.shields.io/badge/node-22-339933)](https://nodejs.org)
[![react 18](https://img.shields.io/badge/react-18-149eca)](https://react.dev)

**Live:** [hunterlogic.org](https://hunterlogic.org) | **[Try the demo](https://hunterlogic.org/sandbox)** to see the student and instructor views on a sample course.

Grading logic is shared with the backend through a single logic-engine package.

![A finished predicate logic proof with identity, every line checked by the autochecker](.github/screenshots/proof-autochecker.webp)<br>
<sub>Every line of a Fitch predicate logic natural deduction proof with identity checked individually.</sub>

## Menu

- [About the app](#about-the-app)

- [Getting started](#getting-started)

- [Repository layout](#repository-layout)

- [Working on the logic engine](#working-on-the-logic-engine)

- [Contributing](#contributing)

- [Security vulnerability reporting](#security-vulnerability-reporting)

## About the app

### For students

<table align="right"><tr><td>
<img src=".github/screenshots/phone-keypad.webp" alt="Phone keypad" width="240">
<br><sub>Custom mobile keypad for proofs.</sub>
</td></tr></table>

- **Autochecker.** Natural deduction proofs are checked line by line, and a new line opens only once the current one checks out. A filled-in truth table is flagged if any value is wrong. Symbolizations are compared with the answer key on submit, so any logically equivalent answer gets credit.

- **Submissions.** Each submission shows the score and the attempts left. The correct answer appears once every attempt is used. Drafts save automatically.

- **Dashboard.** The student home page shows the current average across all assignments relative to the course-wide average, assignments due vs remaining, links to assignments due soon, and typical time per assignment analytics.

- **Textbook beside the work.** In Fitch courses, *forall x: Calgary* opens next to the assignment, and each section links to its practice.

- **Rules reference.** The rules of the course's notation and rule system, with examples.

- **Symbol input.** The keys follow the course's notation and the problem itself: its sentence letters, predicates, constants, and quantifiers over the variables it uses. Typing `v`, `->`, `<->`, `&&`, `all`, `some`, or a leading `-` produces the matching symbol, along with editor provided bracket matching.

- **Phone keypad.** A keypad tailored to Fitch or Hurley with connective, constant, variable, quantifier, bracket, and predicate keys that update dynamically on a per-question basis, replace the system keyboard on small devices for convenience on the go.

![The student dashboard with grade, progress, upcoming assignments, assignment time, and scores over time](.github/screenshots/student-dashboard.webp)<br>
<sub>The student dashboard: grade, progress, upcoming work, time, and scores.</sub>

![A textbook chapter open beside its practice set, with a symbolization marked correct](.github/screenshots/textbook-practice.webp)<br>
<sub>Chapter 5 of forall x: Calgary beside its practice set.</sub>

### For instructors

- **Assignment builder.** Set attempt limits and per-question partial credit, and restrict which rules a proof may use.

- **Dashboard.** The class view shows:

  - Class average across past-due assignments, completion rate, enrolled students, and assignments posted.

  - Each assignment's class average over time, with averages under 70% marked, next to the grade distribution.

  - Average active minutes students spend, by assignment category.

  - A table of every assignment with its due date, average and letter grade, submissions, completion, average attempts, late submissions, median time, and difficulty.

  - Students below the second-lowest grade on the course's scale (below a D on a standard scale), with how many assignments each is missing.

  - Every assignment due in the next seven days and the days left on each.

- **Assignment breakdown.** Clicking an assignment opens its analytics, the students below passing, and each student's submission. Instructors can publish or lock the assignment from there and export its grades as CSV.

- **Gradebook.** Every student's answer to every question, all attempts included.

- **Roster tools.** Import students from CSV, open each student's profile and score trend, and grant extensions, extra attempts, extra late days, or a waived late penalty to one student or to the whole class.

- **Course settings.** Fitch or Hurley rules, the letter-grade scale, the late policy, and archiving at the end of the term.

- **Textbook controls.** Group chapters into sections, reorder, rename, or hide chapters, attach practice sets to chapters or sections, and preview what students see.

![The instructor dashboard with class average, completion rate, performance trends, and grade distribution](.github/screenshots/instructor-dashboard.webp)<br>
<sub>The instructor dashboard: class metrics, trends, and grade distribution.</sub>

### Problem types

| Type                        | Student task                                                                                                                                                                                              |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Derivation                  | Writes a natural deduction proof in Fitch or Hurley rules.                                                                                                                                                |
| Truth table                 | Builds a full table for a statement, argument, or set of statements, then classifies it (for example, valid or invalid). Instructors can require the main operator or a supporting row to be highlighted. |
| Partial truth table         | Completes one partly filled row, marking each other column T, F, or U (undetermined).                                                                                                                     |
| Single-row truth table      | Receives values for the sentence letters and computes every part of the statement in that row.                                                                                                            |
| Indirect truth table        | Tests an argument with the indirect (short) method on a scratch table, then answers questions.                                                                                                            |
| Nonclassical truth table    | Works an argument on a scratch table with three or more values, such as T, F, and N.                                                                                                                      |
| Symbolic translation        | Symbolizes an English sentence with a given key.                                                                                                                                                          |
| Translation and truth table | Symbolizes an English argument, builds its truth table, and decides validity.                                                                                                                             |
| Translation and derivation  | Symbolizes an English argument and proves its conclusion from its premises by natural deduction.                                                                                                          |
| Proof argument extraction   | Completes a natural deduction proof with blanks (missing statements, rules, or line numbers), then writes out the argument it proves as premises and a conclusion.                                        |
| Evaluate truth              | Decides whether a claim is true or false.                                                                                                                                                                 |
| Multiple choice             | Picks one or more correct answers from a list.                                                                                                                                                            |

## Getting started

### Prerequisites

The app needs Node 22.18 or later and npm. To sign in, you also need the [backend](https://github.com/m-ades/backend-logic) running on port 3000.

### Installation

Clone the repository and install its dependencies:

```bash
git clone https://github.com/m-ades/frontend-logic.git
cd frontend-logic
npm install
```

### Quick start

Start the dev server:

```bash
npm run dev
```

Then open `http://localhost:5173/sandbox` to try both views on demo data. The sandbox never calls the API, so you can use it without the backend.

Vite forwards `/api` requests to `http://localhost:3000`. If your backend runs somewhere else, or requests time out on a slow connection, set these in a `.env` file (the values shown are the defaults):

```dotenv
VITE_API_PROXY_TARGET=http://localhost:3000
VITE_API_TIMEOUT_MS=20000
```

To test on a phone on the same network, run `npm run dev -- --host` and open the network address Vite prints.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Vite with hot reload on port 5173 |
| `npm run build` | Builds the production bundle into `dist` |
| `npm run preview` | Serves the built bundle |
| `npm test` | Runs the Node test runner suites in `test` |
| `npm run typecheck` | Checks types in the TypeScript files |
| `npm run budget` | Fails when the gzipped entry script exceeds its size limit. Run it after a build. |

CI runs the type check, the tests, the build, and the bundle budget on every pull request and every push to `main`.

## Repository layout

```text
frontend-logic/
├── src/
│   ├── pages/            Route screens for students and instructors
│   ├── components/
│   │   ├── problems/     Editors and checker wiring for each problem type
│   │   ├── textbook/     Chapter reader, structure editor, and practice links
│   │   ├── layout/       App shell, sidebar, header, and split views
│   │   └── ui/           Shared controls, dashboards, gradebook, and the symbol keyboard
│   ├── context/          Auth, courses, layout, theme, and sandbox state
│   ├── hooks/            Data loading, drafts, sessions, and checking
│   ├── lib/              Logic systems, rulebooks, and statement display
│   ├── runtime/          Route wiring for the real app and the sandbox
│   ├── sandbox/          Demo courses, students, and analytics
│   ├── utils/            API client, formatting, and submission helpers
│   └── landing/          Public landing page
├── public/
│   ├── textbook-assets/  Sanitized forall x: Calgary chapters
│   ├── fonts/            Logic symbol font
│   └── landing/          Landing page assets
├── scripts/              Textbook import, math font build, and bundle budget
├── test/                 Node test runner suites
└── vendor/               Packed logic engine from the backend
```

## Working on the logic engine

The engine source lives in the backend under `packages/logic-engine`. This repository installs a packed copy of it from `vendor`, so make checking and grading changes in the backend and keep engine code out of `vendor` and `src`.

To change the engine, clone [Backend Logic](https://github.com/m-ades/backend-logic) next to this repository, make the change there, and then run these from the backend folder, passing this repository's path:

```bash
npm run export:logic-engine -- ../frontend-logic
npm run test:parity -- ../frontend-logic
```

The first packs the engine into `vendor` and installs it here. The second checks that both the archive and the installed copy in `node_modules` match the backend source. If it reports a stale logic-engine package, the archive is older than the backend source: run `export:logic-engine` again. After pulling a change that replaces the archive, run `npm install` so `node_modules` picks it up.

## Contributing

We welcome contributions from anyone, especially students and instructors of symbolic logic. Feel free to open issues or suggestions, making sure to pick the bug report or feature request template.

Pull requests should branch from `main`, fill in the pull request template, and pass CI before you ask for review.

## Security vulnerability reporting

To report a vulnerability privately, use the **Report a vulnerability** button on this repository's **Security** tab, and include what you found and the steps to reproduce it.

---

Licensed under [GPL v3](LICENSE). Uses code from [LogicPenguin](https://github.com/frabjous/logicpenguin) by Kevin Klement (GPL v3). Course text adapted from [*forall x: Calgary*](https://github.com/rzach/forallx-yyc) by P. D. Magnus, Tim Button, Aaron Thomas-Bolduc, and Richard Zach ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

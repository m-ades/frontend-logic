// LICENSE: GNU GPL v3 You should have received a copy of the GNU General
// Public License along with this program. If not, see
// https://www.gnu.org/licenses/.

import { checkers as localcheckers } from '@logic-app/logic-engine/checkers.js';
import { hasNonEmptyAnswerIndices } from '@logic-app/logic-engine/multiple-choice-utils.js';
import { resolvePartialCredit } from '@logic-app/logic-engine/question.js';
import type { Checker, CheckerOptions, Checkers } from '@logic-app/logic-engine/checkerTypes.js';
import type { AnswerKey, StoredQuestion } from '@logic-app/logic-engine/question.js';

interface LocalProblem {
    myproblemtype?: string;
    myanswer?: unknown;
    myquestion?: StoredQuestion;
    options?: CheckerOptions;
    getAnswer: () => unknown;
}

const hasAnswerKey = (question?: Pick<AnswerKey, 'answerIndices'> | null) =>
    Object.hasOwn(question ?? {}, 'answer')
    || Object.hasOwn(question ?? {}, 'answerIndex')
    || hasNonEmptyAnswerIndices(question);

export async function localCheck(prob: LocalProblem) {
    // read info from problem
    const problemtype = prob.myproblemtype;
    const rightans = prob.myanswer;
    const givenans = prob.getAnswer();
    const question = prob.myquestion;
    // sanity checks
    if (!question || !problemtype || (typeof givenans === 'undefined')) {
        return false;
    }
    const hasEmbeddedAnswer = [question, question.subquestions, question.questions]
        .flat()
        .some(hasAnswerKey);
    // Some sandbox question types embed the correct answer directly in the
    // question payload instead of passing it through myanswer.
    if ((typeof rightans === 'undefined') && !hasEmbeddedAnswer) {
        return false;
    }
    const checkerOptions = prob.options ?? {};
    const partialcredit = resolvePartialCredit({
        ...question,
        options: { ...question.options, ...checkerOptions },
    });
    // a type name read at runtime can't tell the compiler which answer and question go with it
    const check = localcheckers[problemtype as keyof Checkers] as Checker<unknown, unknown, unknown, unknown> | undefined;
    if (!check) {
        return false;
    }
    return check(question, rightans, givenans, partialcredit, true, checkerOptions);
}

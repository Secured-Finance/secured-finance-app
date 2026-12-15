const { readFileSync } = require('node:fs');
const { relative } = require('node:path');

const [, , runner, path] = process.argv;
const results = JSON.parse(readFileSync(path, 'utf8'));
const counts = {
    jest: [
        results.numPassedTests,
        results.numFailedTests,
        results.numPendingTests,
        results.numTodoTests,
    ],
    cypress: [
        results.totalPassed,
        results.totalFailed,
        results.totalPending,
        results.totalSkipped,
    ],
}[runner];

if (
    !Array.isArray(counts) ||
    !counts.every(n => Number.isSafeInteger(n) && n >= 0)
) {
    throw new Error('Missing or invalid test counts for ' + runner);
}

const [passed, failed, pending, other] = counts;
if (runner === 'jest' && pending) {
    for (const suite of results.testResults) {
        const skipped = suite.assertionResults.filter(
            test => test.status === 'pending' || test.status === 'disabled'
        ).length;
        if (skipped) {
            console.log(
                `Pending tests in ${relative(
                    process.cwd(),
                    suite.name
                )}: ${skipped}`
            );
        }
    }
}
const label = runner === 'jest' ? 'todo' : 'skipped';
console.log(
    `${runner}: ${passed} passed, ${failed} failed, ${pending} pending, ${other} ${label}`
);
if (!passed || failed) {
    throw new Error(`${runner} must execute passing tests with no failures`);
}

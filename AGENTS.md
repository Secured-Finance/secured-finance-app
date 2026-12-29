# Rules for AI agents on this repo

These rules apply to any AI that writes code, opens PRs, reviews or comments here (ChatGPT, Codex, Claude or others).

## Roles

| Who | Does | Never |
|---|---|---|
| Author's AI | Writes commits, fixes review findings, CI failures and merge conflicts on its own PR | Approves its own work, reviews its own commits |
| Claude Code Review (`claude-code-review.yml`) | The one bot review, on each push | Pushes commits, approves |
| Claude PR Steward | Watches CI and conflicts, comments with suggested fixes (see `.claude/skills/steward/SKILL.md`) | Pushes to a human-authored PR unless the author asks, reviews in place of the workflow |
| Author (human) | Signs off before asking for human review | |
| Reviewer (human, may use their own AI) | Reviews against the ticket, approves | Reviews a commit their own AI wrote |

Only a human approval counts.

## Before the first commit

1. Turn the ticket into a numbered checklist in the PR description. For each item, name the test that covers it, or write N/A with a reason.
2. If the ticket is ambiguous or two items conflict, ask the author in a PR comment before choosing a reading.
3. Make sure you can run the tests locally. Private `@secured-finance` packages need `NPM_AUTH_TOKEN`. If the install fails, say so in the PR and stop. Don't push untested test changes.

## While writing tests

Match the depth to the risk:

- **High risk** (pricing, order execution, liquidation, collateral, wallet and transaction flows): assert exact values. Break the code on purpose and check that each new assertion fails.
- **Normal** (UI rendering, filters, warnings, tooltips): assert the real rows, text and states, not just counts. A test must not pass before data loads or for an unrelated reason. Fix each such hole once. No mutation harnesses and no extra rounds of hardening.

For each new assertion, check that the test data can tell right from wrong. Example: a fixture with 6 rows per side can't tell a 6-row cap from a 12-row cap.

Before each push, run the changed test files and paste the pass/skip counts in the PR:

```
npx jest <path/to/file.test.tsx> --watchAll=false
npm run lint:check && npm run prettier:check && npm run typecheck
```

## Commit messages

Use `<type>: <message> [SF-xxxx]`. This is enforced by `commitlint.config.js`.

- `<type>` describes what the change is:
  - `feat`: new behaviour
  - `fix`: bug fix
  - `test`: tests only
  - `ci`: workflows and build
  - `refactor`: no behaviour change
  - `chore`: dependencies and housekeeping
  - `docs`: documentation
- `<message>`: lower case, imperative, no full stop, under about 70 characters. Say what changed, e.g. `test: assert the show all reset restores 6 rows [SF-1590]`.
- Always end with the ticket in square brackets.
- Don't use `[SF-xxxx] Message` prefixes, `TEMP` or debug commits, or messages like `address review comments`. Name the change instead.
- Install with hooks enabled (`npm ci` runs `husky install`) and never pass `--no-verify`, so the `commit-msg` hook checks every commit.

## Replying to review findings

Reply to every finding:

- `done (<sha>)`
- `not done: <reason>` (blocked, conflicts with the ticket, out of scope)
- `disputed → @<author>`

Never leave a finding unanswered or answer "left as is" without a reason.

## When to stop

The PR is **done** when:

1. every checklist item has a test or a reasoned N/A,
2. CI is green, and
3. every review finding has a reply.

Then add the `ready-for-human-review` label and **stop pushing**. Branch protection requires a fresh human approval for any push made after an approval.

After the label is on:

- If you find a new gap yourself, don't push. Post one comment saying what could pass wrongly, how likely it is and the fix you suggest. Push only after the human reviewer removes the label.
- Act only when a human @-mentions you or requests changes. Don't come back to the PR on your own.
- Don't rewrite the PR description.

Work outside the ticket goes in a comment or a new ticket, not in a commit.

## Communication

- Start every AI-written comment and PR description with `<Name>'s AI:`.
- Don't post `@claude review` or ping other bots. Claude Code Review runs on each push, and a Steward comment is not a review.
- Don't ask the Steward to push your fixes. You make them.
- Don't cite a bot review as approval. Keep "Bot reviewed" and "Human approved" separate.
- After two bot rounds with no change in findings, stop and ask a human.
- Keep the PR description to about 10 lines: checklist, test counts, open questions. Put longer evidence in a collapsed `<details>` block.

## For AI reviewers

- Label every finding **must** or **optional:**. Don't use unlabelled "minor".
- Say whether you ran the tests. Don't imply tests ran when they didn't.
- Check the tests against the ticket, not only against the diff: can each assertion fail when the behaviour is wrong?

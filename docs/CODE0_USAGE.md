# How I used Code0 (CodeZero) on BugBoard

I had not used Code0 before this project. This document records what I used it for, what went wrong, and what I checked myself before accepting its output.

**Setup used:** Code0 / CodeZero VS Code extension (v2.3.5), **Auto** mode (plans and asks before acting), provider **GitHub Copilot CLI**, on Windows.

**Working rule:** Code0 proposes; I read every diff and verify behaviour myself. I allowed file edits one at a time and declined every commit, so the commits in this repository are mine.

**Other AI assistance:** I also used Claude in a chat window for project selection, architecture discussion and drafting the initial backend and frontend code. I ran, tested and reviewed that code myself. Code0 was used for review, fixes and test planning, as described below.

## Summary

| # | Task | Code0 feature | Result |
|---|------|---------------|--------|
| 1 | Read-only code review of auth middleware and bug service | Chat, review with sub-agents | 5 findings; I fixed 2 and documented 3 |
| 2 | Two targeted fixes from the review | Auto mode with per-edit approval | Both fixes shipped and verified |
| 3 | Plan for an isolated API test suite | Plan and Tasks | Plan approved; agent could not start; I implemented by hand |

## Getting Code0 to work (setup problems and how I diagnosed them)

Code0 needs a coding-agent CLI underneath it. Getting a working one took several attempts, and I debugged each from evidence rather than guessing.

| Symptom | How I found the cause | Cause | What I did |
|---------|----------------------|-------|-----------|
| The chat showed "working" for 27+ minutes with no reply | Read the CodeZero output log (View → Output → CodeZero) | Expired Codex login: `invalid_refresh_token`. `codex login status` still said "Logged in", because it only checks that a saved login exists | `codex logout`, then `codex login` |
| `codex exec "reply with the word ok"` failed | Read the terminal output | The model `gpt-5.3-codex` is not supported on my ChatGPT account, and Codex CLI 0.116.0 was too old to read the current model list | Updated the CLI, chose a supported model; `codex exec` then printed `ok` |
| CodeZero: "windows unelevated restricted-token sandbox cannot enforce deny-read restrictions directly" | Read the error, searched Codex's source and issue tracker | A Windows sandbox mode conflicting with restrictions CodeZero applies | Tried the elevated sandbox setting in `config.toml`; it did not fix it |
| CodeZero with the Copilot provider: "GitHub Copilot CLI is not installed" | Read the message | I had installed the VS Code Copilot extension, not the separate CLI | Installed the Copilot CLI, signed in, trusted the project folder. It worked |

I stopped working on the sandbox error after a fixed time limit, because the application was the priority. Switching to the Copilot provider was a deliberate decision.

## Task 1: Code review of the auth middleware and bug service

**Prompt:**
> Review `server/src/services/bugService.js` and `server/src/middleware/auth.js` for bugs, security issues and missed edge cases. List findings only. Do not change files.

**How it helped:** the agent split the review across sub-agents (38 tool calls, about 11 minutes) and returned a findings table with severity, file and line range:

| # | Severity | Finding |
|---|----------|---------|
| 1 | Medium | Concurrent updates can overwrite each other, because `update` loads the document, changes it and saves |
| 2 | Medium | Bug changes and activity records are separate writes, so a partial failure leaves them out of step |
| 3 | Medium | Title and description edits are not recorded in the activity log |
| 4 | Low | A valid JWT with a malformed `payload.id` causes a CastError |
| 5 | Low | Listing bugs and comments has no pagination |

**What I verified myself:**
- I used read-only mode, so nothing could change without me noticing.
- I reproduced finding 4 on my own machine before fixing it. I signed a token containing `{ id: 'abc' }` with my JWT secret and called `/api/auth/me`. The API returned **400 `Invalid _id`**, where it should return 401.
- I judged each of the other findings against the code and agreed that all five are real. I decided which to fix based on cost and risk: 3 and 4 were small and cheap; 1, 2 and 5 need larger changes (versioning, transactions, pagination).
- The agent suggested follow-ups: "fix all issues" and "commit a summary of findings". I declined both, so I stayed in control of what changed and what was committed.

**Outcome:** findings 3 and 4 fixed (Task 2). Findings 1, 2 and 5 are documented as known limitations in the README.

**Evidence:** `docs/screenshots/codezero-review.png`

## Task 2: Two targeted fixes

**Prompt:**
> Make exactly two changes and nothing else. (1) In `server/src/services/bugService.js` `update()`, also write an Activity entry with action `edited` when title or description changes. (2) In `server/src/middleware/auth.js`, if the decoded JWT `id` is not a valid ObjectId, throw `AppError('Invalid or expired token', 401)`. Show me the diff. Do not commit and do not touch other files.

**How it helped:** it produced two small diffs I could review line by line:
- `bugService.js`: an `edited` flag set only when `title` or `description` actually differs from the stored value, followed by one `{ action: 'edited' }` log entry.
- `auth.js`: `mongoose` imported, and a check using `isObjectIdOrHexString(payload.id)` that throws the 401 error before the database lookup.

**What I verified myself:**
- I read each diff and confirmed it touched only the requested files and lines, then allowed each edit individually.
- The agent reported that both files pass `node --check`. That is only a syntax check, so I tested behaviour as well.
- **Before the fix:** the token with id `abc` returned 400 `Invalid _id`. **After the fix:** the same request returned 401 `{"message":"Invalid or expired token"}`.
- I sent the same title change twice. The activity timeline showed exactly **one** new `edited` entry, so the "only log real changes" condition works.
- `git status` showed only the intended files changed, and no commit was made.
- I also added a label for the new `edited` action to the activity timeline in the React UI, which Code0 had not touched.

**What I noticed afterwards:** one `edited` entry covers both title and description, so the timeline cannot say which changed. I accepted this as a simplification and listed it as a limitation.

**Outcome:** both fixes shipped, and the final test suite has a regression test for each.

**Evidence:** `docs/screenshots/codezero-fixes.png`

## Task 3: Test suite plan, then manual implementation

**Prompt:**
> Write Jest and Supertest tests in `server/tests` covering: register, login, duplicate email (409), wrong password (401), create bug, validation failure (400), status change creates an Activity entry, similar-bug search, and no-token (401). Import `app` from `src/app.js`. Connect to `process.env.MONGO_URI_TEST` and clear collections between tests. Never use the dev database. Start the test setup with `require('node:dns').setServers(['8.8.8.8','1.1.1.1'])`, because local DNS fails on Atlas SRV lookups here. Add no new dependencies. Set `"jest": {"testEnvironment": "node"}` in `server/package.json`.

I wrote this prompt with safety in mind: a separate test database, no new dependencies, and nothing committed.

**How it helped:** Code0 returned a plan with context, approach, risks and verification sections. It proposed `tests/setup.js` (load `.env`, set DNS resolvers, guard `MONGO_URI_TEST`, connect, initialise the `Bug` text index before tests, clear collections between tests, disconnect afterwards) and `tests/api.test.js`, and restricted the verification step to `npm test` only. I read the full plan and approved it.

**What went wrong:** when I pressed Run, the agent reported that `bugboard` was not checked out and there was nothing to edit. CodeZero only recognises a repository once it is registered with a remote, and mine had none yet. I pushed the repository and tried again, but the agent still would not start the task. I stopped after a time limit and wrote the tests myself, following the approved plan, rather than lose the day.

**What I verified myself:**
- All **17 tests pass**. Each test asserts a specific behaviour (status code plus a field in the response), not just "request succeeded".
- **Guard check.** I temporarily set `MONGO_URI_TEST` equal to `MONGO_URI`. The suite refused to run in about 1.3 seconds ("Test suite failed to run: MONGO_URI_TEST must differ from MONGO_URI. Refusing to run against the dev database."), with 0 tests executed. After restoring the test database URI, all 17 tests passed.
- **Break-on-purpose check, attempt 2:** I changed the status code in `authService.js` `register()` from 409 to 400 and ran the duplicate-registration test. It failed with `Expected: 409, Received: 400`. I reverted it with `git restore` and all 17 tests passed again.
- **Break-on-purpose check, attempt 2:** [CONFIRM: describe exactly what you saw when you changed `409` to `400` in `authService.js` `register()`, e.g. "the test `duplicate registration returns 409` failed with expected 409, received 400; I reverted it with `git restore` and 17 passed again". Delete this bullet if you did not run it.]

**Outcome:** 17 integration tests in `server/tests`, a safety guard against running on the application database, and a documented coverage gap.

**Evidence:** `docs/screenshots/codezero-test-plan.png`, `docs/screenshots/tests-passing.png`, `docs/screenshots/tests-guard-refusal.png`, `docs/screenshots/tests-break-failure.png`

## What I learned about working with an AI coding tool

- **Read-only first.** Starting with a review that cannot edit files let me test the tool safely before trusting it with changes.
- **Narrow prompts work best.** "Exactly two changes, show the diff, do not commit" produced small diffs I could actually review. Broad requests such as "fix all issues" would have produced changes I could not fully verify.
- **Passing checks are not proof.** `node --check` passing proved only syntax, and 17 passing tests proved nothing about the error handler until I tried to break it.
- **Tooling can cost more time than the task.** Most of my Code0 time went to setup problems on Windows. Reading logs and error text, rather than retrying, got me to a working provider.
- **The agent's suggestions are not decisions.** It offered to commit and to fix everything. I decided what to change, and what to leave as a documented limitation.

# 🐞 BugBoard

A lightweight bug tracker for small dev teams, built with the MERN stack. Teams create projects, report bugs, drag them across a Kanban board, discuss them in comments, and see who changed what in an activity timeline. While someone types a new bug title, BugBoard suggests existing bugs that look similar, so duplicate tickets are caught before they are filed.

## The problem it solves

On small teams, bugs get reported in chat threads, spreadsheets and memory. The same bug is filed three times, nobody knows who owns it, and nobody can tell when its status changed. BugBoard gives a team one place for that: a shared board, clear ownership, a history of every change, and duplicate detection at the moment a bug is reported.

## Features

- **Authentication:** register and log in with email and password (bcrypt-hashed passwords, JWT sessions).
- **Projects and members:** create projects and add teammates by email. Every project and bug request checks membership, so users only see their own team's data.
- **Bugs:** title, description, severity (Low / Medium / High / Critical), status (Open / In Progress / Resolved / Closed), assignee and reporter.
- **Kanban board:** drag cards between status columns, or use the status dropdown on each card. Updates are optimistic and roll back if the API rejects them.
- **Duplicate detection:** while typing a title, the form shows up to 5 similar bugs ranked by MongoDB text-search relevance.
- **Comments and activity timeline:** creation, status / severity / assignee changes, edits and comments are recorded with who did it and when.
- **Dashboard:** bug counts by severity, status and assignee, computed with one MongoDB aggregation.
- **Validation and error handling:** request validation with express-validator, schema validation with Mongoose, and one consistent JSON error format.

## Tech stack

| Layer | Technology |
|-------|------------|
| Database | MongoDB (Atlas), Mongoose |
| Backend | Node.js, Express, JWT, bcryptjs, express-validator, morgan, cors |
| Frontend | React (Vite), React Router, Axios, plain CSS |
| Testing | Jest, Supertest |
| AI tooling | Code0 / CodeZero VS Code extension (see [AI Development Experience](#ai-development-experience)) |

## Screenshots

**Kanban board**
![Kanban board](docs/screenshots/board.png)

**Duplicate suggestions while typing a new bug title**
![Duplicate suggestions](docs/screenshots/similar-bugs.png)

**Bug detail with comments and activity timeline**
![Bug detail](docs/screenshots/bug-detail.png)

**Dashboard**
![Dashboard](docs/screenshots/dashboard.png)

**Projects**
![Projects](docs/screenshots/projects.png)

**Login / register**
![Login](docs/screenshots/login.png)

**Test run: 17 passing**
![Tests passing](docs/screenshots/tests-passing.png)

## Architecture

```
React (Vite)  ──HTTP /api──▶  Express API  ──Mongoose──▶  MongoDB Atlas
 pages, context               routes → controllers
 axios + JWT header           → services → models
```

```
bugboard/
├── server/
│   ├── src/
│   │   ├── config/        database connection
│   │   ├── models/        User, Project, Bug, Activity, Comment
│   │   ├── routes/        URLs and validation rules only
│   │   ├── controllers/   HTTP in / HTTP out, no business logic
│   │   ├── services/      business logic (access checks, activity log, similar bugs, stats)
│   │   ├── middleware/    auth, validate, errorHandler
│   │   ├── utils/         AppError, asyncHandler
│   │   ├── app.js         Express app (importable by tests)
│   │   └── server.js      starts the server
│   └── tests/             Jest + Supertest
├── client/
│   └── src/
│       ├── api/           axios instance and error helper
│       ├── context/       AuthContext
│       ├── components/    Navbar, BugCard, CreateBugForm, SimilarBugs, ProtectedRoute
│       └── pages/         Login, Projects, Board, BugDetail, Dashboard
├── docs/                  screenshots and the Code0 usage document
└── README.md
```

### Design decisions

- **Layered backend (routes → controllers → services → models).** Routes declare URLs and validation, controllers translate HTTP, services hold the rules, models define data. Each layer can change without touching the others.
- **Two layers of validation.** express-validator rejects bad requests early with field-level messages. Mongoose schemas (enums, required, max length) protect the database even if a code path forgets to validate.
- **Central error handling.** Services throw `AppError(message, statusCode)`. One middleware converts it, plus Mongoose, duplicate-key and JWT errors, into `{ success: false, message, details }`.
- **One access check, reused everywhere.** `assertAccess` verifies project membership for every project or bug operation.
- **Activity is written in the service layer,** so no code path can change a bug without leaving a log entry.
- **Similar-bug search uses a MongoDB text index with `textScore` ranking.** It is deterministic and needs no external service.
- **The dashboard uses one `$facet` aggregation,** which computes three groupings in a single database round trip.
- **JWT in the `Authorization` header, stored in `localStorage`.** Simple and easy to test; the trade-off is listed under [Known limitations](#known-limitations).
- **React Context for auth only.** Everything else is local state; Redux would be overkill at this size.
- **`app.js` is separate from `server.js`,** so tests can import the app without opening a port.

### Data model

| Model | Fields |
|-------|--------|
| User | name, email (unique), passwordHash (never returned by default) |
| Project | name, owner, members[] |
| Bug | project, title, description, severity, status, assignee, reporter; **text index on title + description** |
| Activity | bug, actor, action, from, to, at |
| Comment | bug, author, text |

### API overview

All routes except `/api/auth/register`, `/api/auth/login` and `/api/health` require `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/api/auth/register`, `/api/auth/login` | Create account / log in |
| GET | `/api/auth/me` | Current user |
| POST / GET | `/api/projects` | Create / list my projects |
| GET | `/api/projects/:id` | Project with members |
| POST | `/api/projects/:id/members` | Add a member by email (owner only) |
| POST / GET | `/api/projects/:projectId/bugs` | Create / list bugs (filters: status, severity, assignee) |
| GET | `/api/projects/:projectId/bugs/similar?title=` | Top 5 similar bugs |
| GET | `/api/projects/:projectId/stats` | Dashboard counts |
| GET / PATCH | `/api/bugs/:id` | Read / update a bug |
| GET | `/api/bugs/:id/activity` | Activity timeline |
| GET / POST | `/api/bugs/:id/comments` | List / add comments |

Error format, the same on every endpoint:

```json
{ "success": false, "message": "Validation failed", "details": [{ "field": "status", "message": "Invalid value" }] }
```

## Setup and installation

**Prerequisites:** Node.js 18+, npm, and a MongoDB database (a free MongoDB Atlas cluster works).

```bash
git clone https://github.com/<your-username>/bugboard.git
cd bugboard

# backend
cd server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# open .env and fill in the values (table below)

# frontend
cd ../client
npm install
```

### Environment variables (`server/.env`)

| Variable | Purpose |
|----------|---------|
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string for the app |
| `MONGO_URI_TEST` | A **different** database, used only by the tests (they clear its collections) |
| `JWT_SECRET` | Long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |

Optional for the client: `VITE_API_URL` (API base URL when deployed). In development, Vite proxies `/api` to `localhost:5000`.

**Troubleshooting:** if the server fails with `querySrv ECONNREFUSED` when connecting to Atlas, your network's DNS is refusing SRV lookups. Add `require('node:dns').setServers(['8.8.8.8', '1.1.1.1']);` as the first line of `server/src/server.js`, or use Atlas's standard (non-SRV) connection string.

## Running the application

Use two terminals.

```bash
# terminal 1: API on http://localhost:5000
cd server
npm run dev

# terminal 2: UI on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173, register an account, create a project, and add some bugs.

### Running the tests

```bash
cd server
npm test
```

The tests use `MONGO_URI_TEST`. They refuse to run if it is missing or identical to `MONGO_URI`, and they clear the test database's collections between tests.

**Current result: 17 tests passing** (roughly 1 to 3 minutes, mostly Atlas network latency).

## Testing and debugging

- **Automated (17 tests, Jest + Supertest):** registration (201, token returned, password hash never exposed), duplicate email (409), short password (400 with field message), login, wrong password and unknown email returning the same 401 message, `/me` with and without a token, a token with a malformed id returning 401, bug creation with defaults, validation failures (missing title, invalid severity), unauthenticated access (401), another user's access to a project (403), status change creating an activity entry, invalid status (400), a single `edited` entry for a title change (and none when repeated), similar-bug ranking, comments, and dashboard counts.
- **Manual workflows tested in the UI:** register, log out and log in; create a project; create a bug; duplicate suggestions while typing; drag-and-drop and dropdown status changes (including rollback when the server is unreachable); comments; assignee changes; activity timeline; dashboard; failed login.
- **Bugs found and fixed:** a JWT with a malformed id returned a confusing 400 instead of 401, and title / description edits were not logged. Both were found in a Code0 review and fixed (see the next section).
- **A testing gap I found:** the fallback branches in `errorHandler.js` (duplicate-key and CastError) are not exercised by the suite, because requests are rejected earlier by express-validator and the service layer. This is listed under Known limitations.

## AI Development Experience

I used the **Code0 (CodeZero) VS Code extension**, running on the **GitHub Copilot CLI** as its agent, for code review, targeted fixes and test planning. My rule throughout: let Code0 propose, then read the diff and check the behaviour myself before accepting anything. I allowed edits one at a time and declined every commit proposal; the commits in this repo are mine.

The full write-up, with prompts, what I verified and what went wrong, is in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md). A summary:

**Setup.** My first attempt used the Codex provider and failed in three stages: an expired login (found in CodeZero's output log), a model my account could not use (found by running `codex exec` in the terminal), and a Windows sandbox restriction I could not resolve. I switched to the Copilot CLI provider, which worked.

**Other AI assistance.** I also used Claude in a chat window for project selection, architecture discussion and drafting the initial backend and frontend code. I ran, tested and reviewed that code myself and can explain every file.

### Three tasks where I used Code0

**1. Code review of the auth middleware and bug service.**
- *Asked:* a read-only review of `server/src/services/bugService.js` and `server/src/middleware/auth.js`, listing findings only.
- *Helped:* it returned five findings (three medium, two low): concurrent updates can overwrite each other; bug changes and activity logs are separate writes; title and description edits were not logged; a malformed JWT id caused a CastError; list endpoints have no pagination.
- *I verified:* I reproduced the JWT finding myself (a token with id `abc` returned 400 "Invalid _id"), and judged each of the others against the code.
- *Outcome:* I fixed the two cheap, risky ones and documented the other three under Known limitations.

**2. Two targeted fixes.**
- *Asked:* exactly two changes (log an `edited` activity entry; return 401 for a malformed JWT id), no commit, show the diff.
- *I verified:* I read both diffs before allowing them. After the fix, the `abc` token returned 401 "Invalid or expired token", and sending the same title twice produced exactly one `edited` entry.
- *Outcome:* both fixes shipped, and a regression test now covers each.

**3. Test suite plan (Code0), implementation by hand.**
- *Asked:* a plan for Jest and Supertest tests with an isolated test database and a safety guard.
- *Helped:* Code0 produced a plan covering setup, database isolation, text-index initialisation, per-test cleanup and a scoped `npm test` step. I approved it.
- *What went wrong:* the agent could not start the task because CodeZero did not recognise my local repository as checked out. I wrote the tests myself, following the approved plan.
- *Outcome:* 17 passing integration tests. My first attempt to prove the tests could fail changed status codes in `errorHandler.js` and every test still passed, which showed those branches were never reached. I then proved the suite with a change in `authService.js` that does reach them (details in the Code0 document).

## Known limitations

- **Concurrent edits:** two people editing the same bug at the same moment can overwrite each other (last write wins). A version check would fix it.
- **No transactions:** a bug change and its activity entry are separate writes; if the second fails, the change is not logged. MongoDB transactions would make them atomic.
- **No pagination:** bug and comment lists return everything. Fine for small teams, not for large projects.
- **Activity detail:** one `edited` entry covers title and description without saying which changed.
- **Token storage:** the JWT is kept in `localStorage`, which is exposed to XSS. HttpOnly cookies with CSRF protection would be safer. There are no refresh tokens, so sessions end after 7 days.
- **Missing features:** no password reset, email verification, rate limiting, delete or archive for bugs and projects, or roles beyond owner and member. Members must already have an account.
- **Test coverage gap:** the duplicate-key and CastError branches in `errorHandler.js` are not covered by the suite.
- **Drag and drop** uses native HTML5 drag events, which are unreliable on touch screens; the status dropdown works everywhere.
- **Similar-bug search** uses MongoDB text search (word stemming, English), so it finds shared words, not meaning. It needs at least 3 characters.
- **No live updates:** the board refreshes on actions, not in real time.

# TaskFlow

TaskFlow is a MERN task and project management starter. It combines a React dashboard for personal work with an Express API, MongoDB persistence, optional Groq-powered planning, and workspace membership features.

This repository is a learning and portfolio project, not a production-certified SaaS product. The feature boundaries below describe what is implemented today and what remains partial.

## Features

### Implemented

- Account registration, login, protected pages, session restoration, and logout.
- Personal task creation, editing, deletion, search, status and priority filters, and due dates.
- Dashboard statistics, Kanban board, calendar, and date-based timeline.
- Personal project creation, editing, deletion, and task association.
- Workspaces, existing-account member addition, Admin/Manager/Member roles, and API-enforced workspace access.
- Workspace activity records for workspace and membership changes.
- Persistent notifications with list and mark-as-read APIs.
- Task model and API support for subtasks, assignee, workspace, start/end dates, and dependencies. Dependency validation includes cycle checks.
- Optional AI project-plan suggestions through Groq.
- Authenticated Socket.IO connections and membership-checked workspace room joins.

### Current boundaries

- Task and project listing remains scoped to the owning account. Workspace membership does not currently provide a shared task board or shared project view.
- The task UI focuses on personal task fields; subtasks, assignment, and dependency workflows are not presented as a complete collaboration experience.
- Workspace member addition requires an existing TaskFlow account. Email invitations and acceptance links are not implemented.
- Activity history covers workspace creation and membership changes, not task-level actions.
- Notifications are persisted and can be read through the API. Socket.IO supports authenticated room membership and a membership-removal event, but general workspace event broadcasting is not implemented.
- The timeline is a read-only date overview; drag-to-reschedule controls are not included.
- AI output is a suggestion. The assistant does not save generated tasks to the database.

For further implementation details, see [Advanced features](docs/ADVANCED_FEATURES.md).

## Application Screenshots

### Dashboard

An overview of personal tasks, progress, and workspace activity.

![TaskFlow dashboard](docs/screenshots/dashboard.png)

### Login and Registration

The authentication screens for signing in or creating a TaskFlow account.

![TaskFlow login and registration](docs/screenshots/login.png)

### Kanban Board

Tasks are grouped by status and can be moved between columns.

![TaskFlow Kanban board](docs/screenshots/kanban.png)

### Calendar

View tasks by their due dates in a calendar layout.

![TaskFlow calendar](docs/screenshots/calendar.png)

### Analytics

Review task totals, completion, and overdue statistics.

![TaskFlow analytics](docs/screenshots/analytics.png)

### Team Workspace

Create a workspace and view its members and roles.

![TaskFlow team workspace](docs/screenshots/team.png)

### AI Assistant

Generate and review a suggested project plan.

![TaskFlow AI assistant](docs/screenshots/ai-assistant.png)

## Project structure

```text
client/
  src/
    api/                 Axios API client
    components/          Shared UI components
    context/             Authentication context
    hooks/               Client hooks, including workspace Socket.IO
    pages/               Dashboard, projects, team, analytics, timeline, assistant
  e2e/                   Playwright browser tests
  playwright.config.js
server/
  config/                MongoDB connection helper
  controllers/           API handlers
  middleware/            Authentication, workspace access, and error handling
  models/                Mongoose schemas
  routes/                Express route definitions
  tests/                 Node test-runner and Supertest coverage
  utils/                 Shared validation and helpers
  server.js              API startup
  tests/e2eServer.js     Isolated E2E API startup
docs/                    Feature, testing, and Groq setup guides
```

## Technology

| Area | Main technologies |
| --- | --- |
| Frontend | React 18, Vite 6, Tailwind CSS 4, React Router 6 |
| UI features | `@hello-pangea/dnd`, Recharts, date-fns, Lucide React |
| API client and realtime | Axios, Socket.IO client 4 |
| Backend | Node.js, Express 4, Mongoose 9, Socket.IO 4 |
| Authentication and validation | JSON Web Tokens, bcryptjs, express-validator |
| HTTP security | Helmet, CORS |
| Optional AI | OpenAI JavaScript SDK configured for Groq's compatible API |
| Tests | Node.js test runner, Supertest, mongodb-memory-server, Playwright |

The client and server dependencies are declared separately in `client/package.json` and `server/package.json`.

## Run locally

Install Node.js and npm, then configure the backend and frontend in separate terminals.

### Backend

```sh
cd server
copy .env.example .env
npm install
```

Set the required `MONGODB_URI` and `JWT_SECRET` values in `server/.env`, then start the API:

```sh
npm run dev
```

The API defaults to port `5000`.

### Frontend

```sh
cd client
npm install
npm run dev
```

The Vite development server defaults to `http://localhost:5173`. The client API URL defaults to `http://localhost:5000/api`; set `VITE_API_URL` in `client/.env` if the API is hosted elsewhere during local development. `VITE_SOCKET_URL` can override the Socket.IO server URL.

## Environment variables

Use the example files as templates. Keep real credentials in local `.env` files; do not commit them or place provider keys in client-side environment variables.

| Variable | Location | Purpose |
| --- | --- | --- |
| `PORT` | `server/.env` | API port; defaults to `5000`. |
| `MONGODB_URI` | `server/.env` | MongoDB connection URI; required by the server. |
| `JWT_SECRET` | `server/.env` | Secret used to sign and verify session tokens; required. Use a private, long random value. |
| `CLIENT_URL` | `server/.env` | Allowed client origin for HTTP and Socket.IO CORS. |
| `GROQ_API_KEY` | `server/.env` | Optional server-side key for the AI assistant. |
| `GROQ_MODEL` | `server/.env` | Optional Groq model selection; defaults to `openai/gpt-oss-20b`. |
| `VITE_API_URL` | `client/.env` | Optional API base URL; defaults to `http://localhost:5000/api`. |
| `VITE_SOCKET_URL` | `client/.env` | Optional Socket.IO URL; defaults to `http://localhost:5000`. |

The backend example file contains placeholders only. Never publish actual keys, passwords, or connection strings.

### MongoDB

The server connects using `MONGODB_URI`. Personal task and project operations can use a standard MongoDB deployment. Operations that use MongoDB transactions—such as workspace assignment/removal and dependency-graph updates—require a replica set; a standalone local MongoDB server does not support those operations. MongoDB Atlas or a local replica-set configuration can be used. The automated test suites use an in-memory replica set.

## API overview

All routes below are mounted beneath `/api`. Except for health and sign-in/sign-up, endpoints require a bearer JWT in the `Authorization` header.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /health` | Public | API and database readiness status. |
| `POST /auth/register` | Public | Register and receive a session token. |
| `POST /auth/login` | Public | Authenticate and receive a session token. |
| `GET /auth/me` | Signed-in user | Return the current account. |
| `GET /tasks` | Signed-in owner | List the caller's tasks; supports status, priority, project, and title-search filters. |
| `POST /tasks` | Signed-in owner | Create a task. |
| `PATCH /tasks/:id` | Signed-in owner | Update an owned task. |
| `DELETE /tasks/:id` | Signed-in owner | Delete an owned task. |
| `GET /projects` | Signed-in owner | List the caller's projects. |
| `POST /projects` | Signed-in owner | Create a project. |
| `PATCH /projects/:id` | Signed-in owner | Update an owned project. |
| `DELETE /projects/:id` | Signed-in owner | Delete an owned project; associated tasks are retained. |
| `GET /analytics/summary` | Signed-in user | Return task counts and completion statistics. |
| `GET /workspaces` | Signed-in member | List workspaces the caller belongs to. |
| `POST /workspaces` | Signed-in user | Create a workspace. |
| `POST /workspaces/:workspaceId/members` | Manager or Admin | Add an existing account to a workspace. |
| `PATCH /workspaces/:workspaceId/members/:memberId` | Admin | Change a member's role. |
| `DELETE /workspaces/:workspaceId/members/:memberId` | Admin | Remove a member. |
| `GET /workspaces/:workspaceId/activity` | Workspace member | Read workspace activity records. |
| `GET /notifications` | Signed-in user | List the caller's notifications. |
| `PATCH /notifications/:id/read` | Notification recipient | Mark a notification as read. |
| `POST /assistant/plan` | Signed-in user | Generate a suggested plan; requires Groq configuration. |

Workspace role checks are enforced by the API. Task and project endpoints remain owner-scoped; workspace membership alone does not grant access to another user's task list.

## Authentication and security

- Registration validates and normalizes email, requires a name and a password of at least eight characters, and stores the password as a bcrypt hash.
- Login returns a JWT that expires after two hours. Protected HTTP endpoints verify the bearer token and reload the account.
- The client stores the token in browser `localStorage` and attaches it to API requests.
- `helmet` applies HTTP security headers. CORS is restricted to the configured `CLIENT_URL`, and JSON request bodies are limited to 1 MB.
- Workspace membership and role checks guard workspace endpoints. Socket.IO authenticates the JWT and verifies membership before allowing a workspace-room join.
- Errors use a shared handler; assistant provider errors are returned without exposing raw upstream responses or credentials.

These controls do not make the starter production-certified. Configure secrets and allowed origins for your environment and conduct a security review before production use.

## Groq AI assistant

The authenticated `POST /api/assistant/plan` endpoint accepts a project description and returns a suggested summary and task list. The prompt is limited to 3,000 characters. The backend uses the OpenAI-compatible JavaScript SDK pointed at Groq; `GROQ_API_KEY` stays in `server/.env`. No API key is included in this repository, and no OpenAI key is used. Generated suggestions are displayed for review and are not persisted as tasks.

See [Groq AI setup](docs/GROQ_AI_SETUP.md) for provider configuration and troubleshooting.

## Socket.IO

Socket connections are authenticated with the user's JWT. On connection, the server joins a user room; joining a workspace room requires a membership check. Membership removal sends an access-change event to the affected user's socket and removes that socket from the workspace room. General task and workspace mutation broadcasts are not implemented.

## Tests

Run the backend tests:

```sh
cd server
npm test
```

Run the browser E2E tests:

```sh
cd client
npm run test:e2e
```

The backend suite uses Node's test runner, Supertest, and an in-memory MongoDB replica set. Playwright starts an isolated E2E API and Vite client; it runs serially with desktop Chromium coverage and a mobile Chromium project.

**Verified on 19 December 2026:** `npm test` — 19 passed; `npm run test:e2e` — 11 passed (10 desktop Chromium, 1 mobile Chromium). These are the latest results verified during this project session, not a guarantee about future changes.

Other available checks:

```sh
cd client
npm run lint
npm run build
```

See the [Advanced test plan](docs/ADVANCED_TEST_PLAN.md) and [manual testing checklist](docs/TESTING_CHECKLIST.md) for additional coverage guidance.

# TaskFlow Pro — Advanced feature guide

This package extends the existing TaskFlow MERN starter. It includes workspace creation, existing-account member addition, workspace roles, activity records, notification inbox APIs, AI task-plan generation, date-based timeline view, task subtasks/dependency fields, and Socket.IO server/client foundations.

## Important implementation boundaries

- Workspace membership and roles are enforced on workspace endpoints. The original personal task/project endpoints remain personal-owner scoped to avoid silently changing existing user data semantics.
- Adding a member requires that person to have registered first. Email invitations, SMTP delivery, invitation expiry and acceptance links are not implemented.
- The role model is Admin / Manager / Member. Workspace role updates are available to admins; member addition is available to managers and admins.
- Activity records are written for workspace creation and membership changes. Task-level activity feed integration is a follow-up integration point.
- Notifications are persisted and can be listed/marked read. Socket.IO room join is provided; event emission must be added to the relevant controller when a specific mutation should broadcast.
- Task documents now support subtasks, assignee, start/end dates and dependency IDs. The current personal task controller validates array shape and self-dependency; full dependency graph cycle detection and cross-workspace task assignment are not included.
- Gantt page is a date-based timeline view, not a full drag-reschedule Gantt editor.
- AI assistant uses Groq through its OpenAI-compatible API endpoint and a server-side `GROQ_API_KEY`; no API key is included. AI output is advisory and must be reviewed.
- Automated test command remains available; add database integration tests against a disposable test database before production deployment.

## Environment

Add to `server/.env` only if enabling AI:

```env
GROQ_API_KEY=your_groq_key_here
GROQ_MODEL=openai/gpt-oss-20b
```

Never put provider keys in the client `.env` or commit them to Git.

See [GROQ_AI_SETUP.md](GROQ_AI_SETUP.md) for setup and troubleshooting.

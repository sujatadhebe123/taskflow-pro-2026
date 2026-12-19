# Advanced TaskFlow test plan

## Workspace and roles
1. Register two separate accounts.
2. Account A creates a workspace.
3. Account A adds Account B using B's registered email.
4. Verify B sees the workspace after refresh.
5. Verify a non-manager member cannot add another member (403).
6. Verify only an admin can change roles (403 for manager/member).
7. Verify a user who is not a workspace member receives 404 for workspace endpoints.

## Subtasks and dates
1. Create a task with `subtasks: [{"title":"Write API"},{"title":"Test API"}]`.
2. Verify task response includes both subtasks.
3. Update a subtask completion flag and verify it persists.
4. Set startDate/endDate and verify task appears on Timeline.
5. Try setting the task as its own dependency; expect 400.

## Activity and notifications
1. Create workspace and add a member.
2. Check `GET /api/workspaces/:workspaceId/activity` as a workspace member.
3. Check `GET /api/notifications` as the added member.
4. Mark a notification read using `PATCH /api/notifications/:id/read`.

## AI assistant
1. Without GROQ_API_KEY, POST `/api/assistant/plan` should return 503 with a clear configuration message.
2. With a valid Groq key in `server/.env`, send a project description and verify the JSON summary/tasks response.
3. Test blank and overlong prompts; expect 400.

## Existing regression tests
- Register/login/logout and protected route behavior.
- Personal task/project CRUD and owner isolation.
- Kanban status persistence, calendar dates, analytics totals.
- `npm run lint`, `npm run build`, `npm test`.

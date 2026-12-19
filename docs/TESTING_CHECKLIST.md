# Manual acceptance checklist

## Authentication
- [ ] Register with valid name, email and password.
- [ ] Duplicate email is rejected with a readable message.
- [ ] Invalid email / short password is rejected.
- [ ] Login succeeds with correct credentials and fails with incorrect credentials.
- [ ] Refreshing a protected page keeps the session; logout returns to login.

## Tasks
- [ ] Create a task with title, status, priority and due date.
- [ ] Edit the task and confirm the change persists after refresh.
- [ ] Delete a task after confirmation.
- [ ] Search by title and filter by status and priority.
- [ ] Drag a task to another Kanban column and verify the status persists.
- [ ] Verify overdue indicator for a past due date.

## Projects and analytics
- [ ] Create, rename and delete a project.
- [ ] Associate a task with a project.
- [ ] Calendar displays dated tasks on the correct day.
- [ ] Analytics counts match the tasks shown in the workspace.

## Data isolation and resilience
- [ ] Register a second account and confirm it cannot see the first account's tasks/projects.
- [ ] Stop the API and confirm the UI displays an error rather than crashing.
- [ ] Run frontend lint/build and backend tests.

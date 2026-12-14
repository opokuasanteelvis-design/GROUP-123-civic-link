# Feature Requirement: Admin Review, Assignment & Status Tracking

- **Related FRs:** FR-05, FR-06, FR-07, FR-08, FR-09
- **Summary:** Administrators can filter and review all reports, assign responsibility, and update status (`Submitted` → `Under Review` → `Assigned` → `In Progress` → `Resolved`, or `Rejected` with a required note). Every change appends an immutable `status_history` record with timestamp and actor. Reporters can view only their own reports and history.

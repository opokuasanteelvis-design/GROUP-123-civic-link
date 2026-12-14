# Sprint 1 Plan — Initiation & Foundation

- **Sprint / Week:** Week 1–3 (Foundation Phase)
- **Sprint Goal:** Establish repository structure, database schema, authentication, and initial UI/API skeleton.
- **Tasks:**
  1. Set up GitHub repository, `.gitignore`, `.env.example`, and `README.md`.
  2. Create MySQL `schema.sql` and `seed-example.sql`.
  3. Build Express server skeleton with health endpoint, auth routes, and report routes.
  4. Build responsive frontend pages (Login/Register, Reporter View, Admin View).
  5. Add automated API tests covering core requirements and authorization.
- **Acceptance Criteria:**
  - Users can register, sign in, submit a report, and receive a unique reference code.
  - Admins can review, assign, and update report statuses with history logging.
  - Failed SMS calls do not prevent saving reports.
  - Automated tests pass.
- **Risks / Blockers:** MySQL local availability (mitigated via dual `mysql` / `sqlite` driver support) and SMS sandbox credentials (mitigated via documented mock adapter).

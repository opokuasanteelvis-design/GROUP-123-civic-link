# CivicLink

> One-sentence description: Campus students, staff, and community residents can report non-emergency infrastructure and environmental problems and track their resolution status so that issues are resolved transparently without getting lost in informal channels.

## The problem
Universities and surrounding communities experience everyday infrastructure and environmental problems—such as damaged facilities, overflowing waste bins, potholes, leaking pipes, and faulty streetlights. Today, these issues are reported through informal conversations, phone calls, or messaging groups, making it hard to record them consistently, identify who is responsible, or track progress. CivicLink provides a single, traceable reporting and administrative workflow so reporters know their issue was received and acted upon.

## Core features
1. User registration and role-based authentication (Reporter & Administrator) - see [docs/03-requirements/authentication.md](docs/03-requirements/authentication.md)
2. Problem report submission with unique reference code generation and optional location/photo - see [docs/03-requirements/report-submission.md](docs/03-requirements/report-submission.md)
3. Administrator review, assignment, and status updates with audit history - see [docs/03-requirements/admin-tracking.md](docs/03-requirements/admin-tracking.md)
4. Reporter status tracking and SMS sandbox notification integration - see [docs/03-requirements/sms-notifications.md](docs/03-requirements/sms-notifications.md)

Later (out of scope for now): Emergency dispatch, direct integration with university/government maintenance systems, online payments, AI classification, and native Android/iOS mobile apps.

## External service and data
- External service: SMS sandbox / test API (with a clearly labelled mock adapter fallback in `SMS_PROVIDER=mock`)
- Data stored: `users`, `reports`, and `status_history` (MySQL schema in `database/schema.sql`, with local SQLite dev/test support)

## Team (roles rotate every 3 weeks)
| Name | GitHub | Role (weeks 1-3) |
|------|--------|------------------|
|      | @      | Project manager  |
|      | @      | Lead developer   |
|      | @      | Tester           |
|      | @      | Documentation lead |

## Process model
Iterative and Incremental (Agile Scrum-inspired weekly sprints) - see [docs/02-process-model/process-model.md](docs/02-process-model/process-model.md)

## Documentation
| Folder | Contents |
|--------|----------|
| [docs/01-proposal](docs/01-proposal) | Problem statement, member profiles |
| [docs/02-process-model](docs/02-process-model) | Process model justification |
| [docs/03-requirements](docs/03-requirements) | SRS, requirements, elicitation notes |
| [docs/04-uml](docs/04-uml) | UML diagrams |

## How to run
1. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Copy `.env.example` to `.env` in the project root. Keep `DB_DRIVER=sqlite` for zero-config local testing, or set `DB_DRIVER=mysql` and run `database/schema.sql` and `database/seed-example.sql` in MySQL 8.0+.
3. Start the server:
   ```bash
   npm start
   ```
   Open `http://localhost:3000` in your browser.
4. Run the automated Jest + Supertest suite:
   ```bash
   npm test
   ```

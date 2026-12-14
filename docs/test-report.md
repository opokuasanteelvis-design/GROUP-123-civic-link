# CivicLink Test Report

- **Date:** 2026-12-14
- **Test Runner:** Jest (`jest --runInBand`) + Supertest
- **Suite File:** `tests/api.test.js`
- **Database Mode During Test:** In-memory SQLite (`DB_DRIVER=sqlite`, `SQLITE_PATH=:memory:`)
- **SMS Mode During Test:** Mock adapter (`SMS_PROVIDER=mock`) and local HTTP stub server for Africa's Talking (`TC-07b`, `TC-08`)

## Automated Test Results (Actual Observed Output)

- **Test Suites:** 1 passed, 1 total
- **Tests:** 10 passed, 10 total
- **Execution Time:** 4.709 s

| Test ID | Scenario Verified | Observed Result |
| --- | --- | --- |
| `AUTH-01` | Register user, store bcrypt hash (`$2a$`/`$2b$`), ignore client `role: 'admin'`, reject duplicate email (`409`) | **PASS** (129 ms) |
| `AUTH-02` | Login valid reporter/admin, reject wrong password (`401`), enforce `/api/auth/me` (`401`/`200`) and `/api/admin/reports` (`403`/`200`) | **PASS** (146 ms) |
| `TC-10` | Reject unauthenticated access to `/api/reports/mine` (`401`) | **PASS** (5 ms) |
| `TC-01 & TC-07` | Create report, ignore spoofed `reporter_id`, generate `CL-YYYY-XXXXXX` code, trigger simulated SMS (`simulated: true`) | **PASS** (6 ms) |
| `TC-02` | Reject report submission with blank title (`400`) | **PASS** (8 ms) |
| `TC-03` | Prevent another reporter from viewing private report (`403`) or its status history (`403`); verify `?reference_code=` filter and `updated_at` | **PASS** (20 ms) |
| `TC-04` | Prevent reporter from calling `PATCH /api/admin/reports/:id` (`403`) | **PASS** (7 ms) |
| `TC-05 & TC-06` | Require note when rejecting (`400`), allow admin assignment + status update (`200`), and record `status_history` | **PASS** (10 ms) |
| `TC-07b` | Send `apiKey` header and form-urlencoded body to Africa's Talking stub (`simulated: false`, `mode: 'africastalking-sandbox'`) | **PASS** (37 ms) |
| `TC-08` | Preserve saved report (`201`) when Africa's Talking endpoint is unreachable (`delivered: false`) | **PASS** (16 ms) |

## Items Not Executed in This Environment (Manual / External Verification Needed)

- **Live MySQL 8.0+ Execution:** MySQL is not installed in the local test environment; `database/schema.sql`, `database/seed-example.sql`, and `backend/src/db.js` (`mysql2/promise`) should be verified against a live MySQL instance before the final demo.
- **Live Africa's Talking Sandbox Credentials:** Tested against a local HTTP stub server; verify with a real `AT_API_KEY` if you want live messages in the Africa's Talking web simulator.
- **Manual Mobile Browser Walkthrough (`TC-09`):** CSS media queries (`@media (max-width: 900px)` and `@media (max-width: 760px)`) are in place; perform a visual check on a physical phone or browser DevTools mobile viewport before presenting.

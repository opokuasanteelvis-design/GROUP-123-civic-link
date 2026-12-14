# Feature Requirement: Problem Report Submission

- **Related FRs:** FR-02, FR-03, FR-04
- **Summary:** Authenticated users submit a report with `environment` (`Campus` or `Community`), `category`, `title`, `description`, and optional `location_text` and `photo`. The backend generates a unique reference code (`CL-YYYY-XXXXXX`) and records the initial `Submitted` entry in `status_history`.

# Feature Requirement: Authentication & Role-Based Access

- **Related FRs:** FR-01, FR-05, FR-06, NFR-01
- **Summary:** Users can register as reporters and sign in with email and password. Passwords are stored as bcrypt hashes. Protected endpoints require a valid JWT, and administrative endpoints enforce `role === 'admin'`.

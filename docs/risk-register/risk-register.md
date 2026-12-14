# CivicLink Risk Register

| Risk | Probability | Impact | Mitigation / Response | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| Scope becomes too large | Medium | High | Keep MVP to agreed core features; defer optional functions; approve scope changes. | Project Manager | Active |
| SMS sandbox unavailable or restricted | Medium | Medium | Check access early; use clearly labelled mock adapter fallback (`SMS_PROVIDER=mock`) without failing report saves. | Lead Developer | Mitigated |
| Team member unavailable or workload uneven | Medium | High | Break tasks into small deliverables; review progress weekly; reassign transparently. | Project Manager | Active |
| Git merge conflicts or lost work | Medium | Medium | Use feature branches, frequent commits, and pull request reviews. | Lead Developer | Active |
| Unauthorized access to reports or admin functions | Medium | High | Enforce server-side JWT authentication, ownership checks, and admin role checks; test negative cases. | Tester | Mitigated |
| Database errors or data loss | Low-Medium | High | Use schema scripts, parameterized queries, and sample seed data. | Lead Developer | Active |
| Mobile interface difficult to use | Medium | Medium | Use responsive CSS grid/flex layouts and test on phone-sized viewports. | UI/UX Coordinator | Active |
| Secrets or personal data committed to GitHub | Low-Medium | High | Use `.env`, `.gitignore`, `.env.example`, and non-sensitive test data. | All members | Mitigated |

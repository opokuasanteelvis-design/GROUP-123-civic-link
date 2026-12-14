# Feature Requirement: SMS Sandbox Notifications

- **Related FRs:** FR-10, NFR-04
- **Summary:** Report submission and status updates trigger an external SMS sandbox notification. When sandbox credentials are unavailable, the system uses a clearly labelled mock adapter (`SMS_PROVIDER=mock`). A failed SMS call never prevents saving a valid report or status update.

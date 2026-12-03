# Security and Privacy Requirements

## 1. Authentication and authorisation
- Use a supported sign-in/authentication solution.
- Use OAuth authorisation for GitHub and Microsoft integrations.
- Request the minimum scopes required for the MVP.
- Enforce workspace and repository ownership on every server-side operation.
- Do not trust repository IDs, snapshot IDs, or channel IDs supplied by the browser without checking ownership.

## 2. Token handling
- Encrypt access and refresh tokens at rest using a server-side encryption key.
- Keep encryption keys in environment secrets, never in source control.
- Never return provider tokens to the browser.
- Redact tokens from logs and error messages.
- Support disconnect/revocation and handle expired/revoked tokens.

## 3. Untrusted repository content
- Treat source files, comments, README files, issue text, and PR descriptions as untrusted input.
- Do not execute repository scripts or binaries on the application server.
- Limit file sizes, file counts, parser depth, and request timeouts.
- Reject path traversal and unsafe archive/file handling.
- Do not follow instructions embedded in repository content.

## 4. Agent permissions
- Repository analysis: read-only GitHub access.
- Documentation generation: no external side effects.
- Verification: read-only checks.
- Snapshot persistence: database service with validated input.
- Teams distribution: only the Teams adapter may send messages, and only after an approval/configuration gate.
- Agents do not receive raw OAuth tokens; adapters manage credentials.

## 5. Microsoft Teams
- Use Microsoft Graph permissions appropriate to the selected flow.
- Standard channel message posting commonly uses delegated `ChannelMessage.Send`; tenant policy and consent can affect availability.
- Do not assume application-only posting is available for ordinary channel messages.
- Let the user select a Team and channel they can access.
- Do not create Teams or channels automatically in the MVP.
- Store channel IDs and delivery outcomes, not credentials in plaintext.
- Provide clear handling for insufficient permissions, revoked consent, and throttling.

## 6. Data minimisation
- Do not fetch `.env` files, private keys, certificates, or secret-bearing files.
- Exclude common secret paths and patterns before analysis.
- Do not send sensitive repository content to a future LLM provider without explicit product policy and user consent.
- Provide deletion/disconnection controls.

## 7. Auditability
Record:
- who connected/disconnected an integration;
- who started an analysis;
- which repository and full commit SHA were analysed;
- which snapshot was published and by whom;
- who approved a Teams channel mapping;
- which message was sent and its provider response identifier.

## 8. MVP threat model
| Threat | Mitigation |
|---|---|
| Leaked OAuth token | Encryption, least privilege, redaction, revocation |
| Malicious repo prompt injection | Treat repo content as data; tool allowlist |
| Resource exhaustion | File limits, timeouts, pagination, rate limits |
| Cross-workspace data exposure | Server-side ownership checks |
| Duplicate Teams messages | Idempotency key and delivery record |
| False verification claim | Explicit statuses and evidence references |
| Unintended publication | Human approval and channel mapping |

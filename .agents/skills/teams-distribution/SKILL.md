---
name: teams-distribution
description: Posts an approved documentation snapshot notification to a user-selected Microsoft Teams channel.
---

# Teams Distribution Skill

## Purpose
Notify a configured engineering channel that a new documentation snapshot is available.

## Inputs
- published snapshot ID and URL
- repository name
- release/ref label and full commit SHA
- verification summary
- Teams channel mapping
- explicit approval/notification policy

## Allowed tools
- Microsoft Graph adapter methods only
- notification delivery persistence service

## Procedure
1. Confirm snapshot is published and URL is accessible to intended recipients.
2. Confirm Teams integration is connected and channel mapping is enabled.
3. Confirm required approval/policy is satisfied.
4. Build a concise message with repository, ref, abbreviated SHA, changed areas, verification counts, and snapshot link.
5. Send using the authorised Microsoft Graph flow.
6. Persist provider message ID and delivery status.
7. Return sent/failed outcome and actionable error details.

## Output
Notification delivery ID, status, provider message ID if available, and error details.

## Rules
- Never create a Team or channel in the MVP.
- Never send before the snapshot is published.
- Never send duplicate messages for the same idempotency key.
- Do not expose OAuth tokens.
- If permission is missing or consent is revoked, report failure; do not bypass tenant policy.
- Do not state that a message was sent until Graph confirms success.

---
name: snapshot-management
description: Validates and stores immutable documentation snapshots associated with exact repository commits.
---

# Snapshot Management Skill

## Purpose
Persist reviewed documentation as a historical record.

## Inputs
- analysis run ID
- repository ID
- full commit SHA
- Markdown content and content hash
- verification summary
- publisher identity and approval record

## Allowed tools
- snapshot persistence service
- content hashing service

## Procedure
1. Confirm the run is in `awaiting_review` and belongs to the repository/workspace.
2. Confirm the target SHA is present and immutable.
3. Confirm a user approval record exists.
4. Validate content and verification summary.
5. Compute/verify content hash.
6. Create a new snapshot record.
7. Return snapshot ID and canonical application URL.

## Output
Snapshot ID, commit SHA, content hash, publication time, and snapshot URL.

## Rules
- Never overwrite an existing published snapshot.
- Do not mutate published Markdown or commit SHA.
- Duplicate requests must be idempotent.
- Do not label the snapshot fully verified if checks failed, were inconclusive, or were not run.

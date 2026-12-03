---
name: documentation-verification
description: Checks generated documentation claims and references against evidence at the pinned repository revision.
---

# Documentation Verification Skill

## Purpose
Determine which documentation claims are supported by available repository evidence.

## Inputs
- target commit SHA
- Markdown draft and structured claims
- evidence inventory
- supported verification rules

## Allowed tools
- read-only repository metadata and file lookup
- OpenAPI/schema parsers
- Markdown link checker
- available CI/check-run metadata reader

## Procedure
1. Confirm evidence commit SHAs match the target SHA unless explicitly identified as comparison evidence.
2. Check referenced paths and line ranges.
3. Check supported API claims against parsed OpenAPI/route definitions.
4. Check supported schema claims against parsed schema/migration artefacts.
5. Check Markdown links and internal anchors.
6. Attach available CI status as separate evidence.
7. Assign each check one status: `passed`, `failed`, `not_run`, or `inconclusive`.
8. Produce a summary without hiding failures or missing checks.

## Output
A list of verification checks, statuses, messages, evidence IDs, and aggregate counts.

## Rules
- A passing static check does not prove runtime correctness.
- A missing CI result is `not_run`, not `passed`.
- Conflicting evidence is `inconclusive` until resolved.
- Do not edit the draft; return findings to the orchestrator.

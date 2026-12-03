---
name: documentation-generation
description: Generates commit-specific technical documentation from structured repository facts and evidence.
---

# Documentation Generation Skill

## Purpose
Create a readable Markdown draft describing a specific repository revision.

## Inputs
- repository identity
- full commit SHA and selected ref
- structured analysis facts
- evidence inventory
- optional change-impact result
- documentation template version

## Allowed tools
- deterministic Markdown templates
- formatting and link helpers

## Procedure
1. Validate that all facts refer to the target SHA or are explicitly marked as base-revision comparison facts.
2. Organise facts into project overview, architecture observations, dependencies, APIs, data/schema, configuration, and change summary.
3. Attach evidence references to factual statements.
4. Mark inferences and confidence explicitly.
5. Mark unknown or unsupported areas instead of filling gaps with guesses.
6. Add snapshot metadata: repository, ref, full SHA, generation time, generator version.
7. Return Markdown draft and a structured claim list for verification.

## Output
- Markdown document
- claims list
- evidence references
- warnings and unknown sections

## Rules
- Do not invent setup commands, environment variables, API behaviour, or business rules.
- Never include secrets.
- Do not describe an unrun test as passing.
- Keep generated output deterministic where possible.
- Draft only; do not publish snapshots or notify Teams.

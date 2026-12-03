---
name: change-impact-analysis
description: Compares two repository revisions and maps changed artefacts to potentially affected documentation.
---

# Change Impact Analysis Skill

## Purpose
Identify what changed between a base and target commit and which documentation areas may need review.

## Inputs
- repository ID
- base commit SHA
- target commit SHA
- repository analysis facts for both revisions, if available

## Allowed tools
- read-only GitHub compare API
- deterministic file-pattern and symbol mapping

## Procedure
1. Validate both SHAs and ensure they belong to the repository.
2. Retrieve changed file paths and commit metadata.
3. Classify each changed file (API route, schema/migration, dependency, config, test, docs, other).
4. Map classifications and known symbols to documentation sections.
5. Compare extracted facts where both revisions have analysis data.
6. Mark impact confidence and explain the mapping evidence.
7. Identify deletions/renames separately.

## Output
A list of changed files, change categories, affected documentation sections, evidence, confidence, and unresolved/unknown impacts.

## Rules
- Do not claim a feature was added merely because a file was added.
- Do not claim runtime behaviour changed unless evidence supports it.
- Label impact mapping as heuristic when based on file patterns.
- Never edit documentation or repository files.

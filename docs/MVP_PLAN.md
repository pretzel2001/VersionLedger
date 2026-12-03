# Five-Day MVP Plan

The original time budget discussed was approximately 2–3 hours per day (10–15 hours total). This plan is intentionally a thin vertical slice. It is not realistic to build every feature in the full product specification in that time.

## Day 1 — Foundation and GitHub
- Create Next.js + TypeScript project.
- Configure PostgreSQL and Drizzle.
- Implement GitHub OAuth/app connection using the simplest supported setup.
- List accessible repositories.
- Save selected repository.
- Resolve selected branch to full commit SHA.

**Done when:** the app can select a repository and display its default branch and resolved SHA.

## Day 2 — Repository analysis
- Fetch a bounded list of files.
- Parse `package.json`, selected TypeScript/JavaScript files, OpenAPI (if present), and SQL schema/migrations (if present).
- Build a structured repository summary and evidence list.
- Show unsupported file types and skipped files.

**Done when:** one supported repository produces a structured analysis result with file-path evidence.

## Day 3 — Documentation and verification
- Render deterministic Markdown from structured facts.
- Add source/evidence references and commit SHA.
- Implement basic checks: evidence path exists, Markdown links, OpenAPI path references where supported.
- Store analysis run and draft output.

**Done when:** a user can view a generated draft and see passed/failed/not-run checks.

## Day 4 — Snapshots and comparison
- Publish a draft as an immutable snapshot.
- Store full commit SHA and content hash.
- Select a second revision and generate another snapshot.
- Show a simple diff or changed-section comparison.
- Add Markdown download.

**Done when:** two revisions have separate downloadable snapshots and a visible comparison.

## Day 5 — Teams notification and polish
- Configure Microsoft identity/Graph access if app registration and tenant consent are available.
- List Teams/channels accessible to the user.
- Save a repository-to-channel mapping.
- Post an approved notification with a link to the snapshot.
- Add loading/error states and a short demo script.

**Done when:** publishing a snapshot can trigger one Teams channel message, or the UI clearly reports why the integration cannot be completed (e.g. tenant consent unavailable).

## If time runs short

Prioritise in this order:
1. GitHub repository + commit SHA.
2. Structured analysis.
3. Markdown generation.
4. Evidence and basic verification.
5. Immutable snapshots.
6. Teams notification.

Do not sacrifice evidence correctness or security to squeeze in a flashy AI feature.

## Demo scenario

Use a small repository with:
- a package manifest;
- one or two API routes;
- a small schema/migration;
- a README;
- two commits that change one endpoint or schema field.

Demonstrate:
1. Analyse the earlier commit.
2. Generate and publish snapshot A.
3. Analyse the later commit.
4. Show the changed implementation and affected documentation.
5. Generate and verify snapshot B.
6. Compare A and B.
7. Send a Teams notification linking to B.

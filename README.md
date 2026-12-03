# Software Documentation Intelligence Platform

A GitHub-connected platform that analyses software repositories, creates commit-specific technical documentation, checks documentation claims against implementation evidence, preserves historical snapshots, and distributes verified updates to Microsoft Teams.

## Product statement

Turn a changing codebase into a traceable, comparable technical knowledge history.

The platform is not intended to replace GitHub Copilot or other coding assistants. Its focus is the documentation lifecycle: repository analysis, feature/change traceability, versioned documentation, verification records, historical comparison, and controlled distribution.

## Core workflow

1. Connect a GitHub repository.
2. Select a branch, tag, or commit.
3. Analyse supported repository artefacts.
4. Detect changes relative to a previous revision.
5. Generate technical documentation for the exact commit.
6. verify documentation claims against source/API/schema/test evidence.
7. Save an immutable documentation snapshot associated with the commit SHA.
8. Compare snapshots and documentation health over time.
9. Optionally notify a configured Microsoft Teams channel.

## MVP constraints

- One GitHub repository per initial workspace.
- Support a deliberately narrow set of file types and conventions.
- No paid AI subscription or local LLM required.
- Static analysis and templates are the source of truth in the MVP.
- Do not execute arbitrary repository code on the application server.
- Teams publishing is opt-in and uses explicit user-authorised Microsoft Graph access.
- Keep previous snapshots; never silently overwrite them.

## Suggested stack

- Next.js + TypeScript
- PostgreSQL
- Drizzle ORM (or Prisma; choose one, do not mix)
- GitHub REST API via Octokit
- Microsoft Graph API for Teams
- Zod for runtime validation
- Markdown renderer with sanitisation
- Background job runner for analysis workflows

## Repository layout

```text
.
├── app/                    # Next.js routes and UI
├── components/             # UI components
├── lib/
│   ├── github/              # GitHub API client and repository access
│   ├── analysis/            # Parsers and deterministic analyzers
│   ├── agents/              # Agent orchestration and skill registry
│   ├── documentation/       # Markdown generation and snapshot logic
│   ├── verification/        # Evidence and verification checks
│   ├── microsoft-graph/     # Teams integration
│   ├── db/                  # Database schema and queries
│   └── security/            # Auth, permissions, secret handling
├── skills/                  # Agent skill specifications
├── docs/                    # Product and engineering documentation
└── drizzle/                 # Database migrations
```

## Documentation in this repository

- `docs/PRODUCT_SPEC.md` — product requirements and scope
- `docs/ARCHITECTURE.md` — initial architecture overview
- `docs/SOFTWARE_ARCHITECTURE.md` — detailed component architecture, workflow and data flow
- `docs/FOLDER_STRUCTURE.md` — recommended repository folder tree and module responsibilities
- `docs/AGENT_DESIGN.md` — agent model, orchestration, boundaries
- `docs/DATA_MODEL.md` — proposed relational data model
- `docs/SECURITY.md` — security and permission requirements
- `docs/MVP_PLAN.md` — five-day implementation plan
- `docs/DECISIONS.md` — architecture decision records

## Agent skills

The Markdown skill definitions are in `skills/`:

- `repository-analysis/SKILL.md`
- `change-impact-analysis/SKILL.md`
- `documentation-generation/SKILL.md`
- `documentation-verification/SKILL.md`
- `snapshot-management/SKILL.md`
- `teams-distribution/SKILL.md`
- `workflow-orchestrator/SKILL.md`

These are project-specific skill contracts. They describe what each agent is allowed to do, the inputs it needs, the outputs it must return, and its failure conditions. They are not automatically executable merely because they are Markdown files; the application must implement tools and an orchestrator that enforce these contracts.

## Important product principles

1. Every snapshot is pinned to a full Git commit SHA.
2. Every generated claim should have a source or be marked as an inference/unknown.
3. Verification results describe what was checked; they must not imply that unrun tests passed.
4. A failed or incomplete analysis must not be presented as verified documentation.
5. External notifications require an explicit channel mapping and valid user-authorised permissions.
6. Agents return structured results; application services perform validated database writes and external side effects.

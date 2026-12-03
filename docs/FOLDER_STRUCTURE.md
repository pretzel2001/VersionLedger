# Repository Folder Structure

This document defines the recommended physical layout of the codebase. It is deliberately a modular monolith: one Next.js application with clear domain boundaries.

## Recommended tree

```text
software-documentation-intelligence-platform/
│
├── app/                              # Next.js App Router
│   ├── (auth)/                       # Sign-in and callback pages
│   ├── (dashboard)/                  # Authenticated product screens
│   │   ├── dashboard/
│   │   ├── repositories/
│   │   ├── analysis-runs/
│   │   ├── documentation/
│   │   ├── history/
│   │   └── settings/
│   ├── api/                          # Thin HTTP route handlers
│   │   ├── integrations/
│   │   │   ├── github/
│   │   │   └── microsoft/
│   │   ├── repositories/
│   │   ├── analysis-runs/
│   │   ├── snapshots/
│   │   └── notifications/
│   ├── layout.tsx
│   └── page.tsx
│
├── components/                       # Reusable UI
│   ├── layout/
│   ├── repositories/
│   ├── analysis/
│   ├── documentation/
│   ├── verification/
│   ├── history/
│   └── integrations/
│
├── lib/                              # Server-side application modules
│   ├── agents/                       # Skill contracts and orchestration
│   │   ├── contracts/
│   │   ├── registry.ts
│   │   ├── orchestrator.ts
│   │   └── workflow-state.ts
│   │
│   ├── github/                       # GitHub API adapter
│   │   ├── client.ts
│   │   ├── repositories.ts
│   │   ├── revisions.ts
│   │   └── comparisons.ts
│   │
│   ├── analysis/                     # Deterministic repository parsers
│   │   ├── parsers/
│   │   │   ├── package-json.ts
│   │   │   ├── typescript-routes.ts
│   │   │   ├── openapi.ts
│   │   │   └── sql-schema.ts
│   │   ├── evidence/
│   │   └── repository-analyzer.ts
│   │
│   ├── change-impact/                # Revision comparison and impact mapping
│   │   ├── classifiers/
│   │   └── impact-analyzer.ts
│   │
│   ├── documentation/                # Markdown generation and snapshots
│   │   ├── templates/
│   │   ├── markdown-renderer.ts
│   │   └── snapshot-service.ts
│   │
│   ├── verification/                 # Deterministic documentation checks
│   │   ├── checks/
│   │   ├── verification-runner.ts
│   │   └── verification-types.ts
│   │
│   ├── microsoft-graph/              # Microsoft Teams adapter
│   │   ├── client.ts
│   │   ├── teams.ts
│   │   └── message-builder.ts
│   │
│   ├── db/                           # Database access
│   │   ├── schema/
│   │   ├── queries/
│   │   └── index.ts
│   │
│   ├── auth/                         # Session and workspace access
│   ├── security/                     # Encryption, validation, redaction
│   ├── jobs/                         # Background job abstraction (later)
│   └── shared/                       # Shared types and utilities
│
├── skills/                            # Agent skill specifications
│   ├── workflow-orchestrator/SKILL.md
│   ├── repository-analysis/SKILL.md
│   ├── change-impact-analysis/SKILL.md
│   ├── documentation-generation/SKILL.md
│   ├── documentation-verification/SKILL.md
│   ├── snapshot-management/SKILL.md
│   └── teams-distribution/SKILL.md
│
├── drizzle/                           # Database migrations
├── public/                            # Static assets
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/                      # Small safe sample repositories
│
├── docs/                              # Product and engineering documentation
├── .env.example
├── .gitignore
├── drizzle.config.ts
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## What belongs where?

| Location | Responsibility |
|---|---|
| `app/` | Pages and HTTP endpoints; keep route handlers thin |
| `components/` | React UI only; no GitHub or Graph API logic |
| `lib/agents/` | Agent contracts, registry, workflow orchestration |
| `lib/github/` | All GitHub API calls |
| `lib/analysis/` | Parsing and evidence extraction from supported files |
| `lib/change-impact/` | Comparing revisions and identifying affected areas |
| `lib/documentation/` | Markdown templates, rendering, snapshot service |
| `lib/verification/` | Checks and verification result generation |
| `lib/microsoft-graph/` | Teams discovery and message delivery |
| `lib/db/` | Schema, queries and persistence |
| `skills/` | Human-readable agent instructions/contracts |
| `tests/` | Unit, integration and fixture-based tests |
| `docs/` | Product requirements, architecture and decisions |

## Dependency direction

Keep dependencies flowing inward toward domain logic:

- UI calls authenticated API/service functions.
- API routes validate input and call application services.
- Application services call domain modules and adapters.
- Domain modules depend on typed interfaces, not directly on React.
- External adapters encapsulate GitHub and Microsoft Graph details.
- Database writes happen through validated services/repositories.

Avoid circular dependencies. For example, `lib/analysis` must not import from `app/` or React components.

## MVP: create only what you need

Do not create every folder on day one. Start with:

```text
app/
components/
lib/
  agents/
  github/
  analysis/
  documentation/
  verification/
  db/
skills/
docs/
drizzle/
tests/
```

Add `change-impact/` and `microsoft-graph/` when you reach those implementation stages.

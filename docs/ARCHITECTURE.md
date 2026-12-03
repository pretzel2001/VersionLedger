# System Architecture

## 1. Architecture overview

The system is a modular monolith for the MVP. A single Next.js application hosts the UI and server-side API. Domain modules are separated so background workers or services can be extracted later.

```mermaid
flowchart TD
    U[User] --> UI[Next.js UI]
    UI --> API[Server API]
    API --> AUTH[Authentication and Authorisation]
    API --> ORCH[Workflow Orchestrator]
    ORCH --> RA[Repository Analysis Skill]
    ORCH --> CI[Change Impact Skill]
    ORCH --> DG[Documentation Generation Skill]
    ORCH --> DV[Documentation Verification Skill]
    ORCH --> SM[Snapshot Management Skill]
    ORCH --> TD[Teams Distribution Skill]
    RA --> GH[GitHub API]
    CI --> GH
    DG --> DB[(PostgreSQL)]
    DV --> DB
    SM --> DB
    TD --> MG[Microsoft Graph API]
    ORCH --> DB
    UI --> DB
```

## 2. Main modules

### Web application
- Repository connection and selection
- Revision picker
- Analysis run status
- Documentation viewer/download
- Evidence and verification detail
- Snapshot history and comparison
- Teams integration settings

### Server/API layer
- Authenticated request handling
- Zod input validation
- User/workspace permission checks
- Rate limiting and request correlation IDs
- Calls domain services; does not embed business logic in React components

### Workflow orchestrator
- Creates a workflow run for a repository revision
- Resolves and pins the commit SHA
- Runs skills in dependency order
- Persists each step's status and structured output
- Stops or marks partial completion on failures
- Requires approval before irreversible/external side effects

### Repository adapter
- Uses Octokit/GitHub REST API
- Fetches commit metadata, tree/file content, comparison data, and available workflow/check results
- Applies file-size and file-count limits
- Does not clone or execute untrusted repositories in the MVP

### Analysis engine
- Parses supported file formats
- Produces structured repository facts
- Tracks source paths, line ranges where feasible, and source commit SHA
- Uses explicit parser support rather than pretending to understand arbitrary code

### Documentation engine
- Converts structured facts into Markdown templates
- Produces deterministic output in MVP
- Separates facts, inferences, and unknowns
- Adds evidence references and snapshot metadata

### Verification engine
- Runs deterministic checks against the same pinned revision
- Emits a structured result per check
- Never turns "not checked" into "passed"

### Persistence
- PostgreSQL stores repositories, revision records, workflow runs, evidence, snapshots, verification checks, and integrations.
- Store generated Markdown in the database for MVP; object storage can be introduced later for large artefacts.

### Teams adapter
- Uses Microsoft Graph with delegated user authorisation for standard channel message sending.
- Resolves the user's accessible Teams/channels.
- Sends only after publication and configured consent/approval.
- Stores message ID, channel mapping, result, and timestamp; never stores message credentials in plaintext.

## 3. Workflow sequence

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js UI
    participant API as API
    participant O as Orchestrator
    participant GH as GitHub
    participant A as Analysis/Docs/Verification
    participant DB as PostgreSQL
    participant TG as Microsoft Graph

    User->>UI: Select repository and revision
    UI->>API: Start analysis
    API->>O: Create workflow run
    O->>GH: Resolve ref to commit SHA
    GH-->>O: Full commit SHA and metadata
    O->>DB: Save run and revision
    O->>GH: Fetch supported files and diff
    GH-->>O: Repository artefacts
    O->>A: Analyse and classify changes
    A-->>O: Structured facts and evidence
    O->>A: Generate Markdown
    A-->>O: Draft documentation
    O->>A: Verify claims and links
    A-->>O: Verification results
    O->>DB: Save draft, evidence, results
    User->>UI: Review and publish snapshot
    UI->>API: Approve publication
    API->>O: Publish snapshot
    O->>DB: Save immutable snapshot
    opt Teams configured and approved
        O->>TG: Post channel notification
        TG-->>O: Message result
        O->>DB: Save notification record
    end
    O-->>UI: Final workflow status
```

## 4. Agent execution model

Use a skill-based workflow, not a free-roaming autonomous agent:
- Each skill has a narrow responsibility.
- Each skill receives a typed input object.
- Each skill returns a typed output object.
- Skills call only approved tools.
- The orchestrator validates outputs before passing them onward.
- Database writes and external side effects are performed by application services.
- Teams posting requires an explicit approval/configuration gate.

## 5. Suggested code structure

```text
app/
  (dashboard)/
  api/
components/
lib/
  agents/
    orchestrator.ts
    registry.ts
    contracts.ts
  github/
    client.ts
    repository.ts
    compare.ts
  analysis/
    package-json.ts
    typescript-routes.ts
    openapi.ts
    sql-schema.ts
    markdown.ts
  documentation/
    render.ts
    templates/
    snapshots.ts
  verification/
    run-checks.ts
    checks/
  microsoft-graph/
    client.ts
    teams.ts
  db/
    schema.ts
    queries/
  security/
    permissions.ts
    token-vault.ts
skills/
docs/
```

## 6. API surface (proposed)

- `POST /api/integrations/github/connect`
- `GET /api/github/repositories`
- `POST /api/repositories`
- `GET /api/repositories/:id/revisions`
- `POST /api/analysis-runs`
- `GET /api/analysis-runs/:id`
- `GET /api/snapshots`
- `GET /api/snapshots/:id`
- `POST /api/snapshots/:id/publish`
- `GET /api/snapshots/:id/download`
- `GET /api/integrations/teams/teams`
- `GET /api/integrations/teams/channels`
- `POST /api/integrations/teams/mapping`
- `POST /api/snapshots/:id/notifications/teams`

Adapt route naming to the final implementation; these are contracts to guide development, not existing endpoints.

## 7. Reliability

- Use idempotency keys for workflow creation and Teams notifications.
- Persist step state so failed workflows can resume safely.
- Retry transient 429/5xx responses with bounded exponential backoff and respect `Retry-After`.
- Do not retry permission/validation errors indefinitely.
- Make partial success visible.
- Keep a correlation ID across API, workflow, and integration logs.

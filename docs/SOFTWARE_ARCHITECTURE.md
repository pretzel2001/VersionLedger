# Software Architecture

## 1. Architectural style

**Modular monolith + deterministic skill-based orchestration.**

The MVP runs as one Next.js application backed by PostgreSQL. Domain modules are separated by responsibility. A workflow orchestrator coordinates specialised skills in a controlled sequence.

This is not a microservices system and does not require multiple independently deployed agents. It is also not dependent on an LLM. The term "agentic" describes the division of work, tool boundaries, structured hand-offs and orchestrated workflow.

## 2. High-level component architecture

```mermaid
flowchart TB
    USER[Engineer / Technical Lead]
    UI[Next.js Web UI]
    API[Authenticated API Layer]
    ORCH[Workflow Orchestrator]

    subgraph SKILLS[Specialised Skills]
      REPO[Repository Analysis]
      IMPACT[Change Impact Analysis]
      DOC[Documentation Generation]
      VERIFY[Documentation Verification]
      SNAP[Snapshot Management]
      TEAMS[Teams Distribution]
    end

    GH[GitHub API]
    GRAPH[Microsoft Graph API]
    DB[(PostgreSQL)]

    USER --> UI
    UI --> API
    API --> ORCH
    ORCH --> REPO
    ORCH --> IMPACT
    ORCH --> DOC
    ORCH --> VERIFY
    ORCH --> SNAP
    ORCH --> TEAMS

    REPO <--> GH
    IMPACT <--> GH
    TEAMS <--> GRAPH

    ORCH <--> DB
    REPO --> DB
    IMPACT --> DB
    DOC --> DB
    VERIFY --> DB
    SNAP --> DB
    TEAMS --> DB
```

## 3. Component responsibilities

### A. Next.js web application
Presents repository setup, revision selection, analysis status, documentation, verification evidence, snapshot history and integration settings.

### B. API layer
Authenticates the user, checks workspace/repository permissions, validates request bodies, applies rate limits and invokes application services. Route handlers should not contain parsing or orchestration logic.

### C. Workflow orchestrator
Owns the workflow state machine and invokes skills in dependency order. It records step status, handles retries and partial failure, and prevents duplicate publication or notifications.

### D. GitHub adapter
Uses GitHub's API to list repositories, resolve refs to commit SHAs, fetch supported file content, inspect commit metadata and compare revisions. It is read-only in the MVP.

### E. Repository analysis skill
Parses only supported artefacts, such as package manifests, selected TypeScript route patterns, OpenAPI specifications, SQL migrations and Markdown. It returns structured facts and evidence references.

### F. Change impact skill
Compares a base revision with a target revision. It classifies changed files and maps them to potentially affected documentation sections. Heuristic mappings must be labelled as such.

### G. Documentation generation skill
Creates Markdown from structured facts and evidence. It distinguishes observed facts, inferences and unknowns. It returns a draft, not a published document.

### H. Verification skill
Checks evidence paths, supported API/schema references and Markdown links. It records available CI results separately. It must not claim that a test passed if it was not run or no result was available.

### I. Snapshot service
Publishes reviewed Markdown as an immutable record associated with a full commit SHA and content hash. Old snapshots are retained.

### J. Teams adapter
Uses Microsoft Graph to discover the user's accessible Teams/channels and send an approved notification. Teams is a delivery channel, not the canonical document store.

### K. PostgreSQL
Persists workspaces, integrations, repositories, revisions, workflow runs, facts, evidence, verification checks, snapshots, channel mappings and notification deliveries.

## 4. End-to-end workflow

```mermaid
flowchart TD
    A[User selects GitHub repository and ref]
    B[Resolve ref to full commit SHA]
    C[Fetch bounded supported repository files]
    D[Parse files and build evidence inventory]
    E{Base revision provided?}
    F[Compare revisions and map impact]
    G[Generate Markdown draft]
    H[Verify claims and references]
    I[Save draft and verification results]
    J[User reviews and approves]
    K[Publish immutable snapshot]
    L{Teams channel configured?}
    M[Send Teams notification]
    N[Workflow complete]
    O[Show partial/failed result and actionable error]

    A --> B --> C --> D --> E
    E -- Yes --> F --> G
    E -- No --> G
    G --> H --> I --> J --> K --> L
    L -- Yes --> M --> N
    L -- No --> N
    B -. error .-> O
    C -. error .-> O
    H -. incomplete/failed checks .-> I
```

A verification failure does not necessarily prevent saving a draft, but the UI must show the failed/inconclusive checks. The product should require an explicit policy decision before allowing publication of a snapshot with failed checks.

## 5. Agent/skill model

| Skill | Input | Output | Permission |
|---|---|---|---|
| Workflow orchestrator | User request and repository selection | Workflow state and final result | Coordinate only |
| Repository analysis | Repository + target SHA | Facts and evidence | GitHub read |
| Change impact | Base SHA + target SHA | Changed files and affected sections | GitHub read |
| Documentation generation | Facts + evidence | Markdown draft + claims | No external side effects |
| Documentation verification | Draft + evidence + target SHA | Passed/failed/not-run/inconclusive checks | Read-only |
| Snapshot management | Approved draft + verification | Immutable snapshot ID | Validated DB write |
| Teams distribution | Published snapshot + channel + approval | Delivery record | Graph message send |

A skill is not allowed to call arbitrary tools. The application provides a small allowlist of typed functions to each skill. Skill output is validated before the next step.

## 6. Data flow and evidence model

Every analysis is pinned to a full Git commit SHA.

A generated claim should link to one or more evidence items, for example:
- repository path;
- line range, where available;
- evidence kind (source, OpenAPI, schema, commit, CI result, existing doc);
- commit SHA;
- short explanation of what the evidence supports.

Do not confuse evidence with proof of runtime behaviour. A route definition shows that a route is declared; it does not prove that production requests succeed.

## 7. Workflow state machine

Suggested states:

```text
queued
  -> resolving_revision
  -> fetching
  -> analysing
  -> impact_analysis (optional)
  -> generating
  -> verifying
  -> awaiting_review
  -> published
  -> notification_pending (optional)
  -> completed
```

Terminal/exception states:
- `failed`: required operation failed.
- `partial`: usable result exists but some steps/checks are incomplete.
- `cancelled`: user explicitly cancelled the run.

Persist state after each step. Use idempotency keys for run creation, snapshot publication and Teams message delivery.

## 8. Technology choices

| Layer | MVP choice | Reason |
|---|---|---|
| Frontend + server | Next.js + TypeScript | One app, familiar ecosystem |
| Database | PostgreSQL | Relational history and evidence |
| ORM | Drizzle ORM | Typed schema and SQL-oriented control |
| GitHub integration | Octokit / GitHub REST API | Repository metadata and file access |
| Microsoft integration | Microsoft Graph API | Teams/channel discovery and messaging |
| Validation | Zod | Validate API and agent contracts |
| Documentation | Markdown | Portable, downloadable, diffable |
| Testing | Vitest + integration tests | Fast feedback |
| Background execution | In-process for initial demo; durable worker later | Avoid early infrastructure overhead |

Pick one ORM and keep it consistent. The existing project docs mention Drizzle as the recommended choice.

## 9. LLM boundary

No LLM is required for the MVP. Deterministic parsers and templates produce the first version.

Later, an LLM may help summarise complex changes or improve prose, but:
- it receives only selected, non-secret context;
- repository content is untrusted input;
- output must conform to a validated schema;
- evidence checks remain deterministic;
- the model cannot publish snapshots or send Teams messages directly;
- provider/model metadata is recorded for reproducibility.

## 10. Deployment evolution

### MVP
One Next.js deployment + PostgreSQL. Small analysis jobs run through a controlled server-side workflow. Enforce strict file limits and execution timeouts.

### Later
Move long-running analysis into a background worker/queue. Add object storage for large documentation artefacts. Add multi-repository analysis and organisation-level governance only after validating user demand.

## 11. Architectural quality attributes

- **Traceability:** commit-pinned facts, evidence and snapshots.
- **Safety:** read-only repository analysis; no arbitrary code execution.
- **Reliability:** persisted workflow states and idempotent side effects.
- **Maintainability:** bounded domain modules and typed contracts.
- **Portability:** Markdown snapshots and provider adapters.
- **Cost control:** deterministic-first; no required paid model.

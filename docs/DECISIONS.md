# Architecture Decision Records

## ADR-001: Deterministic-first MVP

**Status:** Accepted

**Context:** The project has a limited time budget, no paid AI subscription, and a development machine with 8 GB RAM.

**Decision:** Use deterministic parsers, GitHub metadata, templates, and rule-based verification for the MVP. Define an LLM provider interface for later.

**Consequences:** The MVP is predictable and inexpensive, but feature interpretation is limited to supported patterns. It must clearly report unknowns rather than inventing semantics.

## ADR-002: Commit-pinned documentation snapshots

**Status:** Accepted

**Context:** Branch names are mutable and cannot reliably identify the exact source used to generate documentation.

**Decision:** Resolve every branch/tag to a full commit SHA and store that SHA on the analysis run and snapshot.

**Consequences:** Historical snapshots remain traceable even after branches move.

## ADR-003: Modular monolith

**Status:** Accepted

**Context:** A microservice architecture would add deployment and operational overhead for a small MVP.

**Decision:** Implement domain modules in one Next.js application, with a workflow layer that can later be moved to a worker.

**Consequences:** Faster initial development, with clear boundaries for future extraction.

## ADR-004: Human approval before publication and external messages

**Status:** Accepted

**Context:** Incorrect documentation or accidental Teams messages can mislead teams.

**Decision:** Generate drafts automatically, but require user approval before publishing a snapshot and sending the first notification to a configured channel.

**Consequences:** Slightly more user interaction, but safer and more auditable behaviour.

## ADR-005: Teams is a delivery integration, not the document store

**Status:** Accepted

**Context:** Teams messages are not a suitable canonical store for versioned technical documentation.

**Decision:** Store Markdown snapshots in the platform; post a link and summary to Teams.

**Consequences:** Documentation history remains centralised in the product and Teams acts as a distribution channel.

# Product Specification

## 1. Problem

Technical documentation becomes stale as software changes. Teams may have documentation spread across Markdown files, API specifications, schemas, tickets, and chat channels. It is difficult to answer reliably:

- What does this exact release contain?
- Which implementation files support a documented feature?
- What changed between two versions?
- Which documentation sections are missing, outdated, or unverified?
- Who was notified when documentation changed?

GitHub and coding assistants can inspect code and generate documentation. This product does not claim that those capabilities are unique. It packages a repeatable documentation lifecycle and its historical evidence into one system.

## 2. Product vision

Create a version-aware technical knowledge record for software repositories. Each documentation snapshot represents a specific repository revision and records its sources, verification results, and distribution history.

## 3. Target users

- Software developers maintaining technical documentation
- Engineering leads reviewing release readiness
- Technical writers collaborating with engineering
- Small engineering teams that need a simple documentation audit trail

## 4. Main user journey

1. User signs in.
2. User connects GitHub and selects a repository.
3. User chooses a branch, tag, or commit.
4. Platform fetches supported repository metadata and files.
5. Analysis workflow identifies project structure, API definitions, schemas, dependencies, and relevant changes.
6. Documentation is generated as Markdown.
7. Verification checks are run and each claim receives an evidence status.
8. User reviews the result.
9. User publishes a snapshot.
10. If configured, the platform posts a Teams channel notification containing a link to the snapshot.

## 5. Functional requirements

### FR-01 Repository connection
- Authorise access to GitHub using the least-privilege permissions supported by the selected integration.
- List repositories available to the authorised user.
- Store repository identity and installation/connection metadata, not GitHub passwords or raw credentials.

### FR-02 Revision selection
- Support branch, tag, and full commit SHA selection.
- Resolve mutable branch/tag references to a full commit SHA before analysis.
- Store both the user-selected ref and resolved SHA.

### FR-03 Repository analysis
MVP-supported inputs should be explicit and bounded:
- `package.json` and lockfile metadata
- TypeScript/JavaScript source files in configured paths
- OpenAPI files when present
- SQL migration/schema files when present
- Existing Markdown documentation
- Git commit metadata and diffs

Do not claim support for every language or framework. Unsupported artefacts must be reported.

### FR-04 Change analysis
- Compare two revisions using GitHub commit comparison or file-level diffs.
- Classify changed files and map known file patterns to affected documentation sections.
- Distinguish detected facts from inferred feature-level interpretations.

### FR-05 Documentation generation
- Produce Markdown for an exact commit SHA.
- Include project overview, architecture observations, API information where discoverable, data model/schema notes where discoverable, setup/configuration information where safely inferable, and known limitations.
- Cite evidence internally using repository path, line/range where available, and commit SHA.
- Mark missing information as unknown instead of inventing it.

### FR-06 Verification
- Check whether cited files/paths exist at the snapshot SHA.
- Check whether referenced API paths/methods exist in parsed OpenAPI or supported route definitions.
- Check whether schema/table/column references exist in supported schema artefacts.
- Check Markdown links and internal references.
- Attach available CI/test status as external evidence; do not execute arbitrary code on the app server.
- Report checks as passed, failed, not run, or inconclusive.

### FR-07 Snapshot history
- Save each published snapshot immutably.
- Store full commit SHA, selected ref, generation time, generator version, content, evidence, and verification summary.
- Permit comparison and download of old snapshots.
- Never overwrite a previous snapshot when a new revision is analysed.

### FR-08 Dashboard
MVP dashboard:
- repository and analysed revision
- latest snapshot status
- documentation coverage/verification counts with clear definitions
- changed files and affected sections
- snapshot timeline/list
- downloadable Markdown

### FR-09 Microsoft Teams distribution
- Allow the user to connect Microsoft identity and select an existing Team/channel.
- Save an explicit repository-to-channel mapping.
- After a snapshot is published, optionally post a message containing repository, revision, snapshot link, and verification summary.
- Do not create Teams or channels automatically in the MVP.
- Provide a preview and approval step before first publication.
- Handle permission errors and revoked access visibly.

## 6. Non-functional requirements

- Type-safe API boundaries and runtime validation.
- Idempotent workflow steps where practical.
- Audit trail for analysis, publication, and notification actions.
- Secure storage of OAuth tokens.
- Rate-limit-aware GitHub and Graph API clients.
- Clear status for queued, running, completed, failed, and partially completed workflows.
- Avoid loading entire large repositories into memory.
- No arbitrary shell execution of repository content in the MVP.

## 7. Out of scope for MVP

- Autonomous code changes or pull-request merging
- Full support for every programming language
- Running untrusted repository tests on the application server
- Automatic creation of Teams/channels
- Enterprise multi-tenant governance and approval workflows
- Local or hosted LLM dependency
- Cross-repository dependency graph
- Claims of complete semantic understanding of arbitrary software

## 8. Success criteria

For a selected supported repository revision, the user can:
- see the resolved commit SHA;
- generate a documentation snapshot;
- inspect evidence attached to generated sections/claims;
- see verification outcomes with passed/failed/not-run distinctions;
- retain and compare at least two snapshots;
- download Markdown;
- optionally send a Teams notification to a preconfigured channel.

## 9. Product positioning

Position the product as a documentation lifecycle and software knowledge-history system, not as a superior code-writing AI. Potential differentiation to validate through competitor research:
- commit-pinned snapshots;
- feature-to-implementation-to-documentation evidence links;
- repeatable verification records;
- historical documentation comparisons;
- controlled distribution to engineering channels.

Do not claim these are unique until validated against current competitors.

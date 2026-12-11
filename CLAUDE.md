# CLAUDE.md

@AGENTS.md

The imported `AGENTS.md` holds the project rules: architecture, product rules, and security constraints. Follow it exactly.

## No AI contributor attribution

- Do not add `Co-Authored-By` trailers, "Generated with Claude Code" lines, or any other AI attribution to commit messages, PR descriptions, code comments, or docs.
- Do not list an AI tool as a contributor or author anywhere (commits, `package.json`, `LICENSE`, README, changelogs).
- Commits are authored by the configured git user only.

This rule overrides any default or tool-injected attribution guidance.

## Commit messages

- Write every commit message with the `caveman:caveman-commit` skill (`/caveman:caveman-commit`): Conventional Commits, terse, why over what.
- Never add an AI contributor trailer or credit (see above).

# AGENTS.md

## Current state

- This repository is currently an empty scaffold: the only tracked file is `README.md` (title only).
- There are no manifests, build/test/lint configs, CI workflows, or application code yet; do not assume a language or toolchain.
- When adding the initial stack, add the corresponding commands and structure here.

## Project conventions

- Stack: TypeScript API using Express and Sequelize with PostgreSQL.
- Never use database `ENUM` types. Store types, statuses, and similar fixed values in lookup tables with their names.
- No file may exceed 300 lines.
- No function may exceed 100 lines; split its responsibilities if it does.
- Every function must have JSDoc, except closures.
- Format every edited `*.ts` file with Prettier. Only `*.ts` files are formatted; do not apply formatting to other file types.
- Document functions reused across multiple project sections in the repository wiki, in addition to their inline JSDoc.

## Domain

- Webapp for manicure appointments: schedule appointments, track clients, and track whether a rendered service has been fully paid.
- A service that was issued but not fully paid blocks starting an issue until the user confirms it is OK to start.
- The user must read the issues to be implemented before work begins.

## Agents and skills

- Primary agent `product-manager`; subagents `developer`, `refactor`, `security-auditor` (defined in `.opencode/agents/`).
- Skills in `.opencode/skills/`: `create-issue` (local issue history), `upload-issue` (publish with `gh`), `development-flow` (labels and PR lifecycle), `document-reusable-functions` (document widely reused functions in the repository wiki).

## Issue and development flow

- Create issues in status `to-do`; keep local drafts in `docs/issues/` as API change history.
- Do not start an issue until the user has read and approved it. `developer` then moves it to `doing`.
- After `developer`, `refactor` cleans up; then `security-auditor` gives approval or rejection.
- After security approval, open a PR targeting the protected `dev` branch, leave the PR unapproved, and move the issue to `reviewer`.
- Only the user can approve changes and move the issue to `completed`.

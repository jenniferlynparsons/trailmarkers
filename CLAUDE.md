# Trailmarkers: notes for Claude

## What this is

A private VS Code extension (TypeScript) that JP uses as a companion while she reviews PRs on a new codebase, with branches checked out locally. The full plan lives in the "Trailmarkers: Project Plan" Claude Doc: https://claude.ai/artifact/GQqy8bx8VWJWBn4BJebf5p

## Working agreement

- Commit straight to `main`. No PRs needed until v1 is done; JP will review the code then.
- Work one milestone at a time, in the order in README.md. Tick the milestone in README.md when it lands.
- No license file.
- No em dashes in any prose (README, comments, commit messages, UI text).

## Architecture rules

- Git access goes through VS Code's built-in Git extension API (`vscode.git`). No GitHub token. `src/git/gitTypes.ts` declares only the API members we use; add members there as needed, copied from `extensions/git/src/api/git.d.ts` in microsoft/vscode, and treat newer members as optional.
- UI uses native tree views. No custom webviews in v1.
- Storage is plain files: the checklist is markdown, review notes are markdown, and the review log is append-only JSON lines.
- Store events, never totals. Familiarity counts, the v2 map and stickers are computed from the review log.
- Each review log entry records: date, branch, base, changed files, files marked viewed, checklist items ticked, and note labels with file paths.

## Build

```sh
npm install
npm run compile
npm test
```

Tests use Node's built-in test runner against the compiled output in `out/`. Keep logic that doesn't need VS Code (parsing, log math) in modules without a `vscode` import so it stays testable.

Press F5 in VS Code to run the Extension Development Host.

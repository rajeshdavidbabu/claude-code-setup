# CLAUDE.md

<!-- A starter rules file. Claude Code reads this at the start of every session.
     Keep it short: only what Claude can't work out from the code. Delete what doesn't apply.
     For every rule, say when it applies and why. Skip "double-check your work" rules: Claude already does that.
     Replace every <...>. -->

## Project
<one or two lines: what this app does and who uses it>

## Commands
- Install: `<pnpm install>`
- Dev server: `<pnpm dev>`
- Type check: `<pnpm typecheck>`
- Tests: `<pnpm test>`
- Lint: `<pnpm lint>`

## Conventions
- <Language / framework rules, e.g. "TypeScript strict, no `any`">
- <Where things go, e.g. "UI components in app/components, reuse before you add a new one">
- <Database rule, e.g. "Every schema change is a migration, because `prisma db push` leaves no migration history and production drifts from main">

## Team rules
- Work on a branch, not `main`: every change to `main` goes through a pull request and its review.
- One change per pull request, with a description of what and why, so a reviewer can follow it and a revert undoes one thing.
- When a change needs a new dependency, ask first: each one is code we have to keep updated and trust.
- When something costs money (paid APIs, new services), ask first: we pay for it every month.

## Before any push, PR or merge: answer three questions
1. **Performance:** what does this change cost in time, memory or queries?
2. **Who should look:** does a human need to review this, and could it slow the app down for users?
3. **What could break:** which existing features could this change break, and how did you check?
Write the answers in the pull request description: the `ask-before-push` hook stops for a human, and they approve from these answers.

## Production
- Only released code goes to production, so what runs there is always something we reviewed.
- When a change writes to production data: a dry run first, then a human's OK, one change at a time. Production data can't be undone with git.

## Secrets
- Don't print a secret value into the session (no `env`, no `cat .env`, no echoing tokens): the transcript keeps it. Listing the names is fine.
- Pass passwords and tokens through environment variables, not the command line, which ends up in shell history.
  (`block-secrets.mjs` and `guard-bash.mjs` in `.claude/hooks/` block the common cases; these lines say why.)

---
name: deploy-check
description: Check that a change is ready to deploy - type check, tests, a run in the real app, and a short report. Use before opening a pull request, or when asked "is this ready", "can we ship this", "check before deploy".
---

<!-- A skill template. Copy this folder to .claude/skills/<your-skill>/ and rewrite it.
     The description decides WHEN Claude loads the skill: say what it does and the words people use to ask for it.
     The body is loaded only when the skill is used, so it can be as detailed as the job needs.
     Docs: https://code.claude.com/docs/en/skills -->

# Deploy check

Run these in order. Stop at the first failure and report it.

1. `pnpm typecheck`: no errors.
2. `pnpm test`: all pass. If you changed behaviour, there is a test for the new behaviour.
3. Start the app (`pnpm dev`) and use the changed screen the way a user would. Take a screenshot.
4. `git diff main --stat`: only the files this change needs.

## Report

- What changed, in one sentence.
- Each step above: the command and its result.
- Anything you didn't check, marked "not verified".

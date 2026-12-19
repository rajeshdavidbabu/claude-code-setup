---
name: session-handoff
description: Use when the user wants to wrap a session and brief the next session efficiently — phrases like "create a handoff", "summarize for the next session", "I'm switching contexts", "do a handoff doc". Produces one Markdown file with the live state, decisions, open items, and pointers a fresh session needs to resume without re-discovering everything.
---

# Session Handoff

## Overview

A handoff doc isn't a chat log — it's a **boot file** for the next session. Write what the next agent needs to skip discovery work: what is true right now, what was decided, what's still in flight, what the open questions are, and where the critical artifacts live.

Keep it terse. Code paths, IDs, commands. No "as we discussed".

## When to Use

- User says: "handoff", "summarize for next session", "pass this on", "before I close this", "context dump"
- You're being asked to end a session that produced real work (PRs touched, scripts run, data changed, prod state altered) and the user wants continuity.
- The session is stuck or degrading (looping on the same fix, forgetting earlier facts, context near full) and is about to be reset or cleared. Write the handoff BEFORE the reset, so the fresh session starts clean but informed.

Don't invoke for trivial Q&A sessions or read-only investigations — those don't need a handoff.

## Output

One file at:

```
~/.claude/handoffs/YYYY-MM-DD-HHMM-<slug>.md
```

`<slug>` is a 2-4 word lowercase-kebab description of the session focus (e.g. `csv-import-fix`, `prod-cache-cleanup`).

Also drop a one-line entry into `~/.claude/handoffs/INDEX.md` (create if missing) so the user can scan recent handoffs at a glance.

## Sections (in order, omit if N/A)

Use these as Markdown `##` headings. Keep each section tight.

### 1. TL;DR
Two to four sentences. What was the session about, and where do things stand right now? Lead with the verb (e.g. "Merged PR #X. Stuck at Y. Prod cache cleanup applied by hand as a workaround; the config change is still needed.").

### 2. Live state (right now)
What is true at the moment of writing — verifiable facts the next session can re-check:

- Working directory + branch + clean/dirty (`git status --short` summary)
- Background tasks still running (`Bash run_in_background` IDs, `Monitor` IDs, what they're polling, what fires them)
- Queue depths / pipeline counts / DB row counts that matter
- Service statuses (local + prod), particularly anything degraded
- Specific row IDs, file paths, S3 keys, sha256s, commit SHAs the next session needs

### 3. What was done
Code shipped + data changes + ops actions, in commit/PR/timestamp order. For each: 1 line of what + 1 line of why. Include:

- PRs opened/merged (number + url + 1-line summary)
- Commits on branches not yet PR'd
- Scripts added (path + 1-line purpose)
- Prod writes (DB row creates/updates, config changes, service restarts) — these are the ones a fresh session would NOT see in git

### 4. Decisions taken
Calls the user made this session that should stick across sessions. Include the *why* line — future-you will second-guess a decision without it.

### 5. Open items
What's not done, in priority order. Each item: what + why + a concrete next step (file path, command, ticket).

### 6. Failed approaches (do not retry)
What was tried and did NOT work, so the next session doesn't burn time repeating it. One line each: what was tried → what happened (quote the error or result) → why it failed, if known.

- "Re-ran the cancelled CI run → PR stayed BLOCKED; the blocker was a different required check"
- "Opened the app in the default browser profile → only the login screen; the logged-in session is in another profile"

If the cause is unknown, say so; never drop an entry because it's unexplained. Dead ends that are now ruled out belong here too ("not the cache: cold and warm both 17 s").

### 7. Caveats / gotchas discovered
Non-obvious things the next session would otherwise stumble on:

- "X branch keeps auto-flipping back when Y happens"
- "The .env.local has Z overridden to prod — flip it before testing"
- "Worker process needs restart after this kind of change because HMR doesn't pick up server-side workers"
- Anything you'd want to know on day 1 of this codebase.

### 8. Pointers
Permanent reference links that don't fit elsewhere — relevant PRs, design specs, dashboards, runbooks. Markdown links, no commentary.

## How to fill it in

Before writing, run a survey pass. Don't trust memory; check ground truth:

```bash
# Identity
pwd
git status --short
git branch --show-current
git log --oneline -10

# Recent work
git log --since="6 hours ago" --oneline
gh pr list --author "@me" --limit 5
gh pr view <N> --json title,state,mergeable  # for each touched

# Live processes (adjust per project)
pgrep -afl <your-worker-process>
lsof -ti:<dev-server-port>
# Per-project queue/DB snapshot scripts — include their output verbatim if compact
```

For prod state (if touched), your hosting platform's status and log commands, key queue depths.

Quote actual command output rather than paraphrasing it. The next session may need to diff against it.

## Length guidance

- Trivial session (< 30 min, 1 PR): ~150 lines of doc, single focus
- Heavy session (multiple PRs, prod ops, data ops, discoveries): 250-500 lines is normal
- Above that, you're including chat-log noise — strip back to artifacts and decisions

Length scales with surface area touched, not session duration.

## Anti-patterns

- ❌ Narrating "I did X, then Y, then Z" chronologically. Group by topic.
- ❌ Restating the spec instead of pointing to it.
- ❌ Hedge phrases ("I think", "maybe", "probably"). Either you know or you flag it as open.
- ❌ Copying entire log outputs. Quote the line that matters.
- ❌ Forgetting the INDEX.md entry — the user's scan list rots fast otherwise.
- ❌ Leaving out what failed. A handoff without dead ends sends the next session down the same paths.
- ❌ Saving without the check pass. Stale "MERGED"/"running"/"flag on" claims are worse than no claim.

## Check before saving

A handoff is only useful if it's true. After drafting, re-verify every factual claim in sections 2, 3 and 5 against live state, not memory or the conversation:

- PR states, merge SHAs, CI status → `gh pr view <N> --json state,mergeCommit,mergeStateStatus`
- Branch / dirty state → `git status --short`, `git log -1`
- Running tasks, flags, env keys, queue depths, prod rows → re-run the read
- Claims carried over from an older handoff or memory → re-check, or mark them "(unverified, from <source>)"

Fix or remove anything that no longer matches. Add one line at the end of the TL;DR: `Checked against live state at <UTC time>; unverified: <list or "none">`.

## After writing

Print to the user:
1. The handoff file path
2. The INDEX.md entry you added
3. A one-line "kick off the next session with: `Read ~/.claude/handoffs/<this-file>.md`"

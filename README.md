# Claude Code setup: the 4 things, in order

We're two people building a startup, and Claude Code agents open pull requests for us all day.
This is the setup that keeps them on our rules. None of it is clever. It's the same mistakes, written down once,
so they don't happen again.

You don't need fifty skills. You need these four things, in this order:

| # | What | Where it lives | Why it comes here |
|---|---|---|---|
| 1 | **A rules file** | `CLAUDE.md` at the root of your repo | Claude reads it at the start of every session, so it knows how you work before it touches anything |
| 2 | **Skills for the jobs you repeat** | `.claude/skills/<name>/SKILL.md`, committed | Everyone's Claude does the job the same way. Your own rules beat downloaded ones |
| 3 | **Hooks that can say no** | `.claude/settings.json` + `.claude/hooks/`, committed | Claude can forget a rule in a prompt. It can't get past a hook: it's code that runs before every command |
| 4 | **A few plugins, and a review on every pull request** | `/plugin`, `.github/workflows/` | A second pair of eyes before anything merges |

For the first three, Anthropic's own [best-practices page](https://code.claude.com/docs/en/best-practices) suggests the same order:
a short CLAUDE.md, team procedures as skills, then hooks for rules with no exceptions.

**What changed in December 2026.** Anthropic's article [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/)
(8 Dec 2026) says a lot of the old advice now slows Claude down. Claude checks its own work without being asked, so rules like
"double-check your work" only make it slower and more expensive. Claude Code cut over 80% of its own instructions and didn't get worse at coding.
What they say to keep: the hard limits you don't want Claude to skip. This repo follows that: short rules, hard limits as hooks,
and one review of the finished work on every pull request.

---

## 1. Start with CLAUDE.md

One file at the root of the repo. Claude Code loads it at the start of every session
([docs](https://code.claude.com/docs/en/memory)).

```bash
claude          # then type:
/init           # writes a starter CLAUDE.md from your code
```

Then make it yours. Copy [`CLAUDE.md`](CLAUDE.md) from this repo as a skeleton and fill in the blanks.

- Put in only what Claude can't read from the code: commands, conventions, the rules you keep repeating.
- Keep it short. Ours grew to about 240 lines; I'd start with 30.
- **For every rule, write when it applies and why.** "Every schema change is a migration, because `db push` skips the migration history
  and prod drifts from main" works better than "NEVER run db push". Skip the capitals (IMPORTANT, MUST): the reason does that job.
- **Drop the "double-check your work" rules.** Claude already checks its own work; those rules just add time and tokens
  ([the article](https://claude.dev/blog/unhobbling-agent-harnesses/)). Check the finished work once instead: the pull request review in step 4.
- **Keep the hard limits, and make them hooks.** Anything that must never happen (a secret printed, a force-push to main) goes in step 3,
  where it can't be forgotten.

## 2. Turn the jobs you repeat into skills

A skill is a folder with a `SKILL.md`: a description of when to use it, and the instructions. Claude loads the full skill
only when a job matches the description, or when you call it with `/skill-name` ([docs](https://code.claude.com/docs/en/skills)).

- **Project skills** in `.claude/skills/` are committed, so the whole team gets the same ones. In our product repo we have 6.
- **Personal skills** in `~/.claude/skills/` are just for you.
- Downloaded skills help a bit, but most of the work is done by the ones with *your* rules in them: our design-system skill (our colours, our components),
  an end-to-end test skill (open the real app and prove the change works), a review-and-merge skill.
- Template: [`.claude/skills/_template/SKILL.md`](.claude/skills/_template/SKILL.md).

> Rule of thumb: the second time you explain the same job to Claude, write it down as a skill.

### The general skills we actually use

These are the ones that came up again and again across our sessions, outside the skills that are specific to our product.
Only one is ours and lives in this repo; the others belong to their authors, so they're links, not copies.

| Skill | What it does | Source | Install |
|---|---|---|---|
| `pr` | Writes the pull request description: a small diagram of the change, before/after evidence, how risky the merge is | [mattpocock/skills](https://github.com/mattpocock/skills/tree/main/skills/engineering/pr) (MIT; built on HumanLayer's [`show-me`](https://github.com/humanlayer/skills)) | `npx skills add mattpocock/skills --skill pr` |
| `humanizer` | Strips AI phrasing from anything you publish | [blader/humanizer](https://github.com/blader/humanizer) | `/plugin marketplace add blader/humanizer` then `/plugin install humanizer@humanizer` |
| `session-handoff` | Writes a handoff file before a session ends, so the next session starts where this one stopped | **ours**, in this repo: [`.claude/skills/session-handoff/`](.claude/skills/session-handoff/SKILL.md) | copy the folder to `~/.claude/skills/` (all your projects) or `.claude/skills/` (one repo) |
| `skill-creator` | Helps you write and test your own skills | Anthropic, official ([anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/skill-creator)) | `/plugin install skill-creator@claude-plugins-official` |
| `find-skills` | Searches for an existing skill before you build one | [vercel-labs/skills](https://github.com/vercel-labs/skills/tree/main/skills/find-skills) | `npx skills add vercel-labs/skills --skill find-skills` |
| `emil-design-eng` | UI polish rules: animation, easing, the small details | [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/main/skills/emil-design-eng) | `npx skills add emilkowalski/skills --skill emil-design-eng` |
| `security-audit` | Looks for real vulnerabilities in a repo, with sub-agents | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | follow the Install section of its README (clone, then copy `skills/security-audit` to `~/.claude/skills/`) |

A skill can include scripts that run on your machine, so read one before you install it, and prefer writing your own
([docs](https://code.claude.com/docs/en/skills)).

## 3. Add hooks that can say no

Hooks are commands Claude Code runs at fixed points. A `PreToolUse` hook with matcher `Bash` runs before **every** shell command
Claude wants to run. Exit code `2` blocks the command and your message goes back to Claude; JSON output can ask the human instead
([docs](https://code.claude.com/docs/en/hooks)).

Put them in `.claude/settings.json` (committed) and they run in everyone's session in that repo.
This repo has three, each with tests:

| Hook | What it does |
|---|---|
| [`ask-before-push.mjs`](.claude/hooks/ask-before-push.mjs) | Before `git push`, `gh pr create` or `gh pr merge`: Claude must answer three questions (performance impact, does someone need to look, what could break) and a human approves |
| [`guard-bash.mjs`](.claude/hooks/guard-bash.mjs) | Blocks the mistakes you keep correcting by hand. Ships with examples (`prisma db push`, a database password in a command, force-push to main); edit the list |
| [`block-secrets.mjs`](.claude/hooks/block-secrets.mjs) | Blocks commands that would print a secret into the chat (`env`, `cat .env`, `echo $API_KEY`). Listing secret *names* is fine |

```bash
cp -r .claude/hooks your-repo/.claude/
# merge .claude/settings.json into yours, then:
node --test ".claude/hooks/*.test.mjs"
```

These hooks are guard rails for honest mistakes, not a sandbox: a command written to get around them can. For anything that really
must not happen without you, also add an `ask` rule in `permissions` (for example `Bash(git push:*)`).

There's no flag Claude can set to skip a block, on purpose. If a blocked command really is needed, a human runs it in their own terminal.

Hooks with matcher `Bash` only see shell commands. Claude can also open files with its own Read tool, so `settings.json` here also has
`permissions.deny` rules that stop it reading `.env` files ([docs](https://code.claude.com/docs/en/settings)).

## 4. Then a few plugins, and a review on every pull request

Plugins are packages someone else made, mostly so Claude can reach things outside your code, like a real browser.
We have 18 installed, but these are the ones we actually use. Install with `/plugin install <name>@claude-plugins-official`,
or open `/plugin` to browse. All 18, and how to install each: [`PLUGINS.md`](PLUGINS.md).

| # | Plugin | What we use it for |
|---|---|---|
| 1 | `playwright` | Clicks through your app in a real browser, takes screenshots |
| 2 | `code-review` | Reviews a pull request or your local changes |
| 3 | `pr-review-toolkit` | Several specialised reviewers before a merge |
| 4 | `security-guidance` | Warns about risky code as Claude edits |
| 5 | `chrome-devtools-mcp` | Console, network and speed from a real Chrome |
| 6 | `superpowers` | Brainstorm and plan before coding |
| + | the one for your stack | We use `prisma`, `railway` and `supabase`. Look for yours with `/plugin` (Vercel, Neon, AWS...) |

Only add the ones you need. Every plugin's skills put their descriptions into every session, and plugins with MCP servers add
their tool lists too, so a pile of unused ones costs tokens every time.

### Skills or plugins?

| | Skills | Plugins |
|---|---|---|
| Who makes it | You, for your own project (or someone whose skill you've read) | Someone else, for everyone |
| What's inside | A folder with a `SKILL.md`: instructions for one job, sometimes a script | A bundle: MCP servers, plus skills, hooks, slash commands and agents |
| Built for | Your project and how your team works | Any project that uses that tool |
| Who keeps it updated | You | Its author; you get updates through `/plugin` |
| Best for | Your rules and the jobs you repeat | Tools outside your code: a browser, GitHub, your database or host |

Short version: plugins are the tools, skills are your instructions for using them.

**A review on every pull request.** Every PR in our repo gets an automatic Claude review on GitHub, and it's a required check: nothing merges to main without it.
The template's last step fails unless Claude approved the latest commit. Require a human approval too: Claude's review is a second pair of eyes, not the only gate.
The template never runs the pull request's own code with your token: it checks out your main branch and Claude reads the diff, and it won't auto-review pull requests from forks.
Template: [`.github/workflows/claude-review.yml`](.github/workflows/claude-review.yml) (uses
[`anthropics/claude-code-action`](https://github.com/anthropics/claude-code-action); quick setup: run `/install-github-app` in Claude Code).
Then make the check required in your branch protection.

One more line we like, in `.claude/settings.json`: sub-agents run on Sonnet by default, and anything that has to catch bugs (reviews) runs on Opus.

---

## Already have a setup? Audit it

Anthropic's article comes with an audit for your own rules. Update first, then run it inside a session:

```bash
claude update
claude          # then type:
/doctor prompt-audit
```

It reads your CLAUDE.md files and skills and flags outdated rules and conflicts. On our setup it flagged 40 things,
and 4 of them were rules in different files contradicting each other.

---

## The order, from zero

1. Write `CLAUDE.md`: short, and for every rule, when it applies and why.
2. Turn the jobs you repeat into skills, in the repo.
3. Add hooks for the things that must never happen. A prompt can be forgotten. A hook can't.
4. Then a few plugins, and one review of the finished work on every pull request.

Made by [@rajtriesai](https://www.instagram.com/rajtriesai/). MIT licence: copy anything.

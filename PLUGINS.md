# Plugins

A plugin bundles skills, slash commands, agents, hooks and MCP servers that you switch on in one go
([docs](https://code.claude.com/docs/en/plugins/install)). We have 18 enabled, but a handful do most of the work.
This is "what we lean on", not measured usage.

Install from inside Claude Code:

```
/plugin                                           # browse and manage
/plugin install superpowers@claude-plugins-official
```

## The ones we actually use for coding

| Plugin | What we use it for | Install |
|---|---|---|
| `playwright` | Drive a real browser: click through the change, take screenshots | `/plugin install playwright@claude-plugins-official` |
| `code-review` | Review a pull request or your local changes | `/plugin install code-review@claude-plugins-official` |
| `pr-review-toolkit` | Several specialised reviewers (tests, error handling, types, comments) before a merge | `/plugin install pr-review-toolkit@claude-plugins-official` |
| `security-guidance` | Warnings on risky code as Claude edits, a diff review at the end of each turn, a deeper review on every commit Claude makes (uses your usage) | `/plugin install security-guidance@claude-plugins-official` |
| `chrome-devtools-mcp` | Console, network and performance from a real Chrome | `/plugin install chrome-devtools-mcp@claude-plugins-official` |
| `superpowers` | Brainstorm and plan before coding, debug step by step ([obra/superpowers](https://github.com/obra/superpowers)) | `/plugin install superpowers@claude-plugins-official` |

Plus the one for your stack (see below).

## Useful extras

| Plugin | What for |
|---|---|
| `feature-dev` | Explorer, architect and reviewer agents for a bigger feature |
| `code-simplifier` | Tidies code Claude just wrote without changing what it does |
| `claude-md-management` | Keeps CLAUDE.md up to date and short |
| `frontend-design` | Less generic-looking UI |
| `github` | GitHub from inside the session (issues, PRs) |

## Stack-specific (install the ones for your stack)

We use `prisma` (migrations), `railway` (deploys, logs), `supabase` and `redis-development`.
If you're on Vercel, Neon, AWS..., look for theirs with `/plugin`.

## The rest of our 18

| Plugin | What for |
|---|---|
| `claude-mem` (thedotmack) | Memory across sessions: what earlier sessions found and decided |
| `earshot`, `watch` | Not for coding: sound effects and watching videos, for the videos we make about this |

That's all 18: the 6 we use most, 5 extras, 4 for our stack, `claude-mem`, and 2 for video.

## One rule

Turn a plugin on when you have the job it does. Every plugin's skills add descriptions to every session,
so a pile of unused ones makes Claude pick from a longer list every time.

## Not a plugin: a review on every pull request

That one runs on GitHub, not in your session: see [`.github/workflows/claude-review.yml`](.github/workflows/claude-review.yml).

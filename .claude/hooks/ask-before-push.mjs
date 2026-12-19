#!/usr/bin/env node
// PreToolUse hook (Bash): before `git push`, `gh pr create` or `gh pr merge`, ask the human.
// The question shown makes Claude answer three things first (see "Before any push" in CLAUDE.md):
// performance impact, who should look at it, and what could break.
// Tests: node --test ".claude/hooks/*.test.mjs"
import { readCommand, splitCommands, words, basename, isMain, ask } from "./lib.mjs"

// Global flags that take a value before the subcommand: `git -C dir push`, `gh -R org/repo pr merge`.
const VALUE_FLAGS = {
  git: new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env"]),
  gh: new Set(["-R", "--repo", "--hostname"]),
}

function subcommands(args, tool) {
  const out = []
  for (let i = 0; i < args.length; i++) {
    if (VALUE_FLAGS[tool].has(args[i])) i++
    else if (!args[i].startsWith("-")) out.push(args[i])
  }
  return out
}

export function needsApproval(command) {
  for (const seg of splitCommands(command)) {
    const w = words(seg)
    const tool = basename(w[0] ?? "")
    if (tool !== "git" && tool !== "gh") continue
    const sub = subcommands(w.slice(1), tool)
    if (tool === "git" && sub[0] === "push") return true
    if (tool === "gh" && sub[0] === "pr" && (sub[1] === "create" || sub[1] === "merge")) return true
  }
  return false
}

if (isMain(import.meta.url)) {
  const command = await readCommand()
  if (needsApproval(command)) {
    ask(
      "Before push / PR / merge: has Claude answered 1) the performance impact, 2) whether someone needs to look at it " +
        "or it could slow the app down, 3) what could break and how it checked? Approve only after reading the answers.",
    )
  }
}

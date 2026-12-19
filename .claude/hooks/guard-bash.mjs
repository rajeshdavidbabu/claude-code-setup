#!/usr/bin/env node
// PreToolUse hook (Bash): blocks the mistakes you keep correcting by hand.
// These rules are EXAMPLES. Delete the ones that don't fit your stack and add your own:
// the second time you correct Claude for the same command, make it a rule here.
// Block = exit 2; the message goes back to Claude and should say what to do instead.
// Tests: node --test ".claude/hooks/*.test.mjs"
import { readCommand, splitCommands, words, basename, isMain, block } from "./lib.mjs"

const LOCAL_HOSTS = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|db|postgres)(:\d+)?$/

export const RULES = [
  {
    name: "prisma db push",
    // `prisma db push`, `npx prisma db push`, `pnpm prisma@6 db push`, a path to the binary...
    test: (w) => w.some((t, i) => /^prisma(@.+)?$/.test(basename(t)) && w[i + 1] === "db" && w[i + 2] === "push"),
    message: "`prisma db push` changes the database without a migration. Write a migration (`prisma migrate dev`) instead.",
  },
  {
    name: "database password in the command",
    test: (w) =>
      w.some((t) => {
        const m = t.match(/postgres(?:ql)?:\/\/[^:/@\s]+:[^@\s]+@([^/?\s]+)/)
        return m && !LOCAL_HOSTS.test(m[1])
      }),
    message: "A database URL with a password ends up in the shell history and the session. Put it in an environment variable or --env-file.",
  },
  {
    name: "force push to main",
    test: (w) =>
      basename(w[0] ?? "") === "git" &&
      w.includes("push") &&
      w.some((t) => /^(-f|--force|--force-with-lease(=.*)?)$/.test(t) || /^\+/.test(t)) &&
      w.some((t) => /(^|[:/+])(main|master)$/.test(t)),
    message: "Never force-push to main or master. Push a branch and open a pull request.",
  },
  {
    name: "rm -rf on a root or home folder",
    test: (w) =>
      basename(w[0] ?? "") === "rm" &&
      w.some((t) => /^-[a-zA-Z]*r[a-zA-Z]*$/.test(t) || t === "--recursive") &&
      w.some((t) => ["/", "/*", "~", "~/", "$HOME", "${HOME}", "."].includes(t)),
    message: "That would delete a root, home or current folder. Delete the exact path you mean.",
  },
]

export function check(command) {
  for (const seg of splitCommands(command)) {
    const w = words(seg)
    for (const rule of RULES) if (rule.test(w)) return rule
  }
  return null
}

if (isMain(import.meta.url)) {
  const rule = check(await readCommand())
  if (rule)
    block(
      `${rule.name}. ${rule.message} If this really is needed, ask a human to run it in their own terminal: there is no flag to skip this.`,
    )
}

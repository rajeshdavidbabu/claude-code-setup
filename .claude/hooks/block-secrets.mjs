#!/usr/bin/env node
// PreToolUse hook (Bash): blocks commands that would print a secret VALUE into the session,
// where it is stored in the transcript and sent to the model. Listing secret NAMES is fine.
// Tests: node --test ".claude/hooks/*.test.mjs"
import { readCommand, splitCommands, words, basename, isMain, block } from "./lib.mjs"

const SECRET_NAME = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|PRIVATE|DATABASE_URL|DB_URL|REDIS_URL|DSN)/i
// .env, .env.local, .env.production, config/.env ... but not .env.example / .env.sample / .env.template
const ENV_FILE = /(^|\/)\.env(\.(?!example$|sample$|template$)[\w.-]+)?$/
const READERS = new Set(["cat", "less", "more", "head", "tail", "bat", "nl", "strings", "xxd", "od", "grep", "rg", "awk", "sed", "sort", "uniq", "tac", "jq", "base64", "cp", "open", "code"])
const PRINTERS = new Set(["echo", "printf", "print"])

/** Variables a token would expand: `$FOO`, `${FOO}`, `${FOO:-x}`. */
function expandedNames(token) {
  if (!token.expands) return []
  return [...token.text.matchAll(/\$\{?([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1])
}

export function check(command) {
  for (const seg of splitCommands(command)) {
    const w = words(seg)
    const tool = basename(w[0] ?? "")
    const args = w.slice(1)

    // `env` / `printenv` / `export -p` / `set` with nothing else print every variable
    if ((tool === "printenv" && args.length === 0) || (tool === "export" && args.includes("-p")) || (tool === "set" && args.length === 0))
      return `\`${w.join(" ")}\` prints every environment variable, secrets included.`
    if (seg.length && seg[0].text === "env" && w.length <= 1)
      return "`env` prints every environment variable, secrets included."
    if (tool === "printenv" && args.some((a) => SECRET_NAME.test(a))) return `\`printenv ${args.join(" ")}\` prints a secret.`

    // reading an .env file, also as a redirect: `cat < .env`, `< .env cat`
    if (READERS.has(tool) && args.some((a) => ENV_FILE.test(a))) return `\`${tool}\` would show the contents of an .env file.`
    if (w.some((t, i) => (t === "<" && ENV_FILE.test(w[i + 1] ?? "")) || (t.length > 1 && t.startsWith("<") && ENV_FILE.test(t.slice(1)))))
      return "That reads an .env file into the session."
    if (tool === "source" || tool === ".") continue

    // echo $API_KEY, printf "%s" "${DB_PASSWORD}"
    if (PRINTERS.has(tool)) {
      const names = seg.slice(1).flatMap(expandedNames)
      const secret = names.find((n) => SECRET_NAME.test(n))
      if (secret) return `\`${tool}\` would print the value of $${secret}.`
    }
  }
  return null
}

if (isMain(import.meta.url)) {
  const reason = check(await readCommand())
  if (reason)
    block(
      `${reason} Secret values must never be printed into the session. To see which variables exist, list the names only ` +
        "(e.g. ask a human to run `sed 's/=.*//' .env`). Check a value works by using it, not by printing it.",
    )
}

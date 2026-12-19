// Shared helpers for the PreToolUse hooks in this folder.
//
// Hook contract (https://code.claude.com/docs/en/hooks):
//   stdin  = JSON like { "tool_name": "Bash", "tool_input": { "command": "..." }, "cwd": "..." }
//   block  = exit code 2, the message on stderr goes back to Claude
//   ask    = print { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", ... } }
//   allow  = exit 0 with no output (Claude Code's normal permission rules still apply)

import { basename } from "node:path"
import { pathToFileURL } from "node:url"

export async function readCommand() {
  let input = ""
  for await (const chunk of process.stdin) input += chunk
  const payload = JSON.parse(input || "{}")
  return payload.tool_input?.command ?? ""
}

export function block(message) {
  process.stderr.write(`Blocked by .claude/hooks: ${message}\n`)
  process.exit(2)
}

export function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: reason },
    }),
  )
  process.exit(0)
}

/**
 * Splits a command line into simple commands, the way a shell would before running it.
 * Returns an array of segments; each segment is an array of tokens { text, expands }.
 * `expands` is true when the token contains a `$` outside single quotes (a variable that the shell would expand).
 * Quoted text stays one token, so `git commit -m "never run env"` is a commit, not `env`.
 * Command substitutions `$(...)` and backticks, and `sh -c "..."` / `bash -c` / `eval`, are lexed as commands too.
 * Good enough for guard rails; not a full shell parser.
 */
export function splitCommands(src) {
  const segments = []
  let tokens = []
  let cur = null
  const endToken = () => {
    if (cur) tokens.push(cur)
    cur = null
  }
  const endSegment = () => {
    endToken()
    if (tokens.length) segments.push(tokens)
    tokens = []
  }
  const add = (ch, expands = false) => {
    cur = cur ?? { text: "", expands: false }
    cur.text += ch
    if (expands) cur.expands = true
  }
  // returns the index just after the `)` that closes a `$(` starting at i (i points at `$`)
  const closeParen = (i) => {
    let depth = 0
    for (let j = i + 1; j < src.length; j++) {
      if (src[j] === "(") depth++
      else if (src[j] === ")" && --depth === 0) return j + 1
    }
    return src.length
  }

  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === "\\" && i + 1 < src.length) {
      if (src[i + 1] !== "\n") add(src[i + 1])
      i += 2
    } else if (c === "'") {
      const end = src.indexOf("'", i + 1)
      const stop = end === -1 ? src.length : end
      add("")
      cur.text += src.slice(i + 1, stop)
      i = stop + 1
    } else if (c === '"') {
      add("")
      let j = i + 1
      while (j < src.length && src[j] !== '"') {
        if (src[j] === "\\" && j + 1 < src.length) {
          add(src[j + 1])
          j += 2
        } else if (src[j] === "$" && src[j + 1] === "(") {
          const end = closeParen(j)
          segments.push(...splitCommands(src.slice(j + 2, end - 1)))
          add(src.slice(j, end), true)
          j = end
        } else if (src[j] === "`") {
          const end = src.indexOf("`", j + 1)
          const stop = end === -1 ? src.length : end
          segments.push(...splitCommands(src.slice(j + 1, stop)))
          j = stop + 1
        } else {
          add(src[j], src[j] === "$")
          j++
        }
      }
      i = j + 1
    } else if (c === "$" && src[i + 1] === "(") {
      const end = closeParen(i)
      segments.push(...splitCommands(src.slice(i + 2, end - 1)))
      add(src.slice(i, end), true)
      i = end
    } else if (c === "`") {
      const end = src.indexOf("`", i + 1)
      const stop = end === -1 ? src.length : end
      segments.push(...splitCommands(src.slice(i + 1, stop)))
      i = stop + 1
    } else if (";&|\n(){}".includes(c)) {
      endSegment()
      i++
    } else if (/\s/.test(c)) {
      endToken()
      i++
    } else {
      add(c, c === "$")
      i++
    }
  }
  endSegment()

  // `sh -c "..."`, `bash -c '...'` and `eval ...` run their argument as a command line
  const nested = []
  for (const seg of segments) {
    const w = words(seg)
    const tool = basename(w[0] ?? "")
    if (["sh", "bash", "zsh", "dash"].includes(tool)) {
      const k = w.indexOf("-c")
      if (k !== -1 && w[k + 1]) nested.push(...splitCommands(w[k + 1]))
    } else if (tool === "eval") {
      nested.push(...splitCommands(w.slice(1).join(" ")))
    }
  }
  return segments.concat(nested)
}

const WRAPPERS = new Set(["sudo", "nohup", "time", "command", "exec", "nice", "env"])

/** The words of a segment, without leading `VAR=value` assignments and wrappers like `sudo`, `env`, `time`. */
export function words(segment) {
  const w = segment.map((t) => t.text)
  let i = 0
  while (i < w.length) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[i])) i++
    else if (WRAPPERS.has(w[i]) && i + 1 < w.length) i++
    else break
  }
  return w.slice(i)
}

export { basename }

/** True when this module is the script node was started with (not imported by a test). */
export function isMain(moduleUrl) {
  return process.argv[1] !== undefined && moduleUrl === pathToFileURL(process.argv[1]).href
}

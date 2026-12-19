// Run: node --test ".claude/hooks/*.test.mjs"
// Each case runs the real hook the way Claude Code does: JSON on stdin, then checks exit code / output.
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const here = dirname(fileURLToPath(import.meta.url))

function run(hook, command) {
  const r = spawnSync(process.execPath, [join(here, hook)], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command } }),
    encoding: "utf8",
  })
  if (r.status === 2) return "block"
  if (r.status === 0 && r.stdout.includes('"permissionDecision":"ask"')) return "ask"
  if (r.status === 0) return "allow"
  throw new Error(`${hook} exited ${r.status}: ${r.stderr}`)
}

const cases = {
  "ask-before-push.mjs": {
    ask: [
      "git push",
      "git push -u origin feature/login",
      "git -C ../app push",
      "cd app && git push origin HEAD",
      'sh -c "git push"',
      "gh pr create --fill",
      "gh -R acme/app pr merge 12 --squash",
      "npm test && gh pr merge --auto",
    ],
    allow: ["git status", "git commit -m 'git push later'", "echo git push", "gh pr view 12", "gh pr list", "git pull"],
  },
  "guard-bash.mjs": {
    block: [
      "npx prisma db push",
      "pnpm prisma@6 db push --accept-data-loss",
      "./node_modules/.bin/prisma db push",
      "psql postgres://app:hunter2@db.example.org:5432/app",
      "git push --force origin main",
      "git push -f origin HEAD:master",
      "git push origin +main",
      "rm -rf /",
      "rm -rf ~",
      'bash -c "npx prisma db push"',
    ],
    allow: [
      "npx prisma migrate dev --name add_users",
      "git commit -m 'never run prisma db push'",
      "psql postgres://app:dev@localhost:5432/app",
      "psql postgres://app@db.example.org/app",
      "git push --force origin feature/x",
      "git push origin main",
      "rm -rf node_modules",
    ],
  },
  "block-secrets.mjs": {
    block: [
      "env",
      "env | grep KEY",
      "printenv",
      "printenv OPENAI_API_KEY",
      "export -p",
      "cat .env",
      "cat apps/web/.env.local",
      "grep STRIPE .env.production",
      "cat < .env",
      "echo $OPENAI_API_KEY",
      'echo "key: ${STRIPE_SECRET_KEY}"',
      'printf "%s" "$DATABASE_URL"',
      'echo "$(cat .env)"',
    ],
    allow: [
      "env NODE_ENV=test node app.js",
      "cat .env.example",
      "echo $PWD",
      "echo $HOME",
      "echo 'literal $API_KEY in single quotes'",
      "git commit -m 'stop printing .env'",
      "node -e 'process.env.API_KEY && console.log(\"set\")'",
      "printenv NODE_ENV",
      "ls -la",
    ],
  },
}

for (const [hook, expected] of Object.entries(cases)) {
  for (const [want, commands] of Object.entries(expected)) {
    for (const command of commands) {
      test(`${hook}: ${want} \`${command}\``, () => assert.equal(run(hook, command), want))
    }
  }
}

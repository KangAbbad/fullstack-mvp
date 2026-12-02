#!/usr/bin/env node

import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

function readStdinJson() {
  try {
    const raw = readFileSync(0, 'utf8').trim()
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function hasStagingBranch(cwd) {
  if (!cwd) return false
  try {
    execSync('git show-ref --verify --quiet refs/heads/staging', { cwd, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function stripQuotedText(cmd) {
  return cmd.replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/'[^']*'/g, "''")
}

function checkCommand(commandLine, cwd) {
  const cleaned = stripQuotedText(commandLine)

  // 1. Block bulk git add (-A, --all, or bare ".")
  if (/\bgit\s+add\b[^;&|\n]*(\s+-A\b|\s+--all\b|\s+\.(?=\s|$|[;&|]))/.test(cleaned)) {
    return {
      decision: 'deny',
      reason:
        'Blocked by safety-guard hook: never use bulk `git add -A`, `--all`, or `git add .`. Stage explicit file paths per logical unit (or `git add -u` for tracked-only updates).',
    }
  }

  // 2. Block bypassing git hooks on commit
  if (/\bgit\s+commit\b[^;&|\n]*(\s+--no-verify\b|\s+-n\b)/.test(cleaned)) {
    return {
      decision: 'deny',
      reason: 'Blocked by safety-guard hook: never bypass git hooks with `--no-verify` or `-n`.',
    }
  }

  // 3. Block deleting main or staging branches (locally or remotely)
  const deletesLocalProtectedBranch =
    /\bgit\s+branch\b[^;&|\n]*(?:\s+-d\b|\s+-D\b|\s+--delete\b)[^;&|\n]*\s+(?:main|staging)(?=\s|$|[;&|])/.test(
      cleaned,
    )
  const deletesRemoteProtectedBranchByFlag =
    /\bgit\s+push\b[^;&|\n]*(?:\s+--delete\b|\s+-d\b)[^;&|\n]*\s+(?:refs\/heads\/)?(?:main|staging)(?=\s|$|[;&|])/.test(
      cleaned,
    )
  const deletesRemoteProtectedBranchByRefspec =
    /\bgit\s+push\b[^;&|\n]*\s+:(?:refs\/heads\/)?(?:main|staging)(?=\s|$|[;&|])/.test(cleaned)
  const deletesProtectedBranchViaGhApi =
    /\bgh\s+api\b[^;&|\n]*(?:--method(?:\s+|=)DELETE\b|-X\s*DELETE\b)[^;&|\n]*git\/refs\/heads\/(?:main|staging)(?=\s|$|[;&|])/.test(
      cleaned,
    )
  if (
    deletesLocalProtectedBranch ||
    deletesRemoteProtectedBranchByFlag ||
    deletesRemoteProtectedBranchByRefspec ||
    deletesProtectedBranchViaGhApi
  ) {
    return {
      decision: 'deny',
      reason:
        'Blocked by safety-guard hook: never delete `main` or `staging` branches (locally or remotely).',
    }
  }

  // 4. Guard direct git push to main (hard deny when staging branch exists; force_ask otherwise)
  if (
    /\bgit\s+push\b[^;&|\n]*(\s+main(?=\s|$|[;&|])|:main(?=\s|$|[;&|]))/.test(cleaned) &&
    !/\bgit\s+push\b[^;&|\n]*--delete\b/.test(cleaned)
  ) {
    if (hasStagingBranch(cwd)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by safety-guard hook: never push directly to `main` when a `staging` branch exists. Push to `staging` and open a Pull Request from `staging` -> `main`.',
      }
    }
    return {
      decision: 'force_ask',
      reason:
        'Safety-guard confirmation: direct push to `main` detected (no `staging` branch found in this repo). Confirm before pushing.',
    }
  }

  // 4. Block unprofiled mutating wrangler commands (allow --dry-run and explicit --profile)
  const wranglerMutating =
    /\bwrangler\b[^;&|\n]*\b(deploy|secret\s+(put|delete|bulk)|r2\s+bucket\s+(create|delete)|hyperdrive\s+(create|update|delete)|d1\s+(create|delete|execute)|kv\s+namespace\s+(create|delete))\b/
  if (wranglerMutating.test(cleaned)) {
    const hasProfile = /\s--profile(?:\s|=)\S+/.test(cleaned)
    const isDryRun = /\s--dry-run\b/.test(cleaned)
    if (!hasProfile && !isDryRun) {
      return {
        decision: 'deny',
        reason:
          'Blocked by safety-guard hook: never run unprofiled mutating `wrangler` commands. Use the project Cloudflare MCP server first, or pass an explicit `--profile <name>`.',
      }
    }
  }

  return { decision: 'allow' }
}

const payload = readStdinJson()
const toolName = payload?.toolCall?.name ?? ''
const commandLine =
  payload?.toolCall?.args?.CommandLine ?? payload?.toolCall?.args?.commandLine ?? ''
const cwd = payload?.cwd ?? process.cwd()

if (toolName && toolName !== 'run_command') {
  console.log(JSON.stringify({ decision: 'allow' }))
  process.exit(0)
}

const result = checkCommand(String(commandLine), cwd)
console.log(JSON.stringify(result))

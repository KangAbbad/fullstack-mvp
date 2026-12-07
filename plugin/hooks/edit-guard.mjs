#!/usr/bin/env node

import { readFileSync } from 'node:fs'
import { posix } from 'node:path'

function readStdinJson() {
  try {
    const raw = readFileSync(0, 'utf8').trim()
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function extractSegments(toolName, args) {
  if (!args || typeof args !== 'object') return []
  if (toolName === 'write_file') {
    const content = args.Content ?? args.content
    return typeof content === 'string' ? [content] : []
  }
  if (toolName === 'edit_file') {
    const segments = []
    const replacement = args.Replacement ?? args.replacement
    if (typeof replacement === 'string') segments.push(replacement)
    const edits = args.Edits ?? args.edits
    if (Array.isArray(edits)) {
      for (const edit of edits) {
        const r = edit?.Replacement ?? edit?.replacement
        if (typeof r === 'string') segments.push(r)
      }
    }
    return segments
  }
  return []
}

function isExemptFromDeny(path) {
  return (
    /\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(path) ||
    /(?:^|\/)(?:evals|docs|tests)\//i.test(path) ||
    /\.md$/i.test(path)
  )
}

function stripCommentLines(text) {
  return text
    .split(/\r?\n/)
    .filter((line) => !/^\s*(?:#|\/\/|\*)/.test(line))
    .join('\n')
}

// Built dynamically so plugin-integrity's literal scan of plugin/ never flags this hook.
const CLIENT_SUPABASE_ENV_RE = new RegExp(['VITE', 'SUPABASE', ''].join('_'))
const SUB_14PX_TEXT_RE = new RegExp(['\\b(?:text-xs|text-\\[1[0-3]', 'px\\])\\b'].join(''))

const FORCE_ASK_PATTERNS = [
  /(?:^|\/)apps\/api\/drizzle\/.*\.sql$/i,
  /(?:^|\/)apps\/api\/src\/db\/(?:schema|rls)\.ts$/i,
  /(?:^|\/)apps\/api\/src\/middleware\/auth\.ts$/i,
  /(?:^|\/)apps\/(?:api|web)\/wrangler\.jsonc$/i,
]

function checkContentDeny(path, segments) {
  if (isExemptFromDeny(path)) return null

  if (/(?:^|\/)apps\/api\/src\/repositories\/(?:.+\/)?index\.tsx?$/i.test(path)) {
    return {
      decision: 'deny',
      reason:
        'Blocked by edit-guard hook: never create barrel `index.ts` files inside `apps/api/src/repositories/`. Import repository modules directly.',
    }
  }

  if (segments.length === 0) return null

  const isWebOrEnvPath =
    /(?:^|\/)apps\/web\//i.test(path) ||
    /\.env(?:\.|$)/i.test(path) ||
    /\.dev\.vars(?:\.|$)/i.test(path)
  const isSrcPath = /(?:^|\/)apps\/(?:api|web)\/src\//i.test(path)
  const isApiOrSharedSrcPath = /(?:^|\/)(?:apps\/api|packages\/shared)\/src\//i.test(path)
  const isWebSrcPath = /(?:^|\/)apps\/web\/src\/.*\.[cm]?[jt]sx?$/i.test(path)
  const isWebTsxPath = /(?:^|\/)apps\/web\/src\/.*\.tsx$/i.test(path)
  const isDrizzleSqlPath = /(?:^|\/)apps\/api\/drizzle\/.*\.sql$/i.test(path)

  for (const segment of segments) {
    const codeText = stripCommentLines(segment)

    if (isWebOrEnvPath && CLIENT_SUPABASE_ENV_RE.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: never place VITE_-prefixed Supabase keys in `apps/web/` or `.env`/`.dev.vars` files. Keep `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` only in `apps/api/`.',
      }
    }

    if (isSrcPath && /\bservice_role\b/.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: never use `service_role` in `apps/api/src/` or `apps/web/src/`. Use user-scoped JWTs with RLS and `SUPABASE_PUBLISHABLE_KEY`.',
      }
    }

    if (isWebTsxPath && /<(?:div|span)\b[^>]*\bonClick\s*=/.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: never attach `onClick` to `<div>` or `<span>` in `.tsx` files. Use a semantic `<button type="button">` or `<Link>` instead.',
      }
    }

    if (
      isWebSrcPath &&
      /(?:\bTODO:|\bFIXME:|\bAgent is\b|\bmock data\b|\bdummy data\b)/i.test(codeText)
    ) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: never put developer TODOs, agent worklogs (`Agent is`), or `mock data`/`dummy data` placeholders in `apps/web/src/`.',
      }
    }

    if (isApiOrSharedSrcPath && /\bfrom\s+['"]zod['"]/.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: import from `zod/v4-mini` instead of bare `zod` in `apps/api/src/` and `packages/shared/src/`.',
      }
    }

    if (isWebSrcPath && /\bfrom\s+['"]antd['"]/.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: never import `antd` in `apps/web/src/`. Use the project shadcn/ui primitives instead.',
      }
    }

    if (isWebTsxPath && /\bsuppressHydrationWarning\b/.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: never use `suppressHydrationWarning` in `apps/web/src/*.tsx`. Fix the underlying SSR/client mismatch instead.',
      }
    }

    if (isWebTsxPath && SUB_14PX_TEXT_RE.test(codeText)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by edit-guard hook: keep UI text at least 14px (`text-sm` or larger) in `apps/web/src/*.tsx`; avoid `text-xs` and sub-14px arbitrary sizes.',
      }
    }

    if (isDrizzleSqlPath) {
      const sqlNoLineComments = segment.replace(/^\s*--.*$/gm, '')
      const txChunks = sqlNoLineComments.split(/COMMIT\s*;/i)
      const hasUnsafeEnumAndDdl = txChunks.some(
        (chunk) =>
          /ALTER\s+TYPE[\s\S]*?ADD\s+VALUE/i.test(chunk) &&
          /CREATE\s+(?:TABLE|POLICY)\b/i.test(chunk),
      )
      if (hasUnsafeEnumAndDdl) {
        return {
          decision: 'deny',
          reason:
            'Blocked by edit-guard hook: `ALTER TYPE ... ADD VALUE` and `CREATE TABLE`/`CREATE POLICY` in `apps/api/drizzle/*.sql` require an explicit `COMMIT;` between them for PostgreSQL transaction safety.',
        }
      }
    }
  }

  return null
}

function checkEdit(toolName, args) {
  if (toolName !== 'edit_file' && toolName !== 'write_file') {
    return { decision: 'allow' }
  }

  const rawPath = args?.Path ?? args?.path
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    return { decision: 'allow' }
  }

  const normalizedPath = rawPath.replace(/\\/g, '/')
  const segments = extractSegments(toolName, args)

  const denied = checkContentDeny(normalizedPath, segments)
  if (denied) return denied

  if (FORCE_ASK_PATTERNS.some((re) => re.test(normalizedPath))) {
    const fileBase = posix.basename(normalizedPath)
    return {
      decision: 'force_ask',
      reason: `High Expected Pain change (${fileBase}): modifying database schema, migrations, RLS, auth middleware, or Worker bindings is hard to reverse. Confirm this change with the user first.`,
    }
  }

  return { decision: 'allow' }
}

const payload = readStdinJson()
const toolName = payload?.toolCall?.name ?? ''
const args = payload?.toolCall?.args ?? {}

console.log(JSON.stringify(checkEdit(toolName, args)))

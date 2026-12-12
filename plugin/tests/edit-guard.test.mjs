import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { describe, it } from 'node:test'

const ROOT = resolve(import.meta.dirname, '..')
const HOOK_SCRIPT = join(ROOT, 'hooks', 'edit-guard.mjs')

function runHook(toolName, args) {
  const payload = JSON.stringify({
    cwd: ROOT,
    toolCall: {
      name: toolName,
      args,
    },
  })

  const res = spawnSync(process.execPath, [HOOK_SCRIPT], {
    input: payload,
    encoding: 'utf8',
  })

  assert.equal(res.status, 0, `Hook exited with ${res.status}: ${res.stderr}`)
  return JSON.parse(res.stdout.trim())
}

describe('hooks/edit-guard.mjs', () => {
  describe('non-matching tools and missing paths', () => {
    it('allows non-edit tools', () => {
      assert.equal(runHook('run_command', { CommandLine: 'ls' }).decision, 'allow')
      assert.equal(runHook('read_file', { Path: 'apps/api/src/db/schema.ts' }).decision, 'allow')
    })

    it('allows edit_file/write_file when Path is missing', () => {
      assert.equal(runHook('write_file', { Content: 'service_role' }).decision, 'allow')
      assert.equal(runHook('edit_file', { Replacement: 'service_role' }).decision, 'allow')
    })
  })

  describe('deny rule 1: VITE_SUPABASE_* client/env leakage', () => {
    it('denies VITE_SUPABASE_ in apps/web/ via write_file', () => {
      const res = runHook('write_file', {
        Path: 'apps/web/src/lib/supabase.ts',
        Content: 'const url = import.meta.env.VITE_SUPABASE_URL\n',
      })
      assert.equal(res.decision, 'deny')
      assert.match(res.reason, /VITE_-prefixed Supabase/)
    })

    it('denies VITE_SUPABASE_ in .env and .dev.vars files', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/.env.local',
          Content: 'VITE_SUPABASE_ANON_KEY=abc\n',
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('edit_file', {
          Path: 'apps/api/.env',
          Replacement: 'VITE_SUPABASE_URL=https://x.supabase.co\n',
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('edit_file', {
          Path: 'apps/api/.dev.vars',
          Edits: [{ Target: 'x', Replacement: 'VITE_SUPABASE_PUBLISHABLE_KEY=sb_123' }],
        }).decision,
        'deny',
      )
    })

    it('normalizes Windows backslashes in Path', () => {
      const res = runHook('write_file', {
        Path: 'apps\\web\\src\\env.ts',
        Content: 'export const key = VITE_SUPABASE_URL\n',
      })
      assert.equal(res.decision, 'deny')
    })
  })

  describe('deny rule 2: service_role usage in src/', () => {
    it('denies service_role in apps/api/src/ and apps/web/src/', () => {
      const apiRes = runHook('write_file', {
        Path: '/repo/apps/api/src/lib/admin.ts',
        Content: 'const key = process.env.service_role\n',
      })
      assert.equal(apiRes.decision, 'deny')
      assert.match(apiRes.reason, /service_role/)

      const webRes = runHook('edit_file', {
        Path: 'apps/web/src/lib/auth.ts',
        Edits: [
          { Target: 'a', Replacement: 'const ok = true' },
          { Target: 'b', Replacement: 'const role = "service_role"' },
        ],
      })
      assert.equal(webRes.decision, 'deny')
    })
  })

  describe('deny rule 3: clickable div/span in apps/web/src/*.tsx', () => {
    it('denies <div onClick=...> and <span onClick=...> in .tsx files', () => {
      const divRes = runHook('write_file', {
        Path: 'apps/web/src/components/Card.tsx',
        Content: 'export function Card() { return <div className="p-4" onClick={() => {}}>Hi</div> }\n',
      })
      assert.equal(divRes.decision, 'deny')
      assert.match(divRes.reason, /onClick/)

      const spanRes = runHook('edit_file', {
        Path: 'apps/web/src/components/Badge.tsx',
        Replacement: '<span\n  className="badge"\n  onClick={handleSelect}\n>Tag</span>',
      })
      assert.equal(spanRes.decision, 'deny')
    })

    it('allows semantic <button onClick=...> in .tsx files', () => {
      const res = runHook('write_file', {
        Path: 'apps/web/src/components/Card.tsx',
        Content:
          'export function Card() { return <button type="button" onClick={() => {}}>Hi</button> }\n',
      })
      assert.equal(res.decision, 'allow')
    })
  })

  describe('deny rule 4: PostgreSQL enum ADD VALUE + CREATE TABLE/POLICY without COMMIT;', () => {
    it('denies ALTER TYPE ... ADD VALUE + CREATE TABLE without COMMIT;', () => {
      const res = runHook('write_file', {
        Path: 'apps/api/drizzle/0002_add_status.sql',
        Content: [
          "ALTER TYPE project_status ADD VALUE 'archived';",
          'CREATE TABLE audit_logs (id uuid primary key);',
        ].join('\n'),
      })
      assert.equal(res.decision, 'deny')
      assert.match(res.reason, /COMMIT;/)
    })

    it('denies ALTER TYPE ... ADD VALUE + CREATE POLICY without COMMIT;', () => {
      const res = runHook('edit_file', {
        Path: 'apps/api/drizzle/0003_policy.sql',
        Replacement: [
          'ALTER TYPE user_role',
          "  ADD VALUE 'moderator';",
          'CREATE POLICY mod_read ON items FOR SELECT USING (true);',
        ].join('\n'),
      })
      assert.equal(res.decision, 'deny')
    })

    it('allows (with force_ask) when ALTER TYPE ... ADD VALUE and CREATE TABLE are separated by COMMIT;', () => {
      const res = runHook('write_file', {
        Path: 'apps/api/drizzle/0004_safe_enum.sql',
        Content: [
          "ALTER TYPE project_status ADD VALUE 'archived';",
          'COMMIT;',
          'CREATE TABLE audit_logs (id uuid primary key);',
        ].join('\n'),
      })
      assert.equal(res.decision, 'force_ask')
      assert.match(res.reason, /0004_safe_enum\.sql/)
    })
  })

  describe('force_ask on High Expected Pain paths', () => {
    const cases = [
      ['apps/api/drizzle/0001_init.sql', '0001_init.sql', 'CREATE TABLE items (id text);'],
      ['apps/api/src/db/schema.ts', 'schema.ts', 'export const items = pgTable("items", {})'],
      ['apps/api/src/db/rls.ts', 'rls.ts', 'export const policies = []'],
      ['apps/api/src/middleware/auth.ts', 'auth.ts', 'export function requireAuth() {}'],
      ['apps/api/wrangler.jsonc', 'wrangler.jsonc', '{ "name": "api" }'],
      ['apps/web/wrangler.jsonc', 'wrangler.jsonc', '{ "name": "web" }'],
    ]

    for (const [filePath, expectedBase, content] of cases) {
      it(`returns force_ask for ${filePath}`, () => {
        const res = runHook('write_file', { Path: filePath, Content: content })
        assert.equal(res.decision, 'force_ask')
        assert.equal(
          res.reason,
          `High Expected Pain change (${expectedBase}): modifying database schema, migrations, RLS, auth middleware, or Worker bindings is hard to reverse. Confirm this change with the user first.`,
        )
      })
    }
  })

  describe('allow on normal UI and API files', () => {
    it('allows normal API route edits', () => {
      const res = runHook('write_file', {
        Path: 'apps/api/src/routes/items.ts',
        Content: 'export async function listItems() { return [] }\n',
      })
      assert.equal(res.decision, 'allow')
    })

    it('allows normal web route edits', () => {
      const res = runHook('edit_file', {
        Path: 'apps/web/src/routes/index.tsx',
        Replacement: 'export function HomePage() { return <main><h1>Home</h1></main> }\n',
      })
      assert.equal(res.decision, 'allow')
    })
  })

  describe('exemptions for test files, docs/evals/tests dirs, markdown, and comments', () => {
    it('skips content deny checks on *.test.* and *.spec.* files', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/components/Card.test.tsx',
          Content: 'const x = <div onClick={() => {}} />; const y = "service_role";',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/api/src/auth.spec.ts',
          Content: 'const role = "service_role"',
        }).decision,
        'allow',
      )
    })

    it('skips content deny checks inside evals/, docs/, tests/, and .md files', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/docs/env.md',
          Content: 'Never use VITE_SUPABASE_URL or service_role',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/evals/fixture.tsx',
          Content: '<div onClick={() => {}}>fixture</div>',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/tests/setup.ts',
          Content: 'process.env.VITE_SUPABASE_URL = "http://localhost"',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/NOTES.md',
          Content: 'VITE_SUPABASE_URL is forbidden',
        }).decision,
        'allow',
      )
    })

    it('skips comment lines (#, //, *) for non-SQL deny checks', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/.env.local',
          Content: '# Never set VITE_SUPABASE_URL here\nVITE_APP_LOCALE=en\n',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/api/src/routes/health.ts',
          Content: [
            '// Never use service_role in runtime routes',
            '/*\n * service_role is deprecated\n */',
            'export const ok = true',
          ].join('\n'),
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/components/Button.tsx',
          Content: '// Avoid <div onClick={...}>\nexport const Btn = () => <button type="button" />',
        }).decision,
        'allow',
      )
    })
  })

  describe('extended domain & copy guards (rules 5-10)', () => {
    it('denies developer/agent slop in apps/web/src/', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/routes/orders.tsx',
          Content: 'export const Page = () => <p>Agent is wiring up the API</p>',
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/routes/orders.tsx',
          Content: 'export const rows = [{ name: "mock data" }]',
        }).decision,
        'deny',
      )
    })

    it('denies bare zod imports in apps/api/src and packages/shared/src', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'packages/shared/src/orders.ts',
          Content: "import { z } from 'zod'\nexport const x = z.string()",
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'packages/shared/src/orders.ts',
          Content: "import * as z from 'zod/v4-mini'\nexport const x = z.string()",
        }).decision,
        'allow',
      )
    })

    it('denies antd, suppressHydrationWarning, and sub-14px text classes in apps/web/src', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/components/Table.tsx',
          Content: "import { Table } from 'antd'",
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/components/DateLabel.tsx',
          Content: '<span suppressHydrationWarning>{date}</span>',
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/components/Hint.tsx',
          Content: '<p className="text-xs text-muted-foreground">Hint</p>',
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/web/src/components/Hint.tsx',
          Content: '<p className="text-sm text-muted-foreground">Hint</p>',
        }).decision,
        'allow',
      )
    })

    it('denies barrel index.ts inside apps/api/src/repositories/', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'apps/api/src/repositories/orders/index.ts',
          Content: "export * from './find-orders.js'",
        }).decision,
        'deny',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'apps/api/src/repositories/orders/find-orders.ts',
          Content: 'export const findOrders = async () => []',
        }).decision,
        'allow',
      )
    })
  })

  describe('greenfield stack-agnostic degradation', () => {
    it('allows arbitrary greenfield project paths without false positives', () => {
      assert.equal(
        runHook('write_file', {
          Path: 'src/server.ts',
          Content: "import { z } from 'zod'\nexport const ok = z.string()\n",
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'frontend/src/App.tsx',
          Content: 'export function App() { return <div className="text-xs">Hi</div> }\n',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'prisma/schema.prisma',
          Content: 'model User { id String @id }\n',
        }).decision,
        'allow',
      )
      assert.equal(
        runHook('write_file', {
          Path: 'backend/main.py',
          Content: 'print("hello")\n',
        }).decision,
        'allow',
      )
    })
  })
})

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'
import { collectMarkdownFiles, lintDocs, lintFileContent } from '../scripts/lint-docs.mjs'
import {
  collectMarkdownFiles as collectTemplateMarkdownFiles,
  lintFileContent as lintTemplateFileContent,
} from '../template/scripts/lint-docs.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SCRIPT_PATH = join(ROOT, 'scripts', 'lint-docs.mjs')
const TEMPLATE_SCRIPT_PATH = join(ROOT, 'template', 'scripts', 'lint-docs.mjs')
const tempDirs = []

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

describe('scripts/lint-docs.mjs', () => {
  after(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('passes on clean prose, valid relative links, and template placeholders', () => {
    const dir = makeTempDir('lint-docs-pass-')
    mkdirSync(join(dir, 'docs'), { recursive: true })
    writeFileSync(join(dir, 'docs', 'guide.md'), '# Guide\n')

    const readmePath = join(dir, 'README.md')
    const content = [
      '# Starter',
      '',
      'Read the [guide](./docs/guide.md#intro) or visit [example](https://example.com).',
      'See [ADR template](./NNNN-judul.md) and [task](./01-{task-slug}.md).',
      'Avoid canned transitions such as "furthermore" or “in addition” in prose.',
      'Do not use `--expense-soft` in new components.',
      '',
      '```css',
      '.legacy { color: var(--expense-soft); }',
      '/* Furthermore, this is not only old, but also inside a code block. */',
      '```',
      '',
      '~~~md',
      '[broken-in-fence](./missing-in-fence.md)',
      '~~~',
    ].join('\n')

    const issues = lintFileContent(readmePath, content, { rootDir: dir })
    assert.deepEqual(issues, [])
  })

  it('detects broken local relative links and broken root-relative /docs links', () => {
    const dir = makeTempDir('lint-docs-link-')
    mkdirSync(join(dir, 'docs'), { recursive: true })
    writeFileSync(join(dir, 'docs', 'existing.md'), '# Existing\n')
    const filePath = join(dir, 'README.md')
    const content = [
      '# Docs',
      '',
      'Broken link: [missing](./docs/missing.md)',
      'Parent broken link: [also missing](../nope.md#sec)',
      'Valid root link: [existing](/docs/existing.md)',
      'Broken root link: [dead](/docs/knowledge-base/missing.md)',
      'App route link: [login](/login)',
    ].join('\n')

    const issues = lintFileContent(filePath, content, { rootDir: dir })
    assert.equal(issues.length, 3)
    assert.ok(issues.every((issue) => issue.rule === 'broken-link'))
    assert.deepEqual(
      issues.map((issue) => issue.line),
      [3, 4, 6],
    )
  })

  it('detects old domain and reference-brand leaks outside code blocks and quotes', () => {
    const dir = makeTempDir('lint-docs-domain-')
    const filePath = join(dir, 'README.md')
    const content = [
      '# Tokens',
      'Use bg-expense-soft for warnings.',
      'This starter is built for a laundry business.',
      'Built for Babehwash with Molten workflows.',
    ].join('\n')

    const issues = lintFileContent(filePath, content, { rootDir: dir })
    assert.equal(issues.length, 3)
    assert.ok(issues.every((issue) => issue.rule === 'domain-leak'))
    assert.deepEqual(
      issues.map((issue) => issue.line),
      [2, 3, 4],
    )
  })

  it('detects formulaic and AI-slop phrasing outside code blocks and quotes', () => {
    const dir = makeTempDir('lint-docs-slop-')
    const filePath = join(dir, 'README.md')
    const content = [
      '# Overview',
      'This tool is not only fast, but also reliable.',
      'Furthermore, it scales well.',
      'Let us delve into the architecture.',
      'Feel free to reach out if you need help.',
    ].join('\n')

    const issues = lintFileContent(filePath, content, { rootDir: dir })
    assert.equal(issues.length, 4)
    assert.ok(issues.every((issue) => issue.rule === 'ai-slop'))
    assert.deepEqual(
      issues.map((issue) => issue.line),
      [2, 3, 4, 5],
    )
  })

  it('checks only links for docs/handoff historical archives', () => {
    const dir = makeTempDir('lint-docs-handoff-')
    mkdirSync(join(dir, 'docs', 'handoff'), { recursive: true })
    writeFileSync(
      join(dir, 'docs', 'handoff', '01-legacy.md'),
      'Replace --expense-soft and furthermore check [broken](./nope.md).\n',
    )

    const { issues } = lintDocs(dir)
    assert.equal(issues.length, 1)
    assert.equal(issues[0].rule, 'broken-link')
    assert.equal(issues[0].file, 'docs/handoff/01-legacy.md')
  })

  it('fails when an ADR file is missing from the README index and passes when synced', () => {
    const dir = makeTempDir('lint-docs-adr-')
    mkdirSync(join(dir, 'template', 'docs', 'adr'), { recursive: true })
    const adr = join(dir, 'template', 'docs', 'adr')
    writeFileSync(join(adr, '0000-template.md'), '# Template\n')
    writeFileSync(join(adr, '0001-first.md'), '# First\n')
    writeFileSync(join(adr, 'README.md'), '# ADR\n\n| [0001](./0001-first.md) | First |\n')
    assert.equal(lintDocs(dir).issues.length, 0)

    writeFileSync(join(adr, '0002-second.md'), '# Second\n')
    const { issues } = lintDocs(dir)
    assert.equal(issues.length, 1)
    assert.equal(issues[0].rule, 'adr-index')
    assert.match(issues[0].message, /0002-second\.md/)
  })

  it('enforces handoff overview sections from 20261203 and Cross-Task Conflict & Semantic Audit from 20261205', () => {
    const dir = makeTempDir('lint-docs-overview-')
    const write = (folder, body) => {
      mkdirSync(join(dir, 'docs', 'handoff', folder), { recursive: true })
      writeFileSync(join(dir, 'docs', 'handoff', folder, '00-overview.md'), body)
    }
    const base20261203 = [
      '# Overview',
      '',
      '## ADR Impact Assessment',
      '',
      'No ADR required: local change.',
      '',
      '## Official Docs Verified',
      '',
      'N/A',
      '',
    ].join('\n')
    const full20261205 = [
      base20261203,
      '## Cross-Task Conflict & Semantic Audit',
      '',
      'Disjoint file ownership verified.',
      '',
    ].join('\n')

    write('20261203-ok', base20261203)
    write('20261204-ok', base20261203)
    write('20261205-ok', full20261205)
    write('20261202-old', '# Old overview\n')
    assert.equal(lintDocs(dir).issues.length, 0)

    write('20261204-missing', '# Overview\n\n## ADR Impact Assessment\n\nNo ADR required: x.\n')
    write('20261205-missing-audit', base20261203)
    write(
      '20261205-empty',
      full20261205
        .replace('N/A', '')
        .replace('No ADR required: local change.', '')
        .replace('Disjoint file ownership verified.', ''),
    )
    const { issues } = lintDocs(dir)
    const rules = issues.map((i) => `${i.rule}:${i.file}`).sort()
    assert.deepEqual(rules, [
      'handoff-overview:docs/handoff/20261204-missing/00-overview.md',
      'handoff-overview:docs/handoff/20261205-empty/00-overview.md',
      'handoff-overview:docs/handoff/20261205-empty/00-overview.md',
      'handoff-overview:docs/handoff/20261205-empty/00-overview.md',
      'handoff-overview:docs/handoff/20261205-missing-audit/00-overview.md',
    ])
  })

  it('collects all expanded markdown scan targets in root and template lint-docs', () => {
    const rootDir = makeTempDir('lint-docs-targets-root-')
    const expectedRootFiles = [
      'README.md',
      'docs/guide.md',
      'template/README.md',
      'template/docs/arch.md',
      'template/.agents/rules/project-context.md',
      'plugin/README.md',
      'plugin/rules/rule.md',
      'plugin/skills/my-skill/SKILL.md',
    ]
    for (const rel of expectedRootFiles) {
      const full = join(rootDir, rel)
      mkdirSync(join(full, '..'), { recursive: true })
      writeFileSync(full, '# Doc\n')
    }
    const collectedRoot = collectMarkdownFiles(rootDir).map((p) =>
      p.slice(rootDir.length + 1).replaceAll('\\', '/'),
    )
    assert.deepEqual(collectedRoot, [...expectedRootFiles].sort())

    const templateDir = makeTempDir('lint-docs-targets-template-')
    const expectedTemplateFiles = [
      'README.md',
      'docs/arch.md',
      '.agents/rules/project-context.md',
    ]
    for (const rel of expectedTemplateFiles) {
      const full = join(templateDir, rel)
      mkdirSync(join(full, '..'), { recursive: true })
      writeFileSync(full, '# Doc\n')
    }
    const collectedTemplate = collectTemplateMarkdownFiles(templateDir).map((p) =>
      p.slice(templateDir.length + 1).replaceAll('\\', '/'),
    )
    assert.deepEqual(collectedTemplate, [...expectedTemplateFiles].sort())
  })

  it('passes when template/scripts/lint-docs.mjs is executed standalone', () => {
    const res = spawnSync(process.execPath, [TEMPLATE_SCRIPT_PATH], {
      cwd: ROOT,
      encoding: 'utf8',
    })
    assert.equal(res.status, 0, `${res.stdout}\n${res.stderr}`)
    assert.match(res.stdout, /lint:docs passed/)
  })

  it('allows downstream domain terms in template/scripts/lint-docs.mjs while guarding --expense-soft and AI slop', () => {
    const dir = makeTempDir('lint-docs-downstream-')
    const filePath = join(dir, 'README.md')
    const domainProse = '# Babehwash Laundry\nAplikasi kasir laundry dan warung.\n'

    assert.deepEqual(lintTemplateFileContent(filePath, domainProse, { rootDir: dir }), [])
    assert.ok(
      lintFileContent(filePath, domainProse, { rootDir: dir }).some(
        (issue) => issue.rule === 'domain-leak',
      ),
    )

    const badDownstream = 'Use --expense-soft because it is not just fast, but also great.\n'
    const downstreamIssues = lintTemplateFileContent(filePath, badDownstream, { rootDir: dir })
    assert.deepEqual(
      downstreamIssues.map((i) => i.rule),
      ['domain-leak', 'ai-slop'],
    )
  })

  it('passes when executed against the current repository', () => {
    const res = spawnSync(process.execPath, [SCRIPT_PATH], {
      cwd: ROOT,
      encoding: 'utf8',
    })
    assert.equal(res.status, 0, `${res.stdout}\n${res.stderr}`)
    assert.match(res.stdout, /lint:docs passed/)
  })
})

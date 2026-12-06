import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildEvalPrompt, EVAL_RESPONSE_SCHEMA, SKILL_EVAL_CASES } from '../evals/skill-cases.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_MODEL = 'gemini-4-hydrogen-low'
const DEFAULT_EFFORT = 'low'
const DEFAULT_TIMEOUT = '90s'

function printHelp() {
  console.log(`Usage: bun run eval:skills [options]

Options:
  --list              List all eval scenarios and exit (0 tokens)
  --case <id>         Run only matching case ID(s) (repeatable or comma-separated)
  --model <id>        Antigravity model ID (default: ${DEFAULT_MODEL})
  --effort <level>    Reasoning effort: low|medium|high|xhigh|max (default: ${DEFAULT_EFFORT})
  --timeout <dur>     Per-case agy --print timeout (default: ${DEFAULT_TIMEOUT})
  -h, --help          Show this help message
`)
}

function parseArgs(argv) {
  const opts = {
    list: false,
    help: false,
    model: DEFAULT_MODEL,
    effort: DEFAULT_EFFORT,
    timeout: DEFAULT_TIMEOUT,
    cases: [],
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--list') opts.list = true
    else if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--model' && argv[i + 1]) opts.model = argv[++i]
    else if (arg.startsWith('--model=')) opts.model = arg.slice('--model='.length)
    else if (arg === '--effort' && argv[i + 1]) opts.effort = argv[++i]
    else if (arg.startsWith('--effort=')) opts.effort = arg.slice('--effort='.length)
    else if (arg === '--timeout' && argv[i + 1]) opts.timeout = argv[++i]
    else if (arg.startsWith('--timeout=')) opts.timeout = arg.slice('--timeout='.length)
    else if (arg === '--case' && argv[i + 1]) opts.cases.push(...argv[++i].split(',').filter(Boolean))
    else if (arg.startsWith('--case='))
      opts.cases.push(...arg.slice('--case='.length).split(',').filter(Boolean))
    else {
      console.error(`Unknown argument: ${arg}`)
      process.exit(1)
    }
  }
  return opts
}

function resolveAgyBin() {
  if (process.env.AGY_BIN && existsSync(process.env.AGY_BIN)) {
    return process.env.AGY_BIN
  }
  const localDefault = join(homedir(), '.local', 'bin', 'agy')
  if (existsSync(localDefault)) {
    return localDefault
  }
  return 'agy'
}

function listCases() {
  console.log(`Available Skill Eval Cases (${SKILL_EVAL_CASES.length}):\n`)
  for (const c of SKILL_EVAL_CASES) {
    console.log(`  - ${c.id.padEnd(36)} ${c.title}`)
    console.log(`    skills: ${c.skillFiles.join(', ')}`)
  }
}

function parseEnvelope(rawStdout) {
  const trimmed = rawStdout.trim()
  if (!trimmed) throw new Error('Empty output from agy --print')
  try {
    return JSON.parse(trimmed)
  } catch {
    const lastBrace = trimmed.lastIndexOf('\n{')
    if (lastBrace !== -1) {
      return JSON.parse(trimmed.slice(lastBrace + 1))
    }
    throw new Error(`Could not parse JSON envelope from agy output:\n${trimmed.slice(0, 400)}`)
  }
}

function runSingleCase(agyBin, evalCase, opts) {
  const workDir = mkdtempSync(join(tmpdir(), `fms-eval-${evalCase.id}-`))
  let conversationId = null
  const start = Date.now()

  try {
    const prompt = buildEvalPrompt(evalCase, ROOT)
    const stdout = execFileSync(
      agyBin,
      [
        '--print',
        prompt,
        '--model',
        opts.model,
        '--effort',
        opts.effort,
        '--sandbox',
        '--disable-slash-commands',
        '--output-format',
        'json',
        '--json-schema',
        JSON.stringify(EVAL_RESPONSE_SCHEMA),
        '--print-timeout',
        opts.timeout,
      ],
      {
        cwd: workDir,
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024,
      },
    )

    const envelope = parseEnvelope(stdout)
    conversationId = envelope.conversation_id ?? null

    const structured =
      envelope.structured_output ??
      (typeof envelope.response === 'string' ? JSON.parse(envelope.response) : null)

    if (!structured) {
      return {
        id: evalCase.id,
        title: evalCase.title,
        pass: false,
        durationMs: Date.now() - start,
        checks: [{ name: 'structured-output', pass: false, detail: 'Missing structured_output' }],
        error: envelope.status ?? 'No structured_output returned',
      }
    }

    const grade = evalCase.grade(structured)
    return {
      id: evalCase.id,
      title: evalCase.title,
      pass: grade.pass,
      durationMs: Date.now() - start,
      checks: grade.checks,
      usage: envelope.usage ?? null,
      output: structured,
    }
  } catch (err) {
    return {
      id: evalCase.id,
      title: evalCase.title,
      pass: false,
      durationMs: Date.now() - start,
      checks: [{ name: 'runner-execution', pass: false, detail: err.message }],
      error: err.message,
    }
  } finally {
    if (conversationId) {
      try {
        execFileSync(agyBin, ['conversations', 'clean', '--yes', conversationId], {
          stdio: 'ignore',
        })
      } catch {
        // Best-effort cleanup
      }
    }
    rmSync(workDir, { recursive: true, force: true })
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    printHelp()
    return
  }
  if (opts.list) {
    listCases()
    return
  }

  const selected =
    opts.cases.length > 0
      ? SKILL_EVAL_CASES.filter((c) => opts.cases.includes(c.id))
      : SKILL_EVAL_CASES

  if (selected.length === 0) {
    console.error(`No matching eval cases for: ${opts.cases.join(', ')}`)
    process.exit(1)
  }

  const agyBin = resolveAgyBin()
  console.log(
    `Running ${selected.length} skill eval(s) with model=${opts.model}, effort=${opts.effort}...\n`,
  )

  const results = []
  for (const evalCase of selected) {
    process.stdout.write(`  → ${evalCase.id} ... `)
    const res = runSingleCase(agyBin, evalCase, opts)
    results.push(res)
    const secs = (res.durationMs / 1000).toFixed(1)
    console.log(res.pass ? `PASS (${secs}s)` : `FAIL (${secs}s)`)
    for (const chk of res.checks) {
      if (!chk.pass) {
        console.log(`      ✗ [${chk.name}] ${chk.detail ?? 'failed'}`)
      }
    }
  }

  const passed = results.filter((r) => r.pass).length
  const pct = Math.round((passed / results.length) * 100)
  console.log(`\nPass@1: ${passed}/${results.length} (${pct}%)`)

  const resultsDir = join(ROOT, '.eval-results')
  mkdirSync(resultsDir, { recursive: true })
  writeFileSync(
    join(resultsDir, 'latest.json'),
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        model: opts.model,
        effort: opts.effort,
        passed,
        total: results.length,
        passRate: pct,
        results,
      },
      null,
      2,
    ),
    'utf8',
  )

  if (passed !== results.length) {
    process.exit(1)
  }
}

main()

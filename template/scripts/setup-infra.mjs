#!/usr/bin/env node
/**
 * Self-service interactive infrastructure & environment setup CLI.
 *
 * Run directly in your own terminal so secrets never enter AI chat context:
 *   - `setup:staging` (Gate #1): local env files, URL-encoded DB URI, Hyperdrive + wrangler.jsonc, R2
 *   - `setup:prod`    (Gate #2): Cloudflare Worker runtime secrets + GitHub Actions secrets/variables
 *   - `setup:check`   (Verify) : read-only readiness check (never prints secret values)
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import readline from 'node:readline'
import { pathToFileURL } from 'node:url'

const PLACEHOLDER_PATTERN = /REPLACE_WITH_|__SUPABASE_|YOUR-PASSWORD|YOUR_PASSWORD/i

const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
}

/**
 * Parse a .env file into a plain key-value object (ignores comments & blank lines).
 */
export function parseEnvContent(content) {
  const result = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

/**
 * Merge key-value updates into an existing .env file while preserving comments and unrelated keys.
 */
export function mergeEnvContent(existingContent, updates, headerComment = '') {
  const entries = Object.entries(updates).filter(([, value]) => value !== undefined)
  const remaining = new Map(entries)
  const lines = existingContent ? existingContent.split(/\r?\n/) : []
  const output = []

  if (!existingContent && headerComment) {
    output.push(`# ${headerComment}`)
  }

  for (const line of lines) {
    const activeMatch = line.match(/^\s*([A-Z0-9_]+)\s*=/)
    if (activeMatch && remaining.has(activeMatch[1])) {
      const key = activeMatch[1]
      output.push(`${key}=${remaining.get(key)}`)
      remaining.delete(key)
      continue
    }
    output.push(line)
  }

  if (remaining.size > 0) {
    if (output.length > 0 && output[output.length - 1].trim() !== '') {
      output.push('')
    }
    for (const [key, value] of remaining.entries()) {
      output.push(`${key}=${value}`)
    }
  }

  return `${output.join('\n').replace(/\n+$/, '')}\n`
}

/**
 * Build a valid PostgreSQL Session Pooler URI with URL-encoded password.
 */
export function buildPostgresPoolerUri({
  rawUri = '',
  projectRef = '',
  poolerHost = '',
  password = '',
  port = '5432',
  database = 'postgres',
}) {
  const trimmedUri = rawUri.trim()

  if (trimmedUri) {
    const match = trimmedUri.match(
      /^(postgres(?:ql)?):\/\/([^:@/]+):([^@]*)@([^/?#]+)(\/[^?#]*)?(\?.*)?$/i,
    )
    if (!match) {
      throw new Error(
        'Invalid PostgreSQL URI format. Expected postgresql://user:password@host:5432/postgres',
      )
    }
    const [, scheme, user, uriPass, hostPort, dbPath = '/postgres', query = ''] = match
    const effectivePass =
      password !== ''
        ? encodeURIComponent(password)
        : uriPass.includes('%')
          ? uriPass
          : encodeURIComponent(uriPass)

    if (!effectivePass || PLACEHOLDER_PATTERN.test(effectivePass)) {
      throw new Error('Database password is missing or still contains a placeholder.')
    }

    const hostOnlyPort = hostPort.includes(':') ? hostPort : `${hostPort}:${port}`
    const normalizedPort = hostOnlyPort.split(':').pop()
    return {
      uri: `${scheme.toLowerCase()}://${user}:${effectivePass}@${hostOnlyPort}${dbPath}${query}`,
      portWarning:
        normalizedPort === '6543'
          ? 'Port 6543 (Transaction Pooler) detected. Port 5432 (Session Pooler) is recommended for Drizzle & Hyperdrive.'
          : null,
    }
  }

  const ref = projectRef.trim()
  const host = poolerHost.trim()
  if (!ref) throw new Error('Supabase project ref is required.')
  if (!host) throw new Error('Supabase Session Pooler host is required.')
  if (!password) throw new Error('Database password is required.')

  const cleanHost = host.replace(/^https?:\/\//, '').replace(/:\d+$/, '')
  const encodedPassword = encodeURIComponent(password)
  return {
    uri: `postgresql://postgres.${ref}:${encodedPassword}@${cleanHost}:${port}/${database}`,
    portWarning:
      String(port) === '6543'
        ? 'Port 6543 (Transaction Pooler) detected. Port 5432 (Session Pooler) is recommended for Drizzle & Hyperdrive.'
        : null,
  }
}

/**
 * Extract a Cloudflare Hyperdrive ID (32-char hex or UUID) from `wrangler hyperdrive create` output.
 */
export function extractHyperdriveId(output) {
  if (!output) return null
  const trimmed = output.trim()

  // Try JSON output first
  try {
    const parsed = JSON.parse(trimmed)
    if (typeof parsed?.id === 'string' && parsed.id.length >= 16) {
      return parsed.id
    }
    if (typeof parsed?.result?.id === 'string' && parsed.result.id.length >= 16) {
      return parsed.result.id
    }
  } catch {
    // Fall through to text parsing
  }

  const labeledMatch = trimmed.match(
    /(?:\bid\b|configuration\s+id)["'\s:=│|]+([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i,
  )
  if (labeledMatch) return labeledMatch[1]

  const hexMatch = trimmed.match(/\b([a-f0-9]{32})\b/i)
  return hexMatch ? hexMatch[1] : null
}

/**
 * Find an existing Hyperdrive configuration ID by name from `wrangler hyperdrive list` output.
 */
export function findExistingHyperdriveId(output, configName) {
  if (!output || !configName) return null
  const trimmed = output.trim()

  try {
    const parsed = JSON.parse(trimmed)
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.result) ? parsed.result : []
    const found = list.find((item) => item?.name === configName && typeof item?.id === 'string')
    if (found) return found.id
  } catch {
    // Fall through to table text parsing
  }

  for (const line of trimmed.split(/\r?\n/)) {
    if (!line.includes(configName)) continue
    const idMatch = line.match(
      /\b([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\b/i,
    )
    if (idMatch) return idMatch[1]
  }
  return null
}

/**
 * Patch the Hyperdrive `id` inside `apps/api/wrangler.jsonc` while keeping JSONC comments intact.
 */
export function patchWranglerHyperdriveId(wranglerContent, hyperdriveId) {
  if (!hyperdriveId || !/^[a-f0-9-]{16,}$/i.test(hyperdriveId)) {
    throw new Error('Invalid Hyperdrive ID format.')
  }

  const hyperdriveBlockRegex = /("hyperdrive"\s*:\s*\[[\s\S]*?"id"\s*:\s*")([^"]*)(")/
  if (!hyperdriveBlockRegex.test(wranglerContent)) {
    throw new Error('Could not find a "hyperdrive" binding with an "id" field in wrangler.jsonc.')
  }

  return wranglerContent.replace(hyperdriveBlockRegex, `$1${hyperdriveId}$3`)
}

/**
 * Read basic metadata (worker name, hyperdrive id, R2 bucket names) from `wrangler.jsonc`.
 */
export function extractWranglerConfigMeta(wranglerContent) {
  const nameMatch = wranglerContent.match(/"name"\s*:\s*"([^"]+)"/)
  const hyperdriveMatch = wranglerContent.match(/"hyperdrive"\s*:\s*\[[\s\S]*?"id"\s*:\s*"([^"]*)"/)
  const bucketMatches = [...wranglerContent.matchAll(/"(?:preview_)?bucket_name"\s*:\s*"([^"]+)"/g)]
  const buckets = [...new Set(bucketMatches.map((m) => m[1]).filter(Boolean))]

  return {
    workerName: nameMatch ? nameMatch[1] : 'starter-app-api',
    hyperdriveId: hyperdriveMatch ? hyperdriveMatch[1] : '',
    buckets,
  }
}

/**
 * Parse `supabase status -o env` (or plain `supabase status`) output for Local + Docker mode.
 */
export function parseSupabaseStatusOutput(output) {
  const env = parseEnvContent(output)
  const apiUrl = env.API_URL || output.match(/API URL:\s*(\S+)/i)?.[1] || 'http://127.0.0.1:3762'
  const dbUrl =
    env.DB_URL ||
    output.match(/DB URL:\s*(\S+)/i)?.[1] ||
    'postgresql://postgres:postgres@127.0.0.1:3763/postgres'
  const publishableKey =
    env.PUBLISHABLE_KEY ||
    env.ANON_KEY ||
    output.match(/(?:Publishable|anon)\s+key:\s*(\S+)/i)?.[1] ||
    ''

  return { apiUrl, dbUrl, publishableKey }
}

/**
 * Inspect local env files & wrangler.jsonc without ever returning secret values.
 */
export function inspectSetupState(rootDir) {
  const checks = []

  const checkEnvFile = (relPath, requiredKeys) => {
    const absPath = join(rootDir, relPath)
    if (!existsSync(absPath)) {
      checks.push({ area: relPath, status: 'missing', detail: 'File does not exist' })
      return
    }
    const env = parseEnvContent(readFileSync(absPath, 'utf8'))
    const missingKeys = []
    const placeholderKeys = []

    for (const key of requiredKeys) {
      const value = env[key]
      if (!value) {
        missingKeys.push(key)
      } else if (PLACEHOLDER_PATTERN.test(value)) {
        placeholderKeys.push(key)
      }
    }

    if (missingKeys.length > 0) {
      checks.push({
        area: relPath,
        status: 'missing',
        detail: `Missing keys: ${missingKeys.join(', ')}`,
      })
    } else if (placeholderKeys.length > 0) {
      checks.push({
        area: relPath,
        status: 'placeholder',
        detail: `Unfilled placeholders: ${placeholderKeys.join(', ')}`,
      })
    } else {
      checks.push({
        area: relPath,
        status: 'ok',
        detail: `${requiredKeys.length} required keys configured`,
      })
    }
  }

  checkEnvFile('apps/web/.env.local', [
    'VITE_API_URL',
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
  ])
  checkEnvFile('apps/api/.dev.vars', [
    'ENVIRONMENT',
    'SUPABASE_URL',
    'DATABASE_URL',
    'CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE',
  ])
  checkEnvFile('apps/api/.env.local', [
    'ENVIRONMENT',
    'SUPABASE_URL',
    'DATABASE_URL',
    'CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE',
  ])

  const wranglerRel = 'apps/api/wrangler.jsonc'
  const wranglerAbs = join(rootDir, wranglerRel)
  if (!existsSync(wranglerAbs)) {
    checks.push({ area: wranglerRel, status: 'missing', detail: 'File does not exist' })
  } else {
    const meta = extractWranglerConfigMeta(readFileSync(wranglerAbs, 'utf8'))
    if (!meta.hyperdriveId || PLACEHOLDER_PATTERN.test(meta.hyperdriveId)) {
      checks.push({
        area: `${wranglerRel} (HYPERDRIVE)`,
        status: 'placeholder',
        detail: 'Hyperdrive ID is still a placeholder',
      })
    } else {
      checks.push({
        area: `${wranglerRel} (HYPERDRIVE)`,
        status: 'ok',
        detail: `Hyperdrive ID configured (${meta.hyperdriveId.slice(0, 8)}...)`,
      })
    }
  }

  return checks
}

// ---------------------------------------------------------------------------
// Interactive Terminal & Tooling Helpers
// ---------------------------------------------------------------------------

function writeEnvFile(absPath, updates, headerComment) {
  mkdirSync(dirname(absPath), { recursive: true })
  const existing = existsSync(absPath) ? readFileSync(absPath, 'utf8') : ''
  const next = mergeEnvContent(existing, updates, headerComment)
  writeFileSync(absPath, next, 'utf8')
}

function createRl() {
  return readline.createInterface({ input: process.stdin, output: process.stdout })
}

function promptText(rl, question, defaultValue = '') {
  const suffix = defaultValue ? ` ${C.dim}(${defaultValue})${C.reset}` : ''
  return new Promise((resolveAnswer) => {
    rl.question(`${question}${suffix}: `, (answer) => {
      resolveAnswer(answer.trim() || defaultValue)
    })
  })
}

function promptConfirm(rl, question, defaultYes = true) {
  const hint = defaultYes ? 'Y/n' : 'y/N'
  return new Promise((resolveAnswer) => {
    rl.question(`${question} ${C.dim}(${hint})${C.reset}: `, (answer) => {
      const normalized = answer.trim().toLowerCase()
      if (!normalized) return resolveAnswer(defaultYes)
      resolveAnswer(normalized === 'y' || normalized === 'yes')
    })
  })
}

function promptSecret(question) {
  return new Promise((resolveAnswer) => {
    if (!process.stdin.isTTY) {
      const rl = createRl()
      rl.question(`${question}: `, (answer) => {
        rl.close()
        resolveAnswer(answer.trim())
      })
      return
    }

    process.stdout.write(`${question}: `)
    const stdin = process.stdin
    const wasRaw = stdin.isRaw
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')

    let value = ''
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(Boolean(wasRaw))
          stdin.pause()
          stdin.removeListener('data', onData)
          process.stdout.write('\n')
          resolveAnswer(value.trim())
          return
        }
        if (ch === '\u0003') {
          stdin.setRawMode(Boolean(wasRaw))
          process.stdout.write('\n')
          process.exit(130)
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1)
            process.stdout.write('\b \b')
          }
          continue
        }
        value += ch
        process.stdout.write('*')
      }
    }
    stdin.on('data', onData)
  })
}

function resolveWranglerRunner(rootDir) {
  const localBins = [
    join(rootDir, 'apps/api/node_modules/.bin/wrangler'),
    join(rootDir, 'node_modules/.bin/wrangler'),
  ]
  for (const bin of localBins) {
    if (existsSync(bin)) return { cmd: bin, prefixArgs: [] }
  }
  const bunCheck = spawnSync('bun', ['--version'], { encoding: 'utf8' })
  if (bunCheck.status === 0) return { cmd: 'bunx', prefixArgs: ['wrangler'] }
  return { cmd: 'npx', prefixArgs: ['--yes', 'wrangler'] }
}

function runWrangler(rootDir, args, { accountId = '', profile = '', input } = {}) {
  const { cmd, prefixArgs } = resolveWranglerRunner(rootDir)
  const finalArgs = [...prefixArgs]
  if (profile) finalArgs.push('--profile', profile)
  finalArgs.push(...args)

  const env = { ...process.env }
  if (accountId) env.CLOUDFLARE_ACCOUNT_ID = accountId

  return spawnSync(cmd, finalArgs, {
    cwd: rootDir,
    env,
    input,
    encoding: 'utf8',
  })
}

function runGh(rootDir, args, { input } = {}) {
  return spawnSync('gh', args, {
    cwd: rootDir,
    input,
    encoding: 'utf8',
  })
}

function printCheckTable(checks) {
  console.log(`\n${C.bold}Environment & Infra Readiness Check${C.reset}`)
  let allOk = true
  for (const item of checks) {
    const badge =
      item.status === 'ok'
        ? `${C.green}OK${C.reset}`
        : item.status === 'placeholder'
          ? `${C.yellow}PLACEHOLDER${C.reset}`
          : `${C.red}MISSING${C.reset}`
    if (item.status !== 'ok') allOk = false
    console.log(`  [${badge}] ${item.area} — ${C.dim}${item.detail}${C.reset}`)
  }
  console.log('')
  return allOk
}

// ---------------------------------------------------------------------------
// Command Handlers
// ---------------------------------------------------------------------------

async function runStagingSetup(rootDir) {
  console.log(
    `\n${C.bold}${C.cyan}=== Self-Service Staging Setup (Human-Only Gate #1) ===${C.reset}`,
  )
  console.log(
    `${C.dim}Runs locally in your terminal. Passwords & tokens are masked and never printed.${C.reset}\n`,
  )

  const rl = createRl()
  try {
    const modeChoice = await promptText(
      rl,
      'Select local dev mode [1 = Local + Remote Staging (recommended), 2 = Local + Docker]',
      '1',
    )

    if (modeChoice === '2') {
      const statusRes = spawnSync('supabase', ['status', '-o', 'env'], {
        cwd: rootDir,
        encoding: 'utf8',
      })
      const parsed =
        statusRes.status === 0
          ? parseSupabaseStatusOutput(statusRes.stdout)
          : {
              apiUrl: 'http://127.0.0.1:3762',
              dbUrl: 'postgresql://postgres:postgres@127.0.0.1:3763/postgres',
              publishableKey: '',
            }

      const apiUrl = await promptText(rl, 'Local Supabase API URL', parsed.apiUrl)
      const dbUrl = await promptText(rl, 'Local Supabase DB URL', parsed.dbUrl)
      const pubKey = await promptText(
        rl,
        'Local Supabase Publishable Key (from `supabase status`)',
        parsed.publishableKey,
      )

      writeEnvFile(
        join(rootDir, 'apps/web/.env.local'),
        {
          VITE_API_URL: 'http://localhost:3761',
          VITE_SUPABASE_URL: apiUrl,
          VITE_SUPABASE_PUBLISHABLE_KEY: pubKey,
        },
        'Generated by scripts/setup-infra.mjs (Local + Docker)',
      )
      for (const apiEnvRel of ['apps/api/.dev.vars', 'apps/api/.env.local']) {
        writeEnvFile(
          join(rootDir, apiEnvRel),
          {
            ENVIRONMENT: 'development',
            SUPABASE_URL: apiUrl,
            DATABASE_URL: dbUrl,
            CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: dbUrl,
            WEB_ORIGIN: 'http://localhost:3760,http://127.0.0.1:3760',
          },
          'Generated by scripts/setup-infra.mjs (Local + Docker)',
        )
      }
      console.log(`\n${C.green}Local Docker env files updated.${C.reset}`)
      printCheckTable(inspectSetupState(rootDir))
      return
    }

    // Mode 1: Local + Remote Staging
    const existingWebEnv = existsSync(join(rootDir, 'apps/web/.env.local'))
      ? parseEnvContent(readFileSync(join(rootDir, 'apps/web/.env.local'), 'utf8'))
      : {}
    const existingApiExample = existsSync(join(rootDir, 'apps/api/.env.example'))
      ? parseEnvContent(readFileSync(join(rootDir, 'apps/api/.env.example'), 'utf8'))
      : {}

    const defaultSupaUrl =
      existingWebEnv.VITE_SUPABASE_URL &&
      !PLACEHOLDER_PATTERN.test(existingWebEnv.VITE_SUPABASE_URL)
        ? existingWebEnv.VITE_SUPABASE_URL
        : existingApiExample.SUPABASE_URL &&
            !PLACEHOLDER_PATTERN.test(existingApiExample.SUPABASE_URL)
          ? existingApiExample.SUPABASE_URL
          : ''

    const supabaseUrl = await promptText(
      rl,
      'Supabase Staging Project URL (https://<ref>.supabase.co)',
      defaultSupaUrl,
    )
    const defaultPubKey =
      existingWebEnv.VITE_SUPABASE_PUBLISHABLE_KEY &&
      !PLACEHOLDER_PATTERN.test(existingWebEnv.VITE_SUPABASE_PUBLISHABLE_KEY)
        ? existingWebEnv.VITE_SUPABASE_PUBLISHABLE_KEY
        : ''
    const publishableKey = await promptText(
      rl,
      'Supabase Staging Publishable Key (sb_publishable_...)',
      defaultPubKey,
    )

    console.log(
      `\n${C.dim}Tip: In Supabase Dashboard -> Connect -> Session pooler (:5432), copy the full URI (you can keep [YOUR-PASSWORD] as-is; the password prompt below will auto URL-encode it).${C.reset}`,
    )
    const rawPoolerUri = await promptText(rl, 'Supabase Staging Session Pooler URI (:5432)')
    rl.pause()
    const dbPassword = await promptSecret(
      'Supabase Staging DB Password (masked; leave empty if already embedded in URI)',
    )
    rl.resume()

    const { uri: dbUri, portWarning } = buildPostgresPoolerUri({
      rawUri: rawPoolerUri,
      password: dbPassword,
    })
    if (portWarning) {
      console.log(`${C.yellow}Warning:${C.reset} ${portWarning}`)
    }

    writeEnvFile(
      join(rootDir, 'apps/web/.env.local'),
      {
        VITE_API_URL: 'http://localhost:3761',
        VITE_SUPABASE_URL: supabaseUrl,
        VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      },
      'Generated by scripts/setup-infra.mjs (Local + Remote Staging)',
    )

    for (const apiEnvRel of ['apps/api/.dev.vars', 'apps/api/.env.local']) {
      writeEnvFile(
        join(rootDir, apiEnvRel),
        {
          ENVIRONMENT: 'staging',
          SUPABASE_URL: supabaseUrl,
          DATABASE_URL: dbUri,
          CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: dbUri,
          WEB_ORIGIN: 'http://localhost:3760,http://127.0.0.1:3760',
        },
        'Generated by scripts/setup-infra.mjs (Local + Remote Staging)',
      )
    }
    console.log(
      `${C.green}Updated apps/web/.env.local, apps/api/.dev.vars, and apps/api/.env.local.${C.reset}`,
    )

    // Cloudflare Hyperdrive & R2
    const wranglerPath = join(rootDir, 'apps/api/wrangler.jsonc')
    const wranglerContent = readFileSync(wranglerPath, 'utf8')
    const meta = extractWranglerConfigMeta(wranglerContent)
    const defaultHyperdriveName = meta.workerName.replace(/-api$/, '-db')

    const setupHyperdrive = await promptConfirm(
      rl,
      `\nConfigure Cloudflare Hyperdrive (${defaultHyperdriveName}) and update apps/api/wrangler.jsonc now?`,
      true,
    )

    let accountId = process.env.CLOUDFLARE_ACCOUNT_ID || ''
    let wranglerProfile = ''

    if (setupHyperdrive) {
      accountId = await promptText(
        rl,
        'Cloudflare Account ID (leave blank to use default wrangler account)',
        accountId,
      )
      wranglerProfile = await promptText(
        rl,
        'Wrangler --profile name (optional, leave blank if unused)',
        '',
      )
      const configName = await promptText(
        rl,
        'Hyperdrive configuration name',
        defaultHyperdriveName,
      )

      console.log(`${C.dim}Checking existing Hyperdrive configurations...${C.reset}`)
      const listRes = runWrangler(rootDir, ['hyperdrive', 'list'], {
        accountId,
        profile: wranglerProfile,
      })

      let hyperdriveId =
        listRes.status === 0 ? findExistingHyperdriveId(listRes.stdout, configName) : null

      if (hyperdriveId) {
        console.log(
          `${C.green}Found existing Hyperdrive config "${configName}" (${hyperdriveId.slice(0, 8)}...). Reusing it.${C.reset}`,
        )
      } else {
        console.log(`${C.dim}Creating Hyperdrive configuration "${configName}"...${C.reset}`)
        const createRes = runWrangler(
          rootDir,
          ['hyperdrive', 'create', configName, `--connection-string=${dbUri}`],
          { accountId, profile: wranglerProfile },
        )
        if (createRes.status !== 0) {
          console.error(
            `${C.red}Failed to create Hyperdrive configuration.${C.reset}\n${createRes.stderr || createRes.stdout}`,
          )
        } else {
          hyperdriveId = extractHyperdriveId(`${createRes.stdout}\n${createRes.stderr}`)
        }
      }

      if (hyperdriveId) {
        const updatedWrangler = patchWranglerHyperdriveId(wranglerContent, hyperdriveId)
        writeFileSync(wranglerPath, updatedWrangler, 'utf8')
        console.log(
          `${C.green}Updated apps/api/wrangler.jsonc with Hyperdrive ID ${hyperdriveId.slice(0, 8)}...${C.reset}`,
        )
      } else {
        console.log(
          `${C.yellow}Could not auto-detect Hyperdrive ID. You can paste it manually into apps/api/wrangler.jsonc.${C.reset}`,
        )
      }
    }

    if (meta.buckets.length > 0) {
      const setupR2 = await promptConfirm(
        rl,
        `Ensure Cloudflare R2 bucket(s) exist (${meta.buckets.join(', ')})?`,
        false,
      )
      if (setupR2) {
        if (!accountId) {
          accountId = await promptText(
            rl,
            'Cloudflare Account ID (leave blank for default)',
            process.env.CLOUDFLARE_ACCOUNT_ID || '',
          )
        }
        for (const bucket of meta.buckets) {
          const r2Res = runWrangler(rootDir, ['r2', 'bucket', 'create', bucket], {
            accountId,
            profile: wranglerProfile,
          })
          if (r2Res.status === 0) {
            console.log(`${C.green}Created R2 bucket: ${bucket}${C.reset}`)
          } else if (/already exists/i.test(`${r2Res.stdout}${r2Res.stderr}`)) {
            console.log(`${C.green}R2 bucket already exists: ${bucket}${C.reset}`)
          } else {
            console.log(
              `${C.yellow}R2 bucket "${bucket}" warning:${C.reset} ${(r2Res.stderr || r2Res.stdout).trim()}`,
            )
          }
        }
      }
    }

    const ok = printCheckTable(inspectSetupState(rootDir))
    if (ok) {
      console.log(
        `${C.green}${C.bold}Staging setup complete.${C.reset} You can now reply "done" to the agent or run your dev server.\n`,
      )
    } else {
      console.log(
        `${C.yellow}Some items still need attention above before starting staging verification.${C.reset}\n`,
      )
    }
  } finally {
    rl.close()
  }
}

async function runProdSetup(rootDir) {
  console.log(
    `\n${C.bold}${C.cyan}=== Self-Service Production Setup (Human-Only Gate #2) ===${C.reset}`,
  )
  console.log(
    `${C.dim}Pushes Cloudflare Worker secrets and GitHub Actions secrets via stdin (never printed or logged).${C.reset}\n`,
  )

  const rl = createRl()
  try {
    const prodSupabaseUrl = await promptText(
      rl,
      'Production Supabase URL (https://<prod-ref>.supabase.co)',
    )
    const prodPublishableKey = await promptText(
      rl,
      'Production Supabase Publishable Key (sb_publishable_...)',
    )
    const rawProdPoolerUri = await promptText(rl, 'Production Supabase Session Pooler URI (:5432)')
    rl.pause()
    const prodDbPassword = await promptSecret(
      'Production Supabase DB Password (masked; leave empty if already embedded in URI)',
    )
    rl.resume()

    const { uri: prodDbUri, portWarning } = buildPostgresPoolerUri({
      rawUri: rawProdPoolerUri,
      password: prodDbPassword,
    })
    if (portWarning) {
      console.log(`${C.yellow}Warning:${C.reset} ${portWarning}`)
    }

    const accountId = await promptText(
      rl,
      'Cloudflare Account ID',
      process.env.CLOUDFLARE_ACCOUNT_ID || '',
    )
    const wranglerProfile = await promptText(
      rl,
      'Wrangler --profile name (optional, leave blank if unused)',
      '',
    )

    // 1. Cloudflare Worker runtime secrets
    const pushWorkerSecrets = await promptConfirm(
      rl,
      '\nPush SUPABASE_URL and DATABASE_URL to Cloudflare API Worker runtime secrets?',
      true,
    )
    if (pushWorkerSecrets) {
      const secretsToPush = [
        ['SUPABASE_URL', prodSupabaseUrl],
        ['DATABASE_URL', prodDbUri],
      ]
      for (const [name, value] of secretsToPush) {
        const res = runWrangler(rootDir, ['secret', 'put', name, '--cwd', 'apps/api'], {
          accountId,
          profile: wranglerProfile,
          input: `${value}\n`,
        })
        if (res.status === 0) {
          console.log(`${C.green}Set Worker secret: ${name}${C.reset}`)
        } else {
          console.error(
            `${C.red}Failed to set Worker secret ${name}:${C.reset} ${(res.stderr || res.stdout).trim()}`,
          )
        }
      }
    }

    // 2. GitHub Actions Repository Secrets
    const ghAuth = runGh(rootDir, ['auth', 'status'])
    if (ghAuth.status !== 0) {
      console.log(
        `\n${C.yellow}GitHub CLI (gh) is not authenticated.${C.reset} Run \`gh auth login\` then re-run \`setup:prod\`, or set GitHub Actions secrets manually.`,
      )
      return
    }

    const pushGhSecrets = await promptConfirm(
      rl,
      '\nPush Production Repository Secrets to GitHub Actions via `gh secret set`?',
      true,
    )
    if (pushGhSecrets) {
      rl.pause()
      const cfApiToken = await promptSecret(
        'CLOUDFLARE_API_TOKEN (masked; leave empty to skip updating token)',
      )
      rl.resume()

      const ghSecrets = [
        ['CLOUDFLARE_ACCOUNT_ID', accountId],
        ['PROD_SUPABASE_URL', prodSupabaseUrl],
        ['PROD_SUPABASE_PUBLISHABLE_KEY', prodPublishableKey],
        ['PROD_DATABASE_URL', prodDbUri],
      ]
      if (cfApiToken) ghSecrets.unshift(['CLOUDFLARE_API_TOKEN', cfApiToken])

      for (const [name, value] of ghSecrets) {
        if (!value) continue
        const res = runGh(rootDir, ['secret', 'set', name], { input: value })
        if (res.status === 0) {
          console.log(`${C.green}Set GitHub Secret: ${name}${C.reset}`)
        } else {
          console.error(
            `${C.red}Failed to set GitHub Secret ${name}:${C.reset} ${(res.stderr || res.stdout).trim()}`,
          )
        }
      }

      const pushPreview = await promptConfirm(
        rl,
        'Also push Staging/Preview GitHub Secret & Variable from local apps/web/.env.local?',
        false,
      )
      if (pushPreview && existsSync(join(rootDir, 'apps/web/.env.local'))) {
        const webEnv = parseEnvContent(readFileSync(join(rootDir, 'apps/web/.env.local'), 'utf8'))
        if (webEnv.VITE_SUPABASE_PUBLISHABLE_KEY) {
          const r1 = runGh(rootDir, ['secret', 'set', 'PREVIEW_SUPABASE_PUBLISHABLE_KEY'], {
            input: webEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
          })
          if (r1.status === 0) {
            console.log(`${C.green}Set GitHub Secret: PREVIEW_SUPABASE_PUBLISHABLE_KEY${C.reset}`)
          }
        }
        if (webEnv.VITE_SUPABASE_URL) {
          const r2 = runGh(rootDir, [
            'variable',
            'set',
            'PREVIEW_VITE_SUPABASE_URL',
            '--body',
            webEnv.VITE_SUPABASE_URL,
          ])
          if (r2.status === 0) {
            console.log(`${C.green}Set GitHub Variable: PREVIEW_VITE_SUPABASE_URL${C.reset}`)
          }
        }
      }
    }

    console.log(
      `\n${C.green}${C.bold}Production secrets setup finished.${C.reset} Remember to verify the initial production owner user in Supabase Auth Dashboard.\n`,
    )
  } finally {
    rl.close()
  }
}

async function main() {
  const rootDir = resolve(process.cwd())
  const command = (process.argv[2] || 'check').toLowerCase()

  if (command === 'staging') {
    await runStagingSetup(rootDir)
    return
  }
  if (command === 'prod' || command === 'production') {
    await runProdSetup(rootDir)
    return
  }
  if (command === 'check') {
    const ok = printCheckTable(inspectSetupState(rootDir))
    process.exitCode = ok ? 0 : 1
    return
  }

  console.log('Usage: node scripts/setup-infra.mjs <staging|prod|check>')
  process.exitCode = 1
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href

if (isDirectRun) {
  main().catch((err) => {
    console.error(
      `${C.red}Setup failed:${C.reset} ${err instanceof Error ? err.message : String(err)}`,
    )
    process.exit(1)
  })
}

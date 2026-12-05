#!/usr/bin/env node

import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_MANIFEST_URL =
  'https://raw.githubusercontent.com/KangAbbad/fullstack-mvp/main/plugin-cursor/.cursor-plugin/plugin.json'
const DEFAULT_SUCCESS_TTL_MS = 86_400_000
const MAX_FAILURE_TTL_MS = 3_600_000
const DEFAULT_TIMEOUT_MS = 1500
const KIT_NAME = 'fullstack-mvp-kit-cursor'

function parseSemver(raw) {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(/^v/i, '')
  const match = trimmed.match(
    /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/,
  )
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
  }
}

function compareSemver(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return null

  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1

  const aPre = pa.prerelease
  const bPre = pb.prerelease
  if (aPre.length === 0 && bPre.length === 0) return 0
  if (aPre.length === 0) return 1
  if (bPre.length === 0) return -1

  const len = Math.max(aPre.length, bPre.length)
  for (let i = 0; i < len; i += 1) {
    const ai = aPre[i]
    const bi = bPre[i]
    if (ai === undefined) return -1
    if (bi === undefined) return 1
    if (ai === bi) continue

    const aNum = /^\d+$/.test(ai)
    const bNum = /^\d+$/.test(bi)
    if (aNum && bNum) {
      const na = Number(ai)
      const nb = Number(bi)
      return na < nb ? -1 : 1
    }
    if (aNum !== bNum) {
      return aNum ? -1 : 1
    }
    return ai < bi ? -1 : 1
  }

  return 0
}

function resolveKitRoot() {
  if (process.env.CURSOR_PLUGIN_ROOT) {
    return resolve(process.env.CURSOR_PLUGIN_ROOT)
  }
  if (process.env.PLUGIN_ROOT) {
    return resolve(process.env.PLUGIN_ROOT)
  }
  return resolve(dirname(fileURLToPath(import.meta.url)), '..')
}

function readLocalVersion(kitRoot) {
  const manifestPath = join(kitRoot, '.cursor-plugin', 'plugin.json')
  try {
    if (!existsSync(manifestPath)) return ''
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const version = typeof manifest?.version === 'string' ? manifest.version.trim() : ''
    return parseSemver(version) ? version : ''
  } catch {
    return ''
  }
}

function isSymlinkInstall(kitRoot) {
  if (process.env.FULLSTACK_MVP_UPDATE_CHECK_ALLOW_SYMLINK === '1') {
    return false
  }

  for (const envKey of ['CURSOR_PLUGIN_ROOT', 'PLUGIN_ROOT']) {
    try {
      const value = process.env[envKey]
      if (value && lstatSync(value).isSymbolicLink()) {
        return true
      }
    } catch {
      // Ignore stat errors
    }
  }

  try {
    const localInstallPath = join(homedir(), '.cursor', 'plugins', 'local', KIT_NAME)
    if (lstatSync(localInstallPath).isSymbolicLink()) {
      if (realpathSync(localInstallPath) === realpathSync(kitRoot)) {
        return true
      }
    }
  } catch {
    // Ignore missing local install path
  }

  return false
}

function resolveCachePath() {
  if (process.env.FULLSTACK_MVP_UPDATE_CACHE_FILE) {
    return process.env.FULLSTACK_MVP_UPDATE_CACHE_FILE
  }
  if (process.env.CURSOR_PLUGIN_DATA) {
    return join(process.env.CURSOR_PLUGIN_DATA, 'update-check.json')
  }
  if (process.env.PLUGIN_DATA) {
    return join(process.env.PLUGIN_DATA, 'update-check.json')
  }
  return join(homedir(), '.cache', KIT_NAME, 'update-check.json')
}

function readCache(cachePath) {
  try {
    if (!existsSync(cachePath)) return null
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8'))
    if (parsed && typeof parsed === 'object') return parsed
  } catch {
    // Ignore malformed cache
  }
  return null
}

function writeCache(cachePath, data) {
  try {
    mkdirSync(dirname(cachePath), { recursive: true })
    writeFileSync(cachePath, JSON.stringify(data, null, 2), 'utf8')
  } catch {
    // Ignore cache write errors
  }
}

async function fetchLatestVersion(manifestUrl, timeoutMs) {
  const res = await fetch(manifestUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  const manifest = await res.json()
  const version = typeof manifest?.version === 'string' ? manifest.version.trim() : ''
  if (!parseSemver(version)) {
    throw new Error('Invalid version in remote manifest')
  }
  return version
}

function emit(result) {
  console.log(JSON.stringify(result ?? {}))
}

async function main() {
  if (
    process.env.FULLSTACK_MVP_NO_UPDATE_CHECK === '1' ||
    process.env.CI === 'true' ||
    process.env.CI === '1'
  ) {
    emit({})
    return
  }

  const kitRoot = resolveKitRoot()
  if (isSymlinkInstall(kitRoot)) {
    emit({})
    return
  }

  const installedVersion = readLocalVersion(kitRoot)
  if (!installedVersion) {
    emit({})
    return
  }

  const parsedTtl = Number(process.env.FULLSTACK_MVP_UPDATE_CHECK_TTL_MS)
  const successTtl =
    process.env.FULLSTACK_MVP_UPDATE_CHECK_TTL_MS !== undefined &&
    Number.isFinite(parsedTtl) &&
    parsedTtl >= 0
      ? parsedTtl
      : DEFAULT_SUCCESS_TTL_MS
  const failureTtl = Math.min(successTtl, MAX_FAILURE_TTL_MS)

  const parsedTimeout = Number(process.env.FULLSTACK_MVP_UPDATE_CHECK_TIMEOUT_MS)
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : DEFAULT_TIMEOUT_MS

  const cachePath = resolveCachePath()
  const cache = readCache(cachePath)
  const now = Date.now()

  let latestVersion = typeof cache?.latestVersion === 'string' ? cache.latestVersion : null
  let useCache = false

  if (cache && typeof cache.checkedAt === 'number') {
    const age = now - cache.checkedAt
    if (age >= 0) {
      if (cache.ok === true && age < successTtl) {
        useCache = true
      } else if (cache.ok === false && age < failureTtl) {
        useCache = true
      }
    }
  }

  if (!useCache) {
    const manifestUrl =
      process.env.FULLSTACK_MVP_CURSOR_UPDATE_MANIFEST_URL ||
      process.env.FULLSTACK_MVP_UPDATE_MANIFEST_URL ||
      DEFAULT_MANIFEST_URL
    try {
      latestVersion = await fetchLatestVersion(manifestUrl, timeoutMs)
      writeCache(cachePath, { checkedAt: now, latestVersion, ok: true })
    } catch {
      writeCache(cachePath, {
        checkedAt: now,
        latestVersion: latestVersion ?? null,
        ok: false,
      })
    }
  }

  if (latestVersion && compareSemver(installedVersion, latestVersion) === -1) {
    emit({
      additional_context: `Plugin update available: ${KIT_NAME} v${installedVersion} -> v${latestVersion}. Mention this briefly once at the start of your reply with the update command \`bunx github:KangAbbad/fullstack-mvp update-plugin --target cursor\`. Do not run the update automatically unless the user asks.`,
    })
    return
  }

  emit({})
}

try {
  await main()
} catch {
  emit({})
}

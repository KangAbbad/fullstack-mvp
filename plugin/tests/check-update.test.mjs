import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'

const PLUGIN_ROOT = resolve(import.meta.dirname, '..')
const CHECK_SCRIPT = join(PLUGIN_ROOT, 'hooks', 'check-update.mjs')
const INSTALLED_VERSION = JSON.parse(readFileSync(join(PLUGIN_ROOT, 'plugin.json'), 'utf8')).version

const tempDirs = []
function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

describe('hooks/check-update.mjs', () => {
  let server
  let baseUrl = ''
  let remoteStatus = 200
  let remoteBody = ''
  let requestCount = 0

  before(async () => {
    server = createServer((req, res) => {
      requestCount += 1
      res.statusCode = remoteStatus
      res.setHeader('Content-Type', 'application/json')
      res.end(remoteBody)
    })
    await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
    const addr = server.address()
    baseUrl = `http://127.0.0.1:${addr.port}/plugin.json`
  })

  after(async () => {
    await new Promise((resolveClose) => server.close(resolveClose))
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  async function runCheck(extraEnv = {}) {
    const tempHome = makeTempDir('fmk-check-home-')
    const cacheFile = join(tempHome, 'cache', 'update-check.json')
    const env = {
      ...process.env,
      HOME: tempHome,
      CI: '',
      PLUGIN_ROOT: '',
      FULLSTACK_MVP_NO_UPDATE_CHECK: '',
      FULLSTACK_MVP_UPDATE_CHECK_ALLOW_SYMLINK: '',
      FULLSTACK_MVP_UPDATE_MANIFEST_URL: baseUrl,
      FULLSTACK_MVP_UPDATE_CACHE_FILE: cacheFile,
      FULLSTACK_MVP_UPDATE_CHECK_TTL_MS: '86400000',
      FULLSTACK_MVP_UPDATE_CHECK_TIMEOUT_MS: '1500',
      ...extraEnv,
    }
    const res = await new Promise((resolveSpawn, rejectSpawn) => {
      const child = spawn(process.execPath, [CHECK_SCRIPT], { env })
      let stdout = ''
      let stderr = ''
      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString('utf8')
      })
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString('utf8')
      })
      child.on('error', rejectSpawn)
      child.on('close', (status) => {
        resolveSpawn({ status, stdout, stderr })
      })
    })
    return { res, cacheFile: env.FULLSTACK_MVP_UPDATE_CACHE_FILE }
  }

  it('emits valid injectSteps JSON when a newer version is available and caches the result', async () => {
    remoteStatus = 200
    remoteBody = JSON.stringify({ version: '9.9.9' })
    requestCount = 0

    const sharedCache = join(makeTempDir('fmk-cache-'), 'update-check.json')
    const { res } = await runCheck({ FULLSTACK_MVP_UPDATE_CACHE_FILE: sharedCache })
    assert.equal(res.status, 0, res.stderr)
    assert.equal(requestCount, 1)

    const output = JSON.parse(res.stdout.trim())
    assert.ok(Array.isArray(output.injectSteps) && output.injectSteps.length === 1)
    const msg = output.injectSteps[0].systemMessage?.systemMessage ?? ''
    assert.match(
      msg,
      new RegExp(`v${INSTALLED_VERSION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} -> v9\\.9\\.9`),
    )
    assert.match(
      msg,
      /agy plugin uninstall fullstack-mvp-kit && agy plugin install https:\/\/github\.com\/KangAbbad\/fullstack-mvp-kit\/tree\/main\/plugin/,
    )
    assert.doesNotMatch(msg, /update-plugin/)
    assert.doesNotMatch(msg, /KangAbbad\/fullstack-mvp(?:\/|["'\s`]|$)/)
    assert.ok(existsSync(sharedCache), 'cache file should be written')

    // Second run within TTL should use cache with 0 network requests
    const { res: cachedRes } = await runCheck({ FULLSTACK_MVP_UPDATE_CACHE_FILE: sharedCache })
    assert.equal(cachedRes.status, 0)
    assert.equal(requestCount, 1, 'cached run must not hit network')
    const cachedOutput = JSON.parse(cachedRes.stdout.trim())
    assert.equal(cachedOutput.injectSteps.length, 1)
  })

  it('handles prerelease vs stable SemVer ordering correctly', async () => {
    remoteStatus = 200
    const baseSemver = INSTALLED_VERSION.match(/^(\d+\.\d+\.\d+)/)?.[1]
    assert.ok(baseSemver, `expected valid SemVer in ${INSTALLED_VERSION}`)

    if (INSTALLED_VERSION.includes('-')) {
      // Prerelease (e.g. 0.1.14-beta.2) -> matching stable (0.1.14) is newer
      remoteBody = JSON.stringify({ version: baseSemver })
      const { res: stableRes } = await runCheck()
      assert.equal(stableRes.status, 0)
      assert.ok(
        stableRes.stdout.trim().length > 0,
        `${baseSemver} should be newer than ${INSTALLED_VERSION}`,
      )
    } else {
      // Stable (e.g. 1.0.0) -> matching prerelease (1.0.0-beta.1) is older
      remoteBody = JSON.stringify({ version: `${baseSemver}-beta.1` })
      const { res: preOlderRes } = await runCheck()
      assert.equal(preOlderRes.status, 0)
      assert.equal(
        preOlderRes.stdout.trim(),
        '',
        `${baseSemver}-beta.1 should be older than ${INSTALLED_VERSION}`,
      )
    }

    // 99.0.0-beta.1 -> newer than any 0.x / 1.x version
    remoteBody = JSON.stringify({ version: '99.0.0-beta.1' })
    const { res: preRes } = await runCheck()
    assert.equal(preRes.status, 0)
    assert.ok(preRes.stdout.trim().length > 0)
  })

  it('outputs nothing when remote version is equal or older', async () => {
    remoteStatus = 200
    remoteBody = JSON.stringify({ version: INSTALLED_VERSION })
    const { res: equalRes } = await runCheck()
    assert.equal(equalRes.status, 0)
    assert.equal(equalRes.stdout.trim(), '')

    remoteBody = JSON.stringify({ version: '0.0.1' })
    const { res: olderRes } = await runCheck()
    assert.equal(olderRes.status, 0)
    assert.equal(olderRes.stdout.trim(), '')
  })

  it('skips network and exits silently when FULLSTACK_MVP_NO_UPDATE_CHECK=1 or CI=true', async () => {
    remoteStatus = 200
    remoteBody = JSON.stringify({ version: '9.9.9' })
    requestCount = 0

    const { res: optOutRes } = await runCheck({ FULLSTACK_MVP_NO_UPDATE_CHECK: '1' })
    assert.equal(optOutRes.status, 0)
    assert.equal(optOutRes.stdout.trim(), '')
    assert.equal(requestCount, 0)

    const { res: ciRes } = await runCheck({ CI: 'true' })
    assert.equal(ciRes.status, 0)
    assert.equal(ciRes.stdout.trim(), '')
    assert.equal(requestCount, 0)
  })

  it('skips network and exits silently for symlinked PLUGIN_ROOT installs', async () => {
    remoteStatus = 200
    remoteBody = JSON.stringify({ version: '9.9.9' })
    requestCount = 0

    const linkDir = join(makeTempDir('fmk-symlink-'), 'fullstack-mvp-kit')
    symlinkSync(PLUGIN_ROOT, linkDir)

    const { res } = await runCheck({ PLUGIN_ROOT: linkDir })
    assert.equal(res.status, 0)
    assert.equal(res.stdout.trim(), '')
    assert.equal(requestCount, 0)
  })

  it('fails silently on HTTP errors or unreachable endpoints', async () => {
    remoteStatus = 500
    remoteBody = 'Internal Server Error'
    const { res: httpErrRes } = await runCheck()
    assert.equal(httpErrRes.status, 0)
    assert.equal(httpErrRes.stdout.trim(), '')

    const { res: unreachableRes } = await runCheck({
      FULLSTACK_MVP_UPDATE_MANIFEST_URL: 'http://127.0.0.1:1/plugin.json',
      FULLSTACK_MVP_UPDATE_CHECK_TIMEOUT_MS: '200',
    })
    assert.equal(unreachableRes.status, 0)
    assert.equal(unreachableRes.stdout.trim(), '')
  })

  it('points DEFAULT_MANIFEST_URL to KangAbbad/fullstack-mvp-kit', () => {
    const source = readFileSync(CHECK_SCRIPT, 'utf8')
    assert.match(
      source,
      /DEFAULT_MANIFEST_URL\s*=\s*['"]https:\/\/raw\.githubusercontent\.com\/KangAbbad\/fullstack-mvp-kit\/main\/plugin\/plugin\.json['"]/,
    )
    assert.doesNotMatch(source, /KangAbbad\/fullstack-mvp(?:\/|["'\s`]|$)/)
    assert.doesNotMatch(source, /update-plugin/)
  })
})

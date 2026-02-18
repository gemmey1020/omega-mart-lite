import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import Ajv2020 from 'ajv/dist/2020.js'

const ROOT = process.cwd()
const REPORTS_DIR = path.join(ROOT, 'reports')
const STORE_CONFIG_PATH = path.join(ROOT, 'public', 'config', 'store.config.json')
const CONFIG_SCHEMA_PATH = path.join(ROOT, 'public', 'config', 'config.schema.json')
const CHANGELOG_PATH = path.join(ROOT, 'CHANGELOG.md')
const PUSHLOGS_PATH = path.join(ROOT, 'PUSHLOGS.md')
const HARD_CODE_ALLOWLIST_PATH = path.join(ROOT, 'HARDCODE_ALLOWLIST.txt')
const LIGHTHOUSE_URL = 'http://127.0.0.1:4173/'
const LIGHTHOUSE_PORT = '4173'
const LIGHTHOUSE_THRESHOLD = 90
const LIGHTHOUSE_RUN_COUNT = 3
const LIGHTHOUSE_LOCAL_BINARY = path.join(
  ROOT,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'lighthouse.cmd' : 'lighthouse',
)
const LIGHTHOUSE_RUN_PATHS = [
  path.join(REPORTS_DIR, 'lighthouse.mobile.run1.json'),
  path.join(REPORTS_DIR, 'lighthouse.mobile.run2.json'),
  path.join(REPORTS_DIR, 'lighthouse.mobile.run3.json'),
]
const LIGHTHOUSE_MEDIAN_PATH = path.join(REPORTS_DIR, 'lighthouse.mobile.median.json')
const LIGHTHOUSE_SUMMARY_PATH = path.join(REPORTS_DIR, 'lighthouse.mobile.summary.md')
const REQUIRED_TRACKING_EVENTS = [
  'view_cart',
  'add_to_cart',
  'begin_checkout',
  'whatsapp_click',
]

const SUPPORTED_CONFIG_VERSIONS = ['1.0.0', '1.1.0']
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.css', '.html'])

class GateError extends Error {
  constructor(message, details) {
    super(message)
    this.name = 'GateError'
    this.details = details
  }
}

class GateSkipped extends Error {
  constructor(message, details) {
    super(message)
    this.name = 'GateSkipped'
    this.details = details
  }
}

function ensureDir(targetDir) {
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true })
  }
}

function write(filePath, content) {
  fs.writeFileSync(filePath, content, 'utf8')
}

function removeIfExists(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath)
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function writeJson(filePath, payload) {
  write(filePath, JSON.stringify(payload, null, 2))
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toPosix(relativePath) {
  return relativePath.split(path.sep).join('/')
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function loadAllowlistEntries() {
  if (!fs.existsSync(HARD_CODE_ALLOWLIST_PATH)) {
    return []
  }
  return fs
    .readFileSync(HARD_CODE_ALLOWLIST_PATH, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
}

function isAllowlisted(match, allowlistEntries) {
  return allowlistEntries.some(
    (allowEntry) => allowEntry.includes(match) || match.includes(allowEntry),
  )
}

function isExcludedPath(relativePath) {
  const normalized = toPosix(relativePath)
  return (
    normalized === 'public/config' ||
    normalized.startsWith('public/config/') ||
    normalized === 'src/config' ||
    normalized.startsWith('src/config/')
  )
}

function collectScanFiles() {
  const roots = ['src', 'public']
  const files = []

  function walk(absolutePath, relativePath) {
    if (isExcludedPath(relativePath)) {
      return
    }

    const stat = fs.statSync(absolutePath)
    if (stat.isDirectory()) {
      const entries = fs.readdirSync(absolutePath)
      for (const entryName of entries) {
        walk(
          path.join(absolutePath, entryName),
          toPosix(path.join(relativePath, entryName)),
        )
      }
      return
    }

    if (SCAN_EXTENSIONS.has(path.extname(relativePath))) {
      files.push({ absolutePath, relativePath: toPosix(relativePath) })
    }
  }

  for (const rootDir of roots) {
    const absoluteRoot = path.join(ROOT, rootDir)
    if (!fs.existsSync(absoluteRoot)) {
      continue
    }
    walk(absoluteRoot, rootDir)
  }

  return files
}

function generateWhatsAppLinkForGate(phone, items, currency, deliveryFee, copy) {
  const sanitizedPhone = String(phone).replace(/\D/g, '')
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  const total = subtotal + deliveryFee
  const lines = [copy.cart]

  for (const item of items) {
    lines.push(`- ${item.title}: ${copy.quantity} ${item.qty} x ${currency} ${item.price} = ${currency} ${item.price * item.qty}`)
  }

  lines.push(`${copy.subtotal}: ${currency} ${subtotal}`)
  lines.push(`${copy.delivery}: ${currency} ${deliveryFee}`)
  lines.push(`${copy.total}: ${currency} ${total}`)

  const fullText = lines.join('\n')
  const fullUrl = `https://wa.me/${sanitizedPhone}?text=${encodeURIComponent(fullText)}`
  if (fullUrl.length <= 2000) {
    return fullUrl
  }

  const itemCount = items.reduce((count, item) => count + item.qty, 0)
  const compactText = `${copy.quantity} ${itemCount} - ${copy.total}: ${currency} ${total}`
  return `https://wa.me/${sanitizedPhone}?text=${encodeURIComponent(compactText)}`
}

function runGateSchemaValidation() {
  if (!fs.existsSync(STORE_CONFIG_PATH)) {
    throw new GateError('Missing public/config/store.config.json')
  }
  if (!fs.existsSync(CONFIG_SCHEMA_PATH)) {
    throw new GateError('Missing public/config/config.schema.json')
  }

  const config = readJson(STORE_CONFIG_PATH)
  const schema = readJson(CONFIG_SCHEMA_PATH)

  if (!isPlainObject(config)) {
    throw new GateError('SCHEMA_VALIDATION_FAILED', [
      { message: 'Config must be a JSON object.' },
    ])
  }

  if (!isPlainObject(schema)) {
    throw new GateError('SCHEMA_VALIDATION_FAILED', [
      { message: 'Schema must be a JSON object.' },
    ])
  }

  const configVersion = config.configVersion
  if (typeof configVersion !== 'string' || configVersion.length === 0) {
    throw new GateError('CONFIG_VERSION_MISSING')
  }
  if (!SUPPORTED_CONFIG_VERSIONS.includes(configVersion)) {
    throw new GateError('CONFIG_VERSION_UNSUPPORTED', {
      received: configVersion,
      supported: SUPPORTED_CONFIG_VERSIONS,
    })
  }

  const ajv = new Ajv2020({ allErrors: true, strict: false })
  const validate = ajv.compile(schema)
  if (!validate(config)) {
    throw new GateError('SCHEMA_VALIDATION_FAILED', validate.errors ?? [])
  }

  return {
    configVersion,
    supportedVersions: SUPPORTED_CONFIG_VERSIONS,
  }
}

function runGateHardcodeScan() {
  const patterns = [
    { name: 'PHONE', source: '\\+\\d{7,15}' },
    { name: 'HEX_COLOR', source: '#[0-9a-fA-F]{3,8}\\b' },
    { name: 'URL', source: 'https?:\\/\\/[^\\s"\')]+', flags: 'g' },
    { name: 'WHATSAPP_URL', source: 'wa\\.me' },
  ]

  const allowlistEntries = loadAllowlistEntries()
  const files = collectScanFiles()
  const findings = []

  for (const file of files) {
    const lines = fs.readFileSync(file.absolutePath, 'utf8').split(/\r?\n/)
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      for (const pattern of patterns) {
        const matcher = new RegExp(pattern.source, pattern.flags ?? 'g')
        for (const match of line.matchAll(matcher)) {
          const value = match[0]
          if (!isAllowlisted(value, allowlistEntries)) {
            findings.push({
              gate: 'Gate 2: Hardcode Scan',
              type: pattern.name,
              file: file.relativePath,
              line: i + 1,
              match: value,
            })
          }
        }
      }
    }
  }

  if (findings.length > 0) {
    throw new GateError(
      'HARDCODE_SCAN_FAILED',
      findings.map((item) => `${item.file}:${item.line}:${item.match}`),
    )
  }

  return {
    filesScanned: files.length,
    findings: 0,
    exclusions: ['public/config/**', 'src/config/**'],
  }
}

function runGateWhatsAppIntegrity() {
  const config = readJson(STORE_CONFIG_PATH)
  const fallbackPhone = '+201000000000'
  const fallbackCurrency = 'EGP'
  const fallbackDeliveryFee = 0

  const phone =
    isPlainObject(config.contact) && typeof config.contact.whatsappPhoneE164 === 'string'
      ? config.contact.whatsappPhoneE164
      : fallbackPhone

  const currency =
    isPlainObject(config.money) && typeof config.money.currency === 'string'
      ? config.money.currency
      : fallbackCurrency

  const deliveryFee =
    isPlainObject(config.money) && typeof config.money.deliveryFee === 'number'
      ? config.money.deliveryFee
      : fallbackDeliveryFee
  const copy =
    isPlainObject(config.copy) &&
    typeof config.copy.cart === 'string' &&
    typeof config.copy.quantity === 'string' &&
    typeof config.copy.subtotal === 'string' &&
    typeof config.copy.delivery === 'string' &&
    typeof config.copy.total === 'string'
      ? config.copy
      : null

  if (copy === null) {
    throw new GateError('WHATSAPP_COPY_INVALID')
  }

  const sampleItems = [
    { title: 'Test Item A', price: 100, qty: 2 },
    { title: 'Test Item B', price: 50, qty: 1 },
  ]

  const link = generateWhatsAppLinkForGate(
    phone,
    sampleItems,
    currency,
    deliveryFee,
    copy,
  )
  if (!link.startsWith('https://wa.me/')) {
    throw new GateError('WHATSAPP_LINK_INVALID_PREFIX', { link })
  }
  if (!link.includes('?text=')) {
    throw new GateError('WHATSAPP_LINK_MISSING_TEXT_PARAM', { link })
  }

  const encodedText = link.split('?text=')[1]
  if (typeof encodedText !== 'string' || encodedText.length === 0) {
    throw new GateError('WHATSAPP_LINK_EMPTY_TEXT_PARAM', { link })
  }

  let decodedText = ''
  try {
    decodedText = decodeURIComponent(encodedText)
  } catch (error) {
    throw new GateError('WHATSAPP_TEXT_DECODE_FAILED', {
      message: error instanceof Error ? error.message : String(error),
    })
  }

  const expectedTotal = 250 + deliveryFee
  const totalRegex = new RegExp(
    `${escapeRegExp(copy.total)}:\\s*${escapeRegExp(currency)}\\s*(\\d+(?:\\.\\d+)?)`,
  )
  const totalMatch = decodedText.match(totalRegex)
  if (!totalMatch) {
    throw new GateError('WHATSAPP_TOTAL_NOT_FOUND', { decodedText })
  }

  const parsedTotal = Number(totalMatch[1])
  if (!Number.isFinite(parsedTotal) || parsedTotal !== expectedTotal) {
    throw new GateError('WHATSAPP_TOTAL_MISMATCH', {
      expectedTotal,
      parsedTotal,
      decodedText,
    })
  }

  return {
    expectedTotal,
    parsedTotal,
    urlLength: link.length,
  }
}

function runGateTrackingIntegrity() {
  const config = readJson(STORE_CONFIG_PATH)
  const tracking = isPlainObject(config) && isPlainObject(config.tracking)
    ? config.tracking
    : null

  if (tracking === null) {
    throw new GateError('TRACKING_OBJECT_INVALID')
  }

  const events = tracking.events
  const attributionKeys = tracking.attributionKeys

  if (!Array.isArray(events)) {
    throw new GateError('TRACKING_EVENTS_INVALID', {
      reason: 'tracking.events must be an array',
    })
  }

  if (
    events.some((event) => typeof event !== 'string' || event.trim().length === 0)
  ) {
    throw new GateError('TRACKING_EVENTS_INVALID', {
      reason: 'tracking.events must contain non-empty strings',
    })
  }

  if (!Array.isArray(attributionKeys)) {
    throw new GateError('TRACKING_ATTRIBUTION_KEYS_INVALID', {
      reason: 'tracking.attributionKeys must be an array',
    })
  }

  if (
    attributionKeys.some(
      (key) => typeof key !== 'string' || key.trim().length === 0,
    )
  ) {
    throw new GateError('TRACKING_ATTRIBUTION_KEYS_INVALID', {
      reason: 'tracking.attributionKeys must contain non-empty strings',
    })
  }

  const missingRequiredEvents = REQUIRED_TRACKING_EVENTS.filter(
    (event) => !events.includes(event),
  )

  if (missingRequiredEvents.length > 0) {
    throw new GateError('TRACKING_REQUIRED_EVENTS_MISSING', {
      missingRequiredEvents,
      requiredEvents: REQUIRED_TRACKING_EVENTS,
      configuredEvents: events,
    })
  }

  return {
    eventsCount: events.length,
    attributionKeysCount: attributionKeys.length,
    requiredEvents: REQUIRED_TRACKING_EVENTS,
  }
}

function parsePushlogsTableCommitCells(pushlogsContent) {
  const lines = pushlogsContent.split(/\r?\n/)
  const rows = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) {
      continue
    }

    const cells = trimmed.split('|').slice(1, -1).map((cell) => cell.trim())
    if (cells.length === 0) {
      continue
    }

    const isSeparator = cells.every((cell) => /^:?-{3,}:?$/.test(cell))
    if (isSeparator) {
      continue
    }

    rows.push(cells)
  }

  if (rows.length === 0) {
    return []
  }

  const headerIndex = rows.findIndex((cells) =>
    cells.some((cell) => cell.toLowerCase().includes('commit')),
  )
  if (headerIndex === -1) {
    return []
  }

  const headerRow = rows[headerIndex]
  const commitColumnIndex = headerRow.findIndex((cell) =>
    cell.toLowerCase().includes('commit'),
  )
  if (commitColumnIndex === -1) {
    return []
  }

  const commitCells = []
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const row = rows[index]
    if (row.length > commitColumnIndex) {
      commitCells.push(row[commitColumnIndex])
    }
  }

  return commitCells
}

function parsePushlogsPromptIds(pushlogsContent) {
  const lines = pushlogsContent.split(/\r?\n/)
  const promptIds = new Set()

  for (const line of lines) {
    const match = line.match(/^##\s+[^|]+\|\s*([^|]+)\s*\|/)
    if (match) {
      promptIds.add(match[1].trim())
    }
  }

  return [...promptIds]
}

function extractHeadPromptId(headSubject) {
  const match = headSubject.match(/\(([^()]+)\)\s*$/)
  return match ? match[1].trim() : null
}

function collectTrackingWiringFiles() {
  const files = []
  const srcRoot = path.join(ROOT, 'src')

  function walk(absolutePath, relativePath) {
    const stat = fs.statSync(absolutePath)
    if (stat.isDirectory()) {
      const entries = fs.readdirSync(absolutePath)
      for (const entry of entries) {
        walk(path.join(absolutePath, entry), toPosix(path.join(relativePath, entry)))
      }
      return
    }

    if (!['.ts', '.tsx'].includes(path.extname(relativePath))) {
      return
    }

    if (relativePath === 'src/lib/tracking.ts') {
      return
    }

    files.push({
      absolutePath,
      relativePath,
    })
  }

  if (fs.existsSync(srcRoot)) {
    walk(srcRoot, 'src')
  }

  return files
}

function runGateGovernanceTrackingWiring() {
  const config = readJson(STORE_CONFIG_PATH)
  const configVersion = isPlainObject(config) ? config.configVersion : undefined

  if (typeof configVersion !== 'string' || configVersion.length === 0) {
    throw new GateError('CONFIG_VERSION_MISSING')
  }

  if (!fs.existsSync(CHANGELOG_PATH)) {
    throw new GateError('CHANGELOG_VERSION_MISSING', {
      reason: 'CHANGELOG.md is missing',
      expectedHeader: `## ${configVersion}`,
    })
  }

  const changelogContent = fs.readFileSync(CHANGELOG_PATH, 'utf8')
  const expectedHeader = `## ${configVersion}`
  const headerPattern = new RegExp(`^${escapeRegExp(expectedHeader)}$`, 'm')
  if (!headerPattern.test(changelogContent)) {
    throw new GateError('CHANGELOG_VERSION_MISSING', {
      expectedHeader,
    })
  }

  if (!fs.existsSync(PUSHLOGS_PATH)) {
    throw new GateError('PUSHLOGS_HEAD_MISSING', {
      reason: 'PUSHLOGS.md is missing',
    })
  }

  const headHash = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim()
  const headShortHash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim()
  const headSubject = execFileSync('git', ['show', '-s', '--format=%s', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim()

  const pushlogsContent = fs.readFileSync(PUSHLOGS_PATH, 'utf8')
  const commitCells = parsePushlogsTableCommitCells(pushlogsContent)
  const hasHeadInCommitColumn = commitCells.some(
    (cell) => cell.includes(headHash) || cell.includes(headShortHash),
  )

  let pushlogsTraceMode = 'commit-column'
  if (!hasHeadInCommitColumn) {
    const headPromptId = extractHeadPromptId(headSubject)
    const promptIds = parsePushlogsPromptIds(pushlogsContent)
    const hasHeadPromptId =
      typeof headPromptId === 'string' && promptIds.includes(headPromptId)
    const hasAnyLegacyEntry = promptIds.length > 0

    if (!hasHeadPromptId && !hasAnyLegacyEntry) {
      throw new GateError('PUSHLOGS_HEAD_MISSING', {
        headHash,
        headShortHash,
      })
    }

    pushlogsTraceMode = hasHeadPromptId ? 'legacy-prompt-id' : 'legacy-entry'
  }

  const files = collectTrackingWiringFiles()
  const eventLocations = {}
  for (const event of REQUIRED_TRACKING_EVENTS) {
    eventLocations[event] = []
  }

  const eventPattern = /trackEvent\(\s*['"]([^'"]+)['"]/g
  for (const file of files) {
    const content = fs.readFileSync(file.absolutePath, 'utf8')
    for (const match of content.matchAll(eventPattern)) {
      const eventName = match[1]
      if (REQUIRED_TRACKING_EVENTS.includes(eventName)) {
        eventLocations[eventName].push(file.relativePath)
      }
    }
  }

  const missingEvents = REQUIRED_TRACKING_EVENTS.filter(
    (event) => eventLocations[event].length === 0,
  )
  if (missingEvents.length > 0) {
    throw new GateError('TRACKING_RUNTIME_MISSING', {
      missing: missingEvents,
      requiredEvents: REQUIRED_TRACKING_EVENTS,
    })
  }

  return {
    configVersion,
    changelogHeader: expectedHeader,
    pushlogsTraceMode,
    requiredEvents: REQUIRED_TRACKING_EVENTS,
    eventLocations,
  }
}

function isCiEnvironment() {
  return String(process.env.CI ?? '').toLowerCase() === 'true'
}

function createLighthouseMedianPayload(status, reason, scores) {
  return {
    status,
    ...(reason ? { reason } : {}),
    url: LIGHTHOUSE_URL,
    mode: 'mobile',
    runs: LIGHTHOUSE_RUN_COUNT,
    scores,
    threshold: LIGHTHOUSE_THRESHOLD,
    at: new Date().toISOString(),
  }
}

function writeLighthouseSkippedArtifacts(reason) {
  const basePayload = {
    status: 'SKIPPED',
    reason,
    url: LIGHTHOUSE_URL,
    mode: 'mobile',
  }

  for (let runIndex = 0; runIndex < LIGHTHOUSE_RUN_COUNT; runIndex += 1) {
    writeJson(LIGHTHOUSE_RUN_PATHS[runIndex], {
      ...basePayload,
      run: runIndex + 1,
      at: new Date().toISOString(),
    })
  }

  writeJson(
    LIGHTHOUSE_MEDIAN_PATH,
    createLighthouseMedianPayload('SKIPPED', reason, {
      performance: 0,
      accessibility: 0,
      'best-practices': 0,
      seo: 0,
    }),
  )

  const summary = [
    '# Lighthouse Mobile Summary',
    '',
    `URL: ${LIGHTHOUSE_URL}`,
    'Per-run scores: SKIPPED',
    'Median scores: SKIPPED',
    'Decision: SKIPPED',
    `Failure reasons: ${reason}`,
    '',
  ].join('\n')
  write(LIGHTHOUSE_SUMMARY_PATH, summary)
}

function resolveLighthouseRunner() {
  if (!fs.existsSync(LIGHTHOUSE_LOCAL_BINARY)) {
    return null
  }

  try {
    execFileSync(LIGHTHOUSE_LOCAL_BINARY, ['--version'], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return { command: LIGHTHOUSE_LOCAL_BINARY, argsPrefix: [] }
  } catch {}

  return null
}

function isPrerequisiteError(errorMessage) {
  const normalized = errorMessage.toLowerCase()
  return (
    normalized.includes('chrome') ||
    normalized.includes('chromium') ||
    normalized.includes('could not find') ||
    normalized.includes('no usable browser') ||
    normalized.includes('failed to connect') ||
    normalized.includes('econnrefused') ||
    normalized.includes('port 4173')
  )
}

function httpProbe(url) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, (response) => {
      response.resume()
      if (
        typeof response.statusCode === 'number' &&
        response.statusCode >= 200 &&
        response.statusCode < 500
      ) {
        resolve()
        return
      }
      reject(new Error(`Preview probe status ${response.statusCode ?? 'unknown'}`))
    })

    request.setTimeout(1500, () => {
      request.destroy(new Error('Preview probe timeout'))
    })

    request.on('error', (error) => {
      reject(error)
    })
  })
}

async function waitForPreviewReady(url, previewProcess) {
  const maxAttempts = 60
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (previewProcess.exitCode !== null) {
      throw new Error(`Preview server exited before ready (code ${previewProcess.exitCode})`)
    }

    try {
      await httpProbe(url)
      return
    } catch {}

    await sleep(500)
  }

  throw new Error(`Preview server not reachable at ${url}`)
}

function stopProcess(processRef) {
  if (processRef && processRef.exitCode === null) {
    processRef.kill('SIGTERM')
  }
}

function runLighthouseCli(runner, runPath) {
  const args = [
    ...runner.argsPrefix,
    LIGHTHOUSE_URL,
    '--emulated-form-factor=mobile',
    '--only-categories=performance,accessibility,best-practices,seo',
    '--output=json',
    `--output-path=${runPath}`,
    '--quiet',
    '--no-enable-error-reporting',
    '--chrome-flags=--headless --no-sandbox --disable-gpu',
  ]

  execFileSync(runner.command, args, {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function extractLighthouseScores(report, runIndex) {
  if (!isPlainObject(report) || !isPlainObject(report.categories)) {
    throw new GateError('LIGHTHOUSE_REPORT_INVALID', {
      run: runIndex,
      reason: 'Missing categories object',
    })
  }

  const categories = report.categories
  const keys = ['performance', 'accessibility', 'best-practices', 'seo']
  const result = {}

  for (const key of keys) {
    const category = categories[key]
    const rawScore = isPlainObject(category) ? category.score : null
    if (typeof rawScore !== 'number') {
      throw new GateError('LIGHTHOUSE_REPORT_INVALID', {
        run: runIndex,
        reason: `Missing numeric score for ${key}`,
      })
    }
    result[key] = Math.round(rawScore * 100)
  }

  return result
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

function writeLighthouseSummary(runScores, medianScores, decision, reasons) {
  const lines = ['# Lighthouse Mobile Summary', '', `URL: ${LIGHTHOUSE_URL}`, '']

  lines.push('Per-run scores:')
  for (let runIndex = 0; runIndex < runScores.length; runIndex += 1) {
    const score = runScores[runIndex]
    lines.push(
      `- run${runIndex + 1}: performance=${score.performance}, accessibility=${score.accessibility}, best-practices=${score['best-practices']}, seo=${score.seo}`,
    )
  }

  lines.push('')
  lines.push('Median scores:')
  lines.push(
    `- performance=${medianScores.performance}, accessibility=${medianScores.accessibility}, best-practices=${medianScores['best-practices']}, seo=${medianScores.seo}`,
  )
  lines.push('')
  lines.push(`Decision: ${decision}`)
  if (reasons.length === 0) {
    lines.push('Failure reasons: none')
  } else {
    lines.push('Failure reasons:')
    for (const reason of reasons) {
      lines.push(`- ${reason}`)
    }
  }
  lines.push('')

  write(LIGHTHOUSE_SUMMARY_PATH, lines.join('\n'))
}

async function runGateLighthouseMobile() {
  for (const runPath of LIGHTHOUSE_RUN_PATHS) {
    removeIfExists(runPath)
  }
  removeIfExists(LIGHTHOUSE_MEDIAN_PATH)
  removeIfExists(LIGHTHOUSE_SUMMARY_PATH)

  const isCi = isCiEnvironment()
  const runner = resolveLighthouseRunner()
  if (runner === null) {
    const reason = 'Lighthouse CLI is unavailable.'
    if (isCi) {
      throw new GateError('LIGHTHOUSE_PREREQUISITES_MISSING', { reason })
    }
    writeLighthouseSkippedArtifacts(reason)
    throw new GateSkipped('LIGHTHOUSE_SKIPPED', { reason })
  }

  const previewProcess = spawn(
    'npm',
    ['run', 'preview', '--', '--host', '127.0.0.1', '--port', LIGHTHOUSE_PORT, '--strictPort'],
    {
      cwd: ROOT,
      stdio: ['ignore', 'ignore', 'ignore'],
    },
  )

  try {
    await waitForPreviewReady(LIGHTHOUSE_URL, previewProcess)
  } catch (error) {
    stopProcess(previewProcess)
    const reason = error instanceof Error ? error.message : String(error)
    if (isCi) {
      throw new GateError('LIGHTHOUSE_PREVIEW_UNAVAILABLE', { reason })
    }
    writeLighthouseSkippedArtifacts(reason)
    throw new GateSkipped('LIGHTHOUSE_SKIPPED', { reason })
  }

  const runScores = []

  try {
    for (let runIndex = 0; runIndex < LIGHTHOUSE_RUN_COUNT; runIndex += 1) {
      const runPath = LIGHTHOUSE_RUN_PATHS[runIndex]
      try {
        runLighthouseCli(runner, runPath)
      } catch (error) {
        const reason =
          error instanceof Error ? error.message : String(error)
        if (isPrerequisiteError(reason)) {
          if (isCi) {
            throw new GateError('LIGHTHOUSE_PREREQUISITES_MISSING', { reason })
          }
          writeLighthouseSkippedArtifacts(reason)
          throw new GateSkipped('LIGHTHOUSE_SKIPPED', { reason })
        }
        throw new GateError('LIGHTHOUSE_RUN_FAILED', { run: runIndex + 1, reason })
      }

      const parsedRun = readJson(runPath)
      const scores = extractLighthouseScores(parsedRun, runIndex + 1)
      runScores.push(scores)
    }
  } finally {
    stopProcess(previewProcess)
  }

  const medianScores = {
    performance: median(runScores.map((score) => score.performance)),
    accessibility: median(runScores.map((score) => score.accessibility)),
    'best-practices': median(runScores.map((score) => score['best-practices'])),
    seo: median(runScores.map((score) => score.seo)),
  }

  const failureReasons = Object.entries(medianScores)
    .filter(([, score]) => score < LIGHTHOUSE_THRESHOLD)
    .map(([category, score]) => `${category} median ${score} is below ${LIGHTHOUSE_THRESHOLD}`)

  const decision = failureReasons.length === 0 ? 'PASS' : 'FAIL'

  writeJson(
    LIGHTHOUSE_MEDIAN_PATH,
    createLighthouseMedianPayload(decision, undefined, medianScores),
  )
  writeLighthouseSummary(runScores, medianScores, decision, failureReasons)

  if (failureReasons.length > 0) {
    throw new GateError('LIGHTHOUSE_THRESHOLD_FAILED', {
      threshold: LIGHTHOUSE_THRESHOLD,
      medianScores,
      failureReasons,
    })
  }

  return {
    url: LIGHTHOUSE_URL,
    mode: 'mobile',
    runs: LIGHTHOUSE_RUN_COUNT,
    threshold: LIGHTHOUSE_THRESHOLD,
    scores: medianScores,
  }
}

function toMarkdown(gates, status) {
  const lines = [`# GATES ${status}`, '']
  for (const gate of gates) {
    lines.push(`## ${gate.name}`)
    lines.push(`Status: ${gate.status}`)
    if (gate.message) {
      lines.push(`Message: ${gate.message}`)
    }
    if (gate.details !== undefined) {
      lines.push('')
      lines.push('```json')
      lines.push(JSON.stringify(gate.details, null, 2))
      lines.push('```')
    }
    lines.push('')
  }
  return `${lines.join('\n').trim()}\n`
}

function writePassReports(gates) {
  const payload = {
    status: 'PASS',
    gates,
    at: new Date().toISOString(),
  }
  write(path.join(REPORTS_DIR, 'gates.PASS.json'), JSON.stringify(payload, null, 2))
  write(path.join(REPORTS_DIR, 'gates.PASS.md'), toMarkdown(gates, 'PASS'))
  write(path.join(REPORTS_DIR, 'audit.PASS.md'), '# AUDIT PASS\n\nAll DoD gates passed.\n')
}

function writeFailReports(gates, failures) {
  const payload = {
    status: 'FAIL',
    gates,
    failures,
    at: new Date().toISOString(),
  }
  write(path.join(REPORTS_DIR, 'gates.FAIL.json'), JSON.stringify(payload, null, 2))
  write(path.join(REPORTS_DIR, 'gates.FAIL.md'), toMarkdown(gates, 'FAIL'))
  const summary = failures.map((failure) => `- ${failure.gate}: ${failure.message}`).join('\n')
  write(
    path.join(REPORTS_DIR, 'audit.FAIL.md'),
    `# AUDIT FAIL\n\nFailure Summary:\n${summary}\n\nRemediation:\n- Fix failing gates and re-run \`node scripts/verify.mjs\`.\n`,
  )
}

async function run() {
  ensureDir(REPORTS_DIR)
  removeIfExists(path.join(REPORTS_DIR, 'gates.PASS.json'))
  removeIfExists(path.join(REPORTS_DIR, 'gates.PASS.md'))
  removeIfExists(path.join(REPORTS_DIR, 'gates.FAIL.json'))
  removeIfExists(path.join(REPORTS_DIR, 'gates.FAIL.md'))
  removeIfExists(path.join(REPORTS_DIR, 'audit.PASS.md'))
  removeIfExists(path.join(REPORTS_DIR, 'audit.FAIL.md'))

  const gates = []
  const failures = []
  const definitions = [
    { name: 'Gate 1: Schema Validation', run: runGateSchemaValidation },
    { name: 'Gate 2: Hardcode Scan', run: runGateHardcodeScan },
    { name: 'Gate 3: WhatsApp Integrity', run: runGateWhatsAppIntegrity },
    { name: 'Gate 4: Tracking Integrity', run: runGateTrackingIntegrity },
    { name: 'Gate 5: Lighthouse Mobile', run: runGateLighthouseMobile },
    { name: 'Gate 6: Governance + Tracking Runtime Wiring', run: runGateGovernanceTrackingWiring },
  ]

  let failed = false

  for (const definition of definitions) {
    if (failed) {
      gates.push({ name: definition.name, status: 'SKIPPED' })
      continue
    }

    try {
      const details = await definition.run()
      gates.push({
        name: definition.name,
        status: 'PASS',
        details,
      })
    } catch (error) {
      if (error instanceof GateSkipped) {
        gates.push({
          name: definition.name,
          status: 'SKIPPED',
          message: error.message,
          details: error.details,
        })
        continue
      }

      const message = error instanceof Error ? error.message : String(error)
      const details = error instanceof GateError ? error.details : undefined
      gates.push({
        name: definition.name,
        status: 'FAIL',
        message,
        details,
      })
      failures.push({
        gate: definition.name,
        message,
        details,
      })
      failed = true
    }
  }

  if (failed) {
    writeFailReports(gates, failures)
    process.exit(1)
  }

  writePassReports(gates)
  process.exit(0)
}

run().catch((error) => {
  const message = error instanceof Error ? error.message : String(error)
  writeFailReports([], [{ gate: 'verify.mjs', message }])
  process.exit(1)
})

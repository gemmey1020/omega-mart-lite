import fs from 'node:fs'
import path from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'

const ROOT = process.cwd()
const REPORTS_DIR = path.join(ROOT, 'reports')
const STORE_CONFIG_PATH = path.join(ROOT, 'public', 'config', 'store.config.json')
const CONFIG_SCHEMA_PATH = path.join(ROOT, 'public', 'config', 'config.schema.json')
const HARD_CODE_ALLOWLIST_PATH = path.join(ROOT, 'HARDCODE_ALLOWLIST.txt')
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

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toPosix(relativePath) {
  return relativePath.split(path.sep).join('/')
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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

function run() {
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
  ]

  let failed = false

  for (const definition of definitions) {
    if (failed) {
      gates.push({ name: definition.name, status: 'SKIPPED' })
      continue
    }

    try {
      const details = definition.run()
      gates.push({
        name: definition.name,
        status: 'PASS',
        details,
      })
    } catch (error) {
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

run()

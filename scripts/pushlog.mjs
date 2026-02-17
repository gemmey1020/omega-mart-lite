import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ROOT = process.cwd()
const INDEX_PATH = path.join(ROOT, 'PUSHLOGS.md')
const ENTRIES_DIR = path.join(ROOT, 'pushlogs')
const GATES_PASS_PATH = path.join(ROOT, 'reports', 'gates.PASS.json')

function parseArgs(argv) {
  const parsed = {}

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (!arg.startsWith('--')) {
      continue
    }
    const key = arg.slice(2)
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Missing value for --${key}`)
    }
    parsed[key] = value
    i += 1
  }

  return parsed
}

function requireArg(args, key) {
  const value = args[key]
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing required arg --${key}`)
  }
  return value
}

function runGit(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function getIsoTimestamp() {
  return new Date().toISOString()
}

function toFileTimestamp(isoTimestamp) {
  const date = isoTimestamp.slice(0, 10).replace(/-/g, '')
  const time = isoTimestamp.slice(11, 19).replace(/:/g, '')
  return `${date}-${time}`
}

function sanitizePart(value) {
  return value.replace(/[\\/]/g, '-').replace(/\s+/g, '-')
}

function parseNameStatus(output) {
  return output
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const parts = line.split('\t')
      const status = parts[0]
      const filePart =
        parts.length > 2 ? `${parts[1]} -> ${parts[2]}` : (parts[1] ?? '')
      return { status, file: filePart }
    })
}

function getChangedFiles(mode) {
  if (mode === 'staged') {
    return parseNameStatus(runGit(['diff', '--cached', '--name-status']))
  }

  if (mode === 'last-commit') {
    return parseNameStatus(runGit(['show', '--name-status', '--format=', 'HEAD']))
  }

  throw new Error('Invalid --mode. Use staged or last-commit')
}

function readGatesSummary() {
  if (!fs.existsSync(GATES_PASS_PATH)) {
    return null
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(GATES_PASS_PATH, 'utf8'))
    if (typeof parsed?.status === 'string' && typeof parsed?.at === 'string') {
      return {
        status: parsed.status,
        at: parsed.at,
      }
    }
  } catch {
    return null
  }

  return null
}

function ensureIndexFile() {
  if (fs.existsSync(INDEX_PATH)) {
    return
  }

  const base = [
    '# PUSHLOGS — Omega Mart Lite',
    '',
    'timestamp | ai | prompt_id | summary | files_count | gates_status | commit(optional)',
    '---|---|---|---|---|---|---',
    '',
  ].join('\n')

  fs.writeFileSync(INDEX_PATH, base, 'utf8')
}

function appendIndexLine({
  timestamp,
  ai,
  promptId,
  summary,
  filesCount,
  gatesStatus,
}) {
  const line = `${timestamp} | ${ai} | ${promptId} | ${summary} | ${filesCount} | ${gatesStatus} | -\n`
  fs.appendFileSync(INDEX_PATH, line, 'utf8')
}

function writeEntry({
  entryPath,
  id,
  timestamp,
  ai,
  promptId,
  confirmCode,
  summary,
  files,
  commands,
  exitSummary,
  gates,
}) {
  const lines = [
    '# Pushlog Entry',
    '',
    `- id: ${id}`,
    `- timestamp: ${timestamp}`,
    `- ai: ${ai}`,
    `- prompt_id: ${promptId}`,
    `- confirm_code: ${confirmCode}`,
    `- summary: ${summary}`,
    '',
    '## staged_files',
  ]

  if (files.length === 0) {
    lines.push('- (none)')
  } else {
    for (const file of files) {
      lines.push(`- ${file.status} ${file.file}`)
    }
  }

  lines.push('', '## commands', commands, '', '## exit', exitSummary, '')
  lines.push('## gates')
  if (gates === null) {
    lines.push('- status: N/A')
    lines.push('- at: N/A')
  } else {
    lines.push(`- status: ${gates.status}`)
    lines.push(`- at: ${gates.at}`)
  }
  lines.push('')

  fs.writeFileSync(entryPath, lines.join('\n'), 'utf8')
}

function main() {
  const args = parseArgs(process.argv.slice(2))

  const mode = requireArg(args, 'mode')
  const ai = requireArg(args, 'ai')
  const promptId = requireArg(args, 'prompt-id')
  const confirmCode = requireArg(args, 'confirm-code')
  const summary = requireArg(args, 'summary')
  const commands = requireArg(args, 'commands')
  const exitSummary = requireArg(args, 'exit')

  const files = getChangedFiles(mode)
  const gates = readGatesSummary()
  const gatesStatus = gates === null ? 'N/A' : `${gates.status} @ ${gates.at}`

  const timestamp = getIsoTimestamp()
  const fileTimestamp = toFileTimestamp(timestamp)
  const entryName = `${fileTimestamp}__${sanitizePart(promptId)}__${sanitizePart(ai)}.md`
  const entryPath = path.join(ENTRIES_DIR, entryName)
  const id = path.basename(entryName, '.md')

  fs.mkdirSync(ENTRIES_DIR, { recursive: true })
  ensureIndexFile()

  writeEntry({
    entryPath,
    id,
    timestamp,
    ai,
    promptId,
    confirmCode,
    summary,
    files,
    commands,
    exitSummary,
    gates,
  })

  appendIndexLine({
    timestamp,
    ai,
    promptId,
    summary,
    filesCount: files.length,
    gatesStatus,
  })

  process.stdout.write(`${path.relative(ROOT, entryPath)}\n`)
}

main()

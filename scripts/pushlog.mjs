import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const ROOT = process.cwd()
const PUSHLOGS_PATH = path.join(ROOT, 'PUSHLOGS.md')
const PROMPT_RUNS_DIR = path.join(ROOT, 'reports', 'prompt_runs')
const GATES_PASS_PATH = path.join(ROOT, 'reports', 'gates.PASS.json')
const COMMIT_MESSAGE = 'chore: add pushlogs instrumentation'

function parseArgs(argv) {
  const args = {}

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token.startsWith('--')) {
      continue
    }

    const key = token.slice(2)
    const value = argv[index + 1]

    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Missing value for --${key}`)
    }

    args[key] = value
    index += 1
  }

  return args
}

function requiredArg(args, key) {
  const value = args[key]
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing required argument --${key}`)
  }
  return value
}

function sanitizePromptId(promptId) {
  return promptId.replace(/[\\/]/g, '-').replace(/\s+/g, '-')
}

function toFileTimestamp(iso) {
  const day = iso.slice(0, 10).replace(/-/g, '')
  const time = iso.slice(11, 19).replace(/:/g, '')
  return `${day}-${time}`
}

function ensurePushlogsFile() {
  if (fs.existsSync(PUSHLOGS_PATH)) {
    return
  }

  const header = [
    '# PUSHLOGS — Omega Mart Lite',
    '',
    'Purpose: Prompt execution ledger for this repository.',
    'Rules: append-only and one entry per prompt run.',
    '',
  ].join('\n')

  fs.writeFileSync(PUSHLOGS_PATH, header, 'utf8')
}

function ensurePromptRunsFolder() {
  fs.mkdirSync(PROMPT_RUNS_DIR, { recursive: true })
}

function readGatesPassJson() {
  if (!fs.existsSync(GATES_PASS_PATH)) {
    throw new Error('Missing reports/gates.PASS.json')
  }

  const raw = fs.readFileSync(GATES_PASS_PATH, 'utf8')
  const parsed = JSON.parse(raw)

  if (typeof parsed?.status !== 'string' || typeof parsed?.at !== 'string') {
    throw new Error('Invalid reports/gates.PASS.json format')
  }

  return parsed
}

function getChangedFiles() {
  const output = execSync('git diff --name-only', {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

  if (output.length === 0) {
    return []
  }

  return output.split(/\r?\n/).filter((line) => line.trim().length > 0)
}

function appendPushlogsEntry(entry) {
  const lines = [
    `## ${entry.timestamp} | ${entry.promptId} | ${entry.ai}`,
    `- timestamp: ${entry.timestamp}`,
    `- prompt_id: ${entry.promptId}`,
    `- ai: ${entry.ai}`,
    `- summary: ${entry.summary}`,
    `- verify_exit: ${entry.verifyExit}`,
    `- tsc_exit: ${entry.tscExit}`,
    `- gates_passed: ${entry.gatesStatus} @ ${entry.gatesAt}`,
  ]

  if (entry.changedFiles.length === 0) {
    lines.push('- changed_files: (none)')
  } else {
    lines.push('- changed_files:')
    for (const file of entry.changedFiles) {
      lines.push(`  - ${file}`)
    }
  }

  lines.push(`- commit_message: ${entry.commitMessage}`)
  lines.push('')

  fs.appendFileSync(PUSHLOGS_PATH, `${lines.join('\n')}\n`, 'utf8')
}

function writePromptRunReport(entry, gatesJson) {
  const fileBase = `${toFileTimestamp(entry.timestamp)}__${sanitizePromptId(entry.promptId)}.md`
  const filePath = path.join(PROMPT_RUNS_DIR, fileBase)

  const lines = [
    '# Prompt Run Report',
    '',
    `- timestamp: ${entry.timestamp}`,
    `- prompt_id: ${entry.promptId}`,
    `- ai: ${entry.ai}`,
    `- summary: ${entry.summary}`,
    `- verify_exit: ${entry.verifyExit}`,
    `- tsc_exit: ${entry.tscExit}`,
    `- gates_passed: ${entry.gatesStatus} @ ${entry.gatesAt}`,
  ]

  if (entry.changedFiles.length === 0) {
    lines.push('- changed_files: (none)')
  } else {
    lines.push('- changed_files:')
    for (const file of entry.changedFiles) {
      lines.push(`  - ${file}`)
    }
  }

  lines.push(`- commit_message: ${entry.commitMessage}`)
  lines.push('')
  lines.push('## gates.PASS.json')
  lines.push('```json')
  lines.push(JSON.stringify(gatesJson, null, 2))
  lines.push('```')
  lines.push('')

  fs.writeFileSync(filePath, lines.join('\n'), 'utf8')

  return path.relative(ROOT, filePath)
}

function main() {
  const args = parseArgs(process.argv.slice(2))

  const promptId = requiredArg(args, 'prompt-id')
  const ai = requiredArg(args, 'ai')
  const summary = requiredArg(args, 'summary')
  const verifyExit = requiredArg(args, 'verify-exit')
  const tscExit = requiredArg(args, 'tsc-exit')

  ensurePushlogsFile()
  ensurePromptRunsFolder()

  const gatesJson = readGatesPassJson()
  const changedFiles = getChangedFiles()

  const entry = {
    timestamp: new Date().toISOString(),
    promptId,
    ai,
    summary,
    verifyExit,
    tscExit,
    gatesStatus: gatesJson.status,
    gatesAt: gatesJson.at,
    changedFiles,
    commitMessage: COMMIT_MESSAGE,
  }

  appendPushlogsEntry(entry)
  const reportPath = writePromptRunReport(entry, gatesJson)
  process.stdout.write(`${reportPath}\n`)
}

try {
  main()
  process.exit(0)
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exit(1)
}

import Ajv2020, { type ErrorObject } from 'ajv/dist/2020'
import { SUPPORTED_CONFIG_VERSIONS, type StoreConfig } from './schema'

export class ConfigError extends Error {
  code: string
  details?: unknown

  constructor(code: string, details?: unknown) {
    super(code)
    this.name = 'ConfigError'
    this.code = code
    this.details = details
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) {
    throw new ConfigError('CONFIG_FETCH_FAILED', { url, status: response.status })
  }
  return response.json()
}

function assertConfigVersion(config: Record<string, unknown>): string {
  const configVersion = config.configVersion
  if (typeof configVersion !== 'string' || configVersion.length === 0) {
    throw new ConfigError('CONFIG_VERSION_MISSING')
  }
  if (
    !SUPPORTED_CONFIG_VERSIONS.includes(
      configVersion as (typeof SUPPORTED_CONFIG_VERSIONS)[number],
    )
  ) {
    throw new ConfigError('CONFIG_VERSION_UNSUPPORTED', {
      received: configVersion,
      supported: SUPPORTED_CONFIG_VERSIONS,
    })
  }
  return configVersion
}

function validateSchema(config: unknown, schema: Record<string, unknown>): void {
  const ajv = new Ajv2020({ allErrors: true, strict: false })
  const validate = ajv.compile(schema)
  const isValid = validate(config)
  if (!isValid) {
    throw new ConfigError(
      'SCHEMA_VALIDATION_FAILED',
      (validate.errors ?? []) as ErrorObject[],
    )
  }
}

export async function loadConfig(): Promise<StoreConfig> {
  const [configRaw, schemaRaw] = await Promise.all([
    fetchJson('/config/store.config.json'),
    fetchJson('/config/config.schema.json'),
  ])

  if (!isRecord(configRaw) || !isRecord(schemaRaw)) {
    throw new ConfigError('SCHEMA_VALIDATION_FAILED')
  }

  assertConfigVersion(configRaw)
  validateSchema(configRaw, schemaRaw)
  return configRaw as unknown as StoreConfig
}

export interface TrackingEventRecord {
  event: string
  timestamp: string
  attribution: Record<string, string>
  payload?: Record<string, unknown>
}

interface TrackingConfig {
  events: string[]
  debug?: boolean
}

const ATTRIBUTION_STORAGE_KEY = 'omega_tracking_attribution'

let allowedEvents = new Set<string>()
let debugEnabled = false
let attributionCache: Record<string, string> = {}
const queue: TrackingEventRecord[] = []

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readStoredAttribution(): Record<string, string> {
  if (typeof window === 'undefined') {
    return {}
  }

  const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY)
  if (typeof raw !== 'string' || raw.length === 0) {
    return {}
  }

  try {
    const parsed = JSON.parse(raw)
    if (!isRecord(parsed)) {
      return {}
    }

    const cleaned: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.length > 0) {
        cleaned[key] = value
      }
    }
    return cleaned
  } catch {
    return {}
  }
}

function writeStoredAttribution(attribution: Record<string, string>): void {
  if (typeof window === 'undefined') {
    return
  }

  window.sessionStorage.setItem(
    ATTRIBUTION_STORAGE_KEY,
    JSON.stringify(attribution),
  )
}

function collectAttributionFromQuery(keys: string[]): Record<string, string> {
  if (typeof window === 'undefined') {
    return {}
  }

  const searchParams = new URLSearchParams(window.location.search)
  const next: Record<string, string> = {}

  for (const key of keys) {
    if (typeof key !== 'string' || key.length === 0) {
      continue
    }
    const value = searchParams.get(key)
    if (typeof value === 'string' && value.length > 0) {
      next[key] = value
    }
  }

  return next
}

export function captureAttributionOnce(keys: string[]): Record<string, string> {
  const stored = readStoredAttribution()
  if (Object.keys(stored).length > 0) {
    attributionCache = stored
    return { ...stored }
  }

  const captured = collectAttributionFromQuery(keys)
  attributionCache = captured
  writeStoredAttribution(captured)
  return { ...captured }
}

export function getAttribution(): Record<string, string> {
  if (Object.keys(attributionCache).length > 0) {
    return { ...attributionCache }
  }

  const stored = readStoredAttribution()
  attributionCache = stored
  return { ...stored }
}

export function configureTracking(config: TrackingConfig): void {
  allowedEvents = new Set(
    config.events.filter((event) => typeof event === 'string' && event.length > 0),
  )
  debugEnabled = config.debug === true
}

export function trackEvent(
  event: string,
  payload?: Record<string, unknown>,
): TrackingEventRecord | null {
  if (!allowedEvents.has(event)) {
    return null
  }

  const record: TrackingEventRecord = {
    event,
    timestamp: new Date().toISOString(),
    attribution: getAttribution(),
    ...(payload ? { payload } : {}),
  }

  queue.push(record)

  if (debugEnabled && typeof console !== 'undefined') {
    console.debug('tracking', record)
  }

  return record
}

export function getTrackingQueue(): TrackingEventRecord[] {
  return [...queue]
}

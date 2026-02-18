# Tracking Spec (Canonical)

Status: Active
Runtime: Static-only (Vite + React + TypeScript)

## Scope
This specification defines client-side tracking behavior for Omega Mart Lite.
It does not describe or require server ingestion.

## Capture Model
Tracking is config-driven from `config.tracking`:
- `events`: allowlist of event names that can be emitted.
- `attributionKeys`: allowlist of URL query keys that are eligible for attribution capture.

Only event names listed in `config.tracking.events` are emitted.
Any event not on the allowlist is ignored.

## Attribution Behavior
Attribution source:
- URL query string (`window.location.search`) using only keys in `config.tracking.attributionKeys`.

Attribution persistence:
- Stored in `sessionStorage`.
- Storage key is implementation-defined by client runtime.

Capture-once semantics:
1. Read stored attribution from `sessionStorage`.
2. If stored attribution exists, reuse it.
3. If none exists, read allowed keys from query string and store once in `sessionStorage`.
4. Reuse stored attribution for subsequent events in the same session.

## Event Record Shape
Minimal event envelope:
```json
{
  "event": "string",
  "timestamp": "ISO-8601",
  "attribution": {
    "key": "value"
  },
  "payload": {
    "optional": "context"
  }
}
```

Example: `view_cart`
```json
{
  "event": "view_cart",
  "timestamp": "2026-01-01T00:00:00.000Z",
  "attribution": {
    "utm_source": "example"
  },
  "payload": {
    "cart": {
      "itemCount": 2,
      "subtotal": 190,
      "deliveryFee": 60,
      "total": 250
    }
  }
}
```

Example: `add_to_cart`
```json
{
  "event": "add_to_cart",
  "timestamp": "2026-01-01T00:00:00.000Z",
  "attribution": {
    "utm_medium": "cpc"
  },
  "payload": {
    "product": {
      "id": "p-001",
      "title": "...",
      "price": 120,
      "qty": 1
    }
  }
}
```

Example: `whatsapp_click`
```json
{
  "event": "whatsapp_click",
  "timestamp": "2026-01-01T00:00:00.000Z",
  "attribution": {
    "utm_campaign": "launch"
  },
  "payload": {
    "cart": {
      "itemCount": 3,
      "subtotal": 310,
      "deliveryFee": 60,
      "total": 370
    }
  }
}
```

## Required Events (Current)
The current required tracking event set is:
- `view_cart`
- `add_to_cart`
- `begin_checkout`
- `whatsapp_click`

`view_item` may exist in config and may be emitted when product interaction occurs.
It is not a required gate event in this phase.

## Semantic Note
`begin_checkout` must fire only on explicit checkout intent.
Examples of explicit checkout intent:
- Checkout button click.
- WhatsApp checkout action path immediately before redirect.

Opening cart UI is not checkout intent and should emit `view_cart` instead.

## Non-Goals
- No server-side tracking integration.
- No backend transport guarantees.
- No schema/version changes are required by this document.

# STACK_LOCK.md — Omega Mart Lite (LOCKED)

lockId: OML-STACK-LOCK-001
version: 1.0.0
confirm-code: Ω-V2.2-LOCKED

## Allowed Stack

- Runtime: Vite + React + TypeScript
- Output: Static build only
- Config Source: Runtime Config A
  - public/config/store.config.json (fetch at runtime)
  - public/config/config.schema.json

## Forbidden (Hard Deny)

- Any server runtime (API routes, SSR, middleware)
- Any database, auth, payments
- Any hardcoded brand data outside config (colors, copy, links, WhatsApp number)
- Any schema/key change without configVersion bump + CHANGELOG update

## Enforcement

- Any violation => verify.mjs FAIL + no delivery.
- Any request outside MVP => UPSELL_MENU.md or Out-of-Scope.

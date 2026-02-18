# Changelog

## 1.0.0
- Initial static project baseline using Vite + React + TypeScript.
- Config-first runtime foundation with loader/provider, schema validation, and config version checks.
- Added WhatsApp checkout link generator with compact fallback behavior.
- Added verification Gates 1-3: schema validation, hardcode scan, and WhatsApp integrity.
- Shipped minimal app shell baseline for config-driven rendering.

## 1.1.0
- Added required `copy` section to config/schema and moved UI labels to config-driven copy.
- Added UI shell components: signature layer, catalog grid, cart drawer, and WhatsApp checkout flow.
- Added tracking allowlist + attribution capture and queue-based tracking utilities.
- Added tracking semantics/config updates including `view_cart` handling and explicit checkout intent rules.
- Added Gate 4 (Tracking Integrity) to verification.
- Added docs: `docs/LIGHTHOUSE_GATE.md` (Gate 5 definition, docs-only) and `docs/TRACKING_SPEC.md`.
- Added CI workflow for push/pull_request checks (`verify`, `tsc --noEmit`, `build`).
- Introduced PUSHLOGS ledger and per-prompt run reports.
- Added placeholder catalog images under `public/images/products/`.

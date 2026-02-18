# Verification Gates Index (1..6)

This document is the canonical index for the repository verification gates executed by `node scripts/verify.mjs`.

## Gate 1: Schema Validation
Gate 1 validates `public/config/store.config.json` against `public/config/config.schema.json`, verifies `configVersion` is present, and enforces supported config versions.

What it does NOT enforce:
- UI rendering correctness
- Runtime behavior of app features
- Performance or SEO quality

Artifacts produced:
- Included as a PASS/FAIL entry in `reports/gates.PASS.json` or `reports/gates.FAIL.json`
- Included in `reports/gates.PASS.md` or `reports/gates.FAIL.md`

## Gate 2: Hardcode Scan
Gate 2 scans `src/**` and `public/**` for disallowed hardcoded patterns (phone numbers, hex colors, URLs, WhatsApp URLs), excluding `public/config/**` and `src/config/**`, then applies `HARDCODE_ALLOWLIST.txt` exemptions.

What it does NOT enforce:
- Semantic correctness of allowed content
- Design quality or accessibility
- External link reachability

Artifacts produced:
- Included as a PASS/FAIL entry in `reports/gates.PASS.json` or `reports/gates.FAIL.json`
- Included in `reports/gates.PASS.md` or `reports/gates.FAIL.md`

## Gate 3: WhatsApp Integrity
Gate 3 validates WhatsApp checkout link generation with a deterministic sample cart, asserting URL format, decodable text payload, and numeric total correctness.

What it does NOT enforce:
- End-user copy quality
- Real device/browser deep-link behavior
- Order lifecycle after leaving the app

Artifacts produced:
- Included as a PASS/FAIL entry in `reports/gates.PASS.json` or `reports/gates.FAIL.json`
- Included in `reports/gates.PASS.md` or `reports/gates.FAIL.md`

## Gate 4: Tracking Integrity
Gate 4 validates tracking config shape in `store.config.json`: `tracking.events` and `tracking.attributionKeys` must be arrays of non-empty strings, and required events must be present.

What it does NOT enforce:
- Runtime event firing locations in app code
- Event delivery to external analytics providers
- Attribution value correctness

Artifacts produced:
- Included as a PASS/FAIL entry in `reports/gates.PASS.json` or `reports/gates.FAIL.json`
- Included in `reports/gates.PASS.md` or `reports/gates.FAIL.md`

## Gate 5: Lighthouse Mobile
Gate 5 runs Lighthouse Mobile for three deterministic runs against previewed `dist/`, computes median category scores, and enforces threshold compliance for performance, accessibility, best-practices, and SEO.

What it does NOT enforce:
- Desktop Lighthouse scoring
- Visual design decisions
- Business KPI outcomes

Artifacts produced:
- `reports/lighthouse.mobile.run1.json`
- `reports/lighthouse.mobile.run2.json`
- `reports/lighthouse.mobile.run3.json`
- `reports/lighthouse.mobile.median.json`
- `reports/lighthouse.mobile.summary.md`
- Gate status in `reports/gates.PASS.json` or `reports/gates.FAIL.json`

Gate 5 environment note:
- Local/dev: if Lighthouse/Chrome prerequisites are missing, Gate 5 is SKIPPED.
- CI (`CI=true`): missing prerequisites are treated as FAIL.

## Gate 6: Governance + Tracking Runtime Wiring
Gate 6 enforces governance and runtime wiring consistency by checking: CHANGELOG has a section matching current `configVersion`, PUSHLOGS has traceability for repository history, and required tracking events are wired in runtime code (`trackEvent(...)` usage outside `src/lib/tracking.ts`).

What it does NOT enforce:
- Quality of changelog prose
- Full end-to-end auditability of every historical commit
- Payload schema correctness for each runtime event

Artifacts produced:
- Included as a PASS/FAIL entry in `reports/gates.PASS.json` or `reports/gates.FAIL.json`
- Included in `reports/gates.PASS.md` or `reports/gates.FAIL.md`

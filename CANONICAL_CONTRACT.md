# CANONICAL_CONTRACT.md — Omega Mart Lite Execution v2.2 (LOCKED)

confirm-code: Ω-V2.2-LOCKED

Authority: Jemy (Ω Founder)
Agent Role: Omega Architect (Senior Staff Engineer)
Scope: Productized Asset Construction (Omega Mart Lite)
Drift Policy: ABSOLUTE ZERO

---

## A) Stack Lock & Purity Laws

### Stack Definition

- Omega Mart Lite: Vite + React + TypeScript (Static Locked).

### Config-First Architecture (Runtime Config A)

- Canonical config path: `public/config/store.config.json`
- Canonical schema path: `public/config/config.schema.json`
- `configVersion` is mandatory.
- Hard fail if `configVersion` is missing or unsupported.
- NO brand text, links, WhatsApp numbers, or colors may exist outside config.

### Hydration Safety

- No `window` reads during initial render.
- Any client-only logic must be isolated in leaf "client" nodes.

---

## B) DoD Gates (NO PASS = NO DELIVERY)

Delivery is forbidden unless ALL gates PASS.

### 1) Lighthouse Gate (Mobile)

Targets (median of 3 runs, Mobile preset):

- Performance >= 90
- Accessibility >= 90
- Best Practices >= 90
- SEO >= 90

### 2) Hardcode Scan Gate

- Required: 0 hits
- Scope: `src/**` and `public/**` (excluding `src/config/**`)
- Allowlist: only entries declared in `HARDCODE_ALLOWLIST.txt`

### 3) WhatsApp Integrity Gate

- URL encoding MUST be correct.
- Compact Mode is mandatory for MVP when message length is excessive.
- A sample cart must generate a valid WhatsApp URL.

---

## C) Reporting Protocol

`/scripts/verify.mjs` MUST generate these files into `/reports/`:

- `reports/gates.PASS.json`
- `reports/gates.PASS.md`
- `reports/gates.FAIL.json`
- `reports/gates.FAIL.md`
- `reports/audit.PASS.md`
- `reports/audit.FAIL.md`

---

## D) Change Control Rule

- Any request outside MVP scope must be moved to `UPSELL_MENU.md` or marked Out-of-Scope.
- Any change to schema/config keys requires:
  - bump `configVersion`
  - update `CHANGELOG.md`
- No improvisation on the Omega Signature Layer without explicit approval.

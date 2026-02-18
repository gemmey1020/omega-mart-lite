# Gate 5 Lighthouse Mobile (Future)

Status: NOT IMPLEMENTED YET.
Enforcement: No enforcement until Phase LH-EXEC.

## Purpose
This document defines the canonical rules for the future Gate 5 Lighthouse Mobile check.
It is documentation-only for now and does not change runtime or verification behavior.

## Tooling Assumptions
- Project type: static build only (Vite + React + TypeScript).
- Local run: Lighthouse can be run against a local preview server.
- CI run: Lighthouse can be run in headless Chrome.
- Chrome availability is required for both local and CI execution.

## Test Target URL
Use exactly one of these deterministic targets:
- Local preview target: build first, then run preview and test the local preview URL.
- Static dist target: serve `dist/` with a static file server and test that served URL.

Do not test `vite dev` for Gate 5 scoring.

## Execution Method
- Run Lighthouse in mobile mode.
- Run exactly 3 times on the same URL and same conditions.
- For each category, use the median score across the 3 runs.

## Required Thresholds
Gate 5 passes only when median scores are all >= 90:
- performance >= 90
- accessibility >= 90
- best-practices >= 90
- seo >= 90

## Required Report Artifacts
Write artifacts under `reports/` with these filenames:
- `reports/lighthouse.mobile.run1.json`
- `reports/lighthouse.mobile.run2.json`
- `reports/lighthouse.mobile.run3.json`
- `reports/lighthouse.mobile.median.json`
- `reports/lighthouse.mobile.summary.md`

Minimal schema for `reports/lighthouse.mobile.median.json`:
```json
{
  "status": "PASS|FAIL",
  "url": "string",
  "mode": "mobile",
  "runs": 3,
  "scores": {
    "performance": 0,
    "accessibility": 0,
    "best-practices": 0,
    "seo": 0
  },
  "threshold": 90,
  "at": "ISO-8601"
}
```

`reports/lighthouse.mobile.summary.md` must contain:
- tested URL
- per-run category scores
- median category scores
- pass/fail decision by threshold
- concise failure reasons when failing

## Failure Modes
Typical failure causes:
- Chrome not available in environment
- Preview/static server not reachable
- Inconsistent URL between runs
- Category median below threshold
- Missing required report artifacts

## Remediation Checklist
- Confirm Chrome/headless Chrome availability.
- Rebuild project and retest against preview/static served `dist/` URL.
- Keep the same URL and conditions for all 3 runs.
- Verify all required artifact files are generated.
- Address Lighthouse findings for categories below threshold.
- Re-run 3 times and recompute medians.

### Common SEO Failure Causes
- Missing `<meta name="description">`.
- Missing `<html lang>`.
- Missing or empty `<title>` fallback.
- Missing image `alt` attributes where applicable.

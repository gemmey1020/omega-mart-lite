# Prompt Run Report

- timestamp: 2026-02-17T23:43:54.665Z
- prompt_id: Ω-MART-TRACKING-SEMANTICS-002
- ai: codex
- summary: Fix tracking semantics by moving cart-open to view_cart and restricting begin_checkout to checkout intent
- verify_exit: 0
- tsc_exit: 0
- gates_passed: PASS @ 2026-02-17T23:42:53.001Z
- changed_files:
  - PUSHLOGS.md
  - reports/gates.PASS.json
  - reports/gates.PASS.md
- commit_message: chore: add pushlogs instrumentation

## gates.PASS.json
```json
{
  "status": "PASS",
  "gates": [
    {
      "name": "Gate 1: Schema Validation",
      "status": "PASS",
      "details": {
        "configVersion": "1.1.0",
        "supportedVersions": [
          "1.0.0",
          "1.1.0"
        ]
      }
    },
    {
      "name": "Gate 2: Hardcode Scan",
      "status": "PASS",
      "details": {
        "filesScanned": 13,
        "findings": 0,
        "exclusions": [
          "public/config/**",
          "src/config/**"
        ]
      }
    },
    {
      "name": "Gate 3: WhatsApp Integrity",
      "status": "PASS",
      "details": {
        "expectedTotal": 310,
        "parsedTotal": 310,
        "urlLength": 246
      }
    },
    {
      "name": "Gate 4: Tracking Integrity",
      "status": "PASS",
      "details": {
        "eventsCount": 4,
        "attributionKeysCount": 6,
        "requiredEvents": [
          "add_to_cart",
          "begin_checkout",
          "whatsapp_click"
        ]
      }
    }
  ],
  "at": "2026-02-17T23:42:53.001Z"
}
```

# GATES PASS

## Gate 1: Schema Validation
Status: PASS

```json
{
  "configVersion": "1.1.0",
  "supportedVersions": [
    "1.0.0",
    "1.1.0"
  ]
}
```

## Gate 2: Hardcode Scan
Status: PASS

```json
{
  "filesScanned": 13,
  "findings": 0,
  "exclusions": [
    "public/config/**",
    "src/config/**"
  ]
}
```

## Gate 3: WhatsApp Integrity
Status: PASS

```json
{
  "expectedTotal": 310,
  "parsedTotal": 310,
  "urlLength": 246
}
```

## Gate 4: Tracking Integrity
Status: PASS

```json
{
  "eventsCount": 5,
  "attributionKeysCount": 6,
  "requiredEvents": [
    "view_cart",
    "add_to_cart",
    "begin_checkout",
    "whatsapp_click"
  ]
}
```

## Gate 5: Lighthouse Mobile
Status: PASS

```json
{
  "url": "http://127.0.0.1:4173/",
  "mode": "mobile",
  "runs": 3,
  "threshold": 90,
  "scores": {
    "performance": 99,
    "accessibility": 93,
    "best-practices": 96,
    "seo": 92
  }
}
```

## Gate 6: Governance + Tracking Runtime Wiring
Status: PASS

```json
{
  "configVersion": "1.1.0",
  "changelogHeader": "## 1.1.0",
  "pushlogsTraceMode": "legacy-prompt-id",
  "requiredEvents": [
    "view_cart",
    "add_to_cart",
    "begin_checkout",
    "whatsapp_click"
  ],
  "eventLocations": {
    "view_cart": [
      "src/App.tsx",
      "src/App.tsx"
    ],
    "add_to_cart": [
      "src/App.tsx"
    ],
    "begin_checkout": [
      "src/App.tsx"
    ],
    "whatsapp_click": [
      "src/App.tsx"
    ]
  }
}
```

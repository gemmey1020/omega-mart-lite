# GATES FAIL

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
Status: FAIL
Message: LIGHTHOUSE_THRESHOLD_FAILED

```json
{
  "threshold": 90,
  "medianScores": {
    "performance": 98,
    "accessibility": 93,
    "best-practices": 96,
    "seo": 83
  },
  "failureReasons": [
    "seo median 83 is below 90"
  ]
}
```

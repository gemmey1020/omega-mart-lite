# CONFIG_VERSIONING.md

## configVersion

- `configVersion` is mandatory in store.config.json.
- Hard fail if missing or unsupported.

## SemVer

- MAJOR: breaking schema changes (rename/remove keys)
- MINOR: new optional keys/features
- PATCH: non-breaking fixes / defaults

## Change Control

Any schema/key change requires:

1. bump configVersion
2. update CHANGELOG.md
3. update config.schema.json

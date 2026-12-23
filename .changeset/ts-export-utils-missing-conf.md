---
"@vitessce/export-utils": patch
---

Make `decodeURLParamsToConf` throw a descriptive error, instead of a `TypeError`, when the URL params do not contain a `vitessce_conf` param.

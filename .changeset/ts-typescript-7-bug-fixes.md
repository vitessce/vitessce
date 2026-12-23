---
"@vitessce/config": patch
"@vitessce/gl": patch
"@vitessce/spatial-three": patch
"@vitessce/spatial-utils": patch
---

Fix type declarations that imported types from paths that the packages do not export, such as `@vitessce/config/dist-tsc/VitessceConfig.js`, which consumers could not resolve. The declarations now import these types from the package entries.

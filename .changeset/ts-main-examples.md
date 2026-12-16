---
"vitessce": patch
"@vitessce/dev": patch
"@vitessce/comparative": patch
"@vitessce/launcher": patch
---

Convert the `vitessce`, `@vitessce/dev`, `@vitessce/comparative` and `@vitessce/launcher` packages, and the example configs and plugins, to TypeScript. `@vitessce/comparative` exports the `ControlledComparativeProps` type. Its config helpers take and return the `ViewConfig` type of `@vitessce/vit-s`, and `getBiomarkerSelection` ignores a `biomarkerSelection` prop that is not a `{ label, nodeType }` object. The `create-view` script writes the example config as TypeScript.

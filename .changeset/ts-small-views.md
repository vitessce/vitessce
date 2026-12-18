---
"@vitessce/schemas": patch
"@vitessce/all": patch
"@vitessce/plugins": patch
"@vitessce/vit-s": patch
"@vitessce/constants-internal": patch
"@vitessce/gl": patch
"@vitessce/utils": patch
"@vitessce/sets-utils": patch
"@vitessce/spatial-utils": patch
"@vitessce/tooltip": patch
"@vitessce/vega": patch
"@vitessce/description": patch
"@vitessce/status": patch
"@vitessce/link-controller": patch
"@vitessce/feature-list": patch
"@vitessce/genomic-profiles": patch
"@vitessce/obs-sets-manager": patch
"@vitessce/layer-controller": patch
---

Convert the tooltip, vega, description, status, link-controller, feature-list, genomic-profiles, obs-sets-manager and layer-controller packages to TypeScript. The base coordination type defaults and zod schemas move from `@vitessce/all` to `@vitessce/schemas`, which exports `baseCoordinationTypeDefs` and the `CoordinationValueOf`, `CoordinationValues`, `CoordinationValuesFor` and `CoordinationSettersFor` types. The coordination hooks in `@vitessce/vit-s` return values and setters typed by those schemas, and the data hooks accept a `null` dataset. `@vitessce/vit-s` exports the `ViewProps` type, whose `theme` prop is now required. The spatial layer schemas type channel `selection` values and the `xSlice`, `ySlice` and `zSlice` ranges as numbers. `@vitessce/gl` types `getDefaultInitialViewState`, and `@vitessce/spatial-utils` exports its image loader types. The unused `variablesPluralLabelOverride` prop of the feature list is removed from its documentation.

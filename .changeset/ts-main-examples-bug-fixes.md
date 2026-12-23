---
"@vitessce/launcher": patch
"@vitessce/biomarker-select": patch
---

Fix the launcher's URL parameter errors, which threw instead of being returned: a parameter given as both a query and a hash parameter, or more than one of the `example`, `config` and `source` parameters, now shows an error in the launcher. Fix the missing React keys of the sample group options in the biomarker select view.

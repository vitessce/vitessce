---
"docs": patch
---

Fix docs site styling regressions (primary color, "Load from editor" button size, highlighted code line colors) by disabling the Docusaurus v4 `useCssCascadeLayers` future flag, which let the theme CSS override custom styles.

---
"@vitessce/vit-s": patch
---

Fix a single (string) meta-coordination scope being split into characters when auto-initialization merges coordination into a view. Fix `useComplexCoordinationSecondary` throwing a `TypeError` for single (string) layer or channel scopes. Fix a new image channel getting its max resolution value in the scope of its opacity value. Fix `initStrategy: "auto"` mutating the view config object that was passed in. Fix the grid row height being `NaN` when `rowHeight` is omitted, and the grid reporting every view as changed on each layout change. Fix the generated alt text listing empty entries for view types without a description. `createLoaders` and `useAsyncFunction` now throw a descriptive error for unregistered file types and async functions.

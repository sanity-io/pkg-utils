---
"@sanity/pkg-utils": minor
"@sanity/tsdown-config": minor
---

feat: `tsdoc: {apiReport: true}` compares a committed API report per export during builds and `pkg check`, and fails on missing or changed reports, or on an export whose declaration file is missing. Create or accept reports with `pkg build --update-api-report`, or with `updateApiReport` in tsdown-config.

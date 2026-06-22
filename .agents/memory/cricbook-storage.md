---
name: CricBook storage platform split
description: expo-sqlite fails on web with a WASM resolution error; solution is Metro platform-specific file split
---

expo-sqlite v56 fails on web with:
`Unable to resolve "./wa-sqlite/wa-sqlite.wasm"`

**Why:** expo-sqlite's web implementation imports a WASM binary that Metro can't resolve in the Expo web build.

**How to apply:** Create `lib/db.web.ts` with a localStorage-based `StateStorage` implementation that mirrors the `sqliteStorage` export from `lib/db.ts`. Metro automatically prefers `.web.ts` over `.ts` for web builds. No code changes needed in store.ts — it just imports `./db` and Metro resolves the right file per platform.

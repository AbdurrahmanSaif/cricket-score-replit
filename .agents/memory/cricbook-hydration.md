---
name: CricBook zustand hydration pattern
description: zustand v5 persist onRehydrateStorage fires asynchronously even for synchronous storage; workaround for HydrationGate spinner
---

Setting `_hydrated: false` in initial state and relying on `onRehydrateStorage` to set it `true` causes the app to spin forever.

**Why:** zustand v5 persist calls the `onRehydrateStorage` callback asynchronously (scheduled as a microtask/Promise) even when the storage adapter's `getItem` is synchronous. The component has already rendered with `_hydrated: false` and the gate blocks forever if the callback hasn't fired yet.

**How to apply:** Initialize `_hydrated: true` in `INITIAL_STATE`. Both storage adapters (expo-sqlite sync and localStorage) are ready before the first render, so there is no flash of empty content to protect against. Remove or simplify any HydrationGate that relies on this flag.

# CricBook

A complete ball-by-ball cricket scoring mobile app built with Expo SDK 54. Offline-first, no backend, no auth.

## Run & Operate

- Expo workflow auto-starts: `pnpm --filter @workspace/mobile run dev`
- Scan QR in Expo Go to run on device, or view web preview in the Replit preview pane

## Stack

- Expo SDK 54, expo-router v6, TypeScript
- State: Zustand v5 + immer produce
- Persistence: expo-sqlite (native) / localStorage (web) — platform-split via `lib/db.ts` + `lib/db.web.ts`
- Icons: @expo/vector-icons (Feather) + expo-symbols (SF Symbols on iOS)
- Fonts: Inter (via @expo-google-fonts/inter)
- Styling: StyleSheet (NO NativeWind)

## Where things live

```
artifacts/mobile/
  app/
    _layout.tsx               Root layout: HydrationGate + Stack screens
    (tabs)/
      _layout.tsx             3-tab bar: Matches / Teams / Players
      index.tsx               Matches list with live/completed sections
      teams.tsx               Teams CRUD
      players.tsx             Players CRUD with team filter
    match/
      new.tsx                 5-step wizard: teams → settings → XI → openers
      [id].tsx                Live scoring screen (full ball-entry state machine)
    scorecard/[matchId]/[slug]/[activeTab].tsx  Read-only batting/bowling/info scorecard
    player/[id]/stats.tsx     Career stats aggregation
  lib/
    types.ts                  All data models (Match, InningsState, Ball, Player, Team, …)
    calc.ts                   Pure scoring functions (batterStats, bowlerStats, oversString, …)
    utils.ts                  ID generation, slug helpers
    db.ts                     expo-sqlite synchronous storage adapter (native)
    db.web.ts                 localStorage storage adapter (web — Metro platform split)
    store.ts                  Zustand store: 30+ actions, immer produce, persist middleware
  constants/
    colors.ts                 Dark cricket theme (light + dark keys)
  hooks/
    useColors.ts              Dark-mode-aware color hook
```

## Architecture decisions

- **Offline-first**: All state lives in Zustand persisted to SQLite (native) or localStorage (web). No network calls.
- **Platform-split storage**: `lib/db.ts` (expo-sqlite) vs `lib/db.web.ts` (localStorage). Metro resolves `.web.ts` automatically.
- **`_hydrated: true` by default**: Since both storage adapters are synchronous, the store is ready before first render. No async hydration gate needed.
- **Immer produce throughout**: All store mutations use `produce()` for safe immutable updates.
- **`Ball._pre` field**: Each ball snapshot stores pre-ball state for reliable undo.

## Product

- Create matches between any two teams with custom overs, toss, and playing XI
- Ball-by-ball scoring: runs (0–6), wides, no-balls, byes, leg-byes, wickets (6 types), swap strike
- Live score display: RR, required rate, target, over-by-over ball visualization
- Undo last ball (full state restoration from `_pre` snapshot)
- Full scorecard: batting + bowling + match info tabs
- Player career stats: batting average/SR/high score, bowling average/economy/best figures
- Teams and Players management with CRUD

## User preferences

- StyleSheet only (no NativeWind)
- Dark cricket theme: background `#071407`, primary green `#4ADE80` (dark) / `#166534` (light)

## Gotchas

- `expo-sqlite` v56 has a WASM issue on web → use `lib/db.web.ts` with localStorage
- Do NOT run `pnpm dev` at workspace root; use the workflow
- `isLiquidGlassAvailable()` from `expo-glass-effect` gates the iOS 26 NativeTabs layout
- Wide penalty and no-ball penalty default to 1 run (per cricket rules, not spec default of 0)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

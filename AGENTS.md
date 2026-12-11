# Working on BattleShips

Use Node 24 and the pnpm version in `package.json`. Install with `pnpm install --frozen-lockfile`. Run `pnpm dev` to start Vite with the room API.

## State ownership

- **Live matches.** The room service in `server/rooms.ts` owns membership, roles, fleets, and results. Implement commands there, validate them on the server, and return the caller's permitted `RoomView`. Share domain types and pure rules through `src/room-types.ts` and `src/fleet.ts`. The Worker in `server/worker.ts` routes requests to the match’s Durable Object, which persists state and applies commands transactionally.
- **Client snapshot.** `src/hooks/use-room.ts` manages one private server snapshot per room with TanStack Query. Send commands through its `change` handler and pass the resulting data and callbacks to child components. Room event subscriptions, snapshot reads, and commands use `src/room-client.ts`. Preserve the existing guard against stale reads overwriting command responses. Derive values such as the current crew and readiness from the snapshot.
- **UI state.** Keep drafts, selections, and pending feedback in React state at their nearest owner. Lift the value to a common parent when multiple components need it. Pixi renders values supplied by React. Keep match data out of browser storage and additional client stores.
- **Device persistence.** Use `src/device-storage.ts` for device preferences and the cross-tab test signals managed by `src/testing-session.ts`. Use `src/room-client.ts` for tab-scoped guest identity and room resumption. Preserve existing storage keys and invite URLs when changing either adapter.

## Verification

Run `pnpm check` before handoff. It checks Biome formatting, imports, and lint rules, then runs TypeScript and the room tests. Use `pnpm fix` for formatting and safe fixes. Review the diff and resolve remaining diagnostics at their source. Run `pnpm build` to verify the production bundle. Keep the frozen lockfile in sync with dependency changes.

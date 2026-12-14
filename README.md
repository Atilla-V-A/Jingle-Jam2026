# Aurora-26 · NOVA Mission Control 🎄🚀
URL = https://jingle-jam.vercel.app/
**Jingle Web Jam 2026 — Mission: Home for Christmas**

24 December, 22:00 UTC. Four astronauts on Aurora-26 want to be home for Christmas, but the station's power, life support and attitude control have failed and the capsule can't separate. You are mission control on Earth, flying the repair drone **ELF-1** through the station with three micro-bots on board. Talk to **NOVA**, the station AI, move between rooms, assign bots to repairs and separate the capsule within 360 sim-minutes.

## How to play

1. Start in the **Cockpit**. Open the **Console** and let NOVA diagnose the alarms.
2. **Travel** between rooms (route HUD at the top left, or "Travel here" in a room view). Every corridor costs 10 sim-minutes, and oxygen drains the whole time.
3. On a task card, pick a **bot**: SPARK (electrical), PATCH (mechanical) or SCOUT (diagnostics & calibration). Finish the short mini-game.
4. Every fixed system lights an ornament. When all four are lit and the final check is done, go back to the cockpit and **separate**.
5. Invalid commands cost nothing and explain why. Undo and Reset are always available. The sim clock only moves on tasks and trips.

The mission scheme (rooms, tasks, numbers, best route) is in [MISSION_SCHEME.md](MISSION_SCHEME.md).

## Code map

| Path | What it is | Edit when… |
|---|---|---|
| `src/space_station.json` | **All mission numbers**: rooms, corridors, tasks, costs, parts, resources | tuning the game |
| `src/sim/engine.ts` | Pure rules: travel, task validation, costs, departure check | changing a rule |
| `src/sim/planner.ts` | Fastest route from any state; drives spare time, NOVA hints, doomed-run warning | rarely |
| `src/nova/advisor.ts`, `chat.ts` | Miku's wording (the station AI, called NOVA in the dataset) and keyword intents | changing what Miku says |
| `src/store/useMission.ts` | Zustand store: `run`, `travel`, `undo`, `reset`, `depart` | wiring a new UI |
| `src/minigames/MinigameModal.tsx` | `GAMES` table: task id → mini-game | swapping mini-games |
| `src/cockpit/` | Cockpit page: artwork, live screens fitted into the painted bezels (`layout.ts`), Miku hologram, chat, console | moving screens, new cockpit art |
| `src/station/RoomPage.tsx` | One full page per station room (Power Core, Life Support, Navigation, Capsule Port); no AI there | room layout and look |
| `src/station/StationMap.tsx` | Clickable station map + Christmas ornaments (used on the cockpit monitor and room pages) | changing the map |
| `src/nav.ts`, `src/sound.ts` | `goTo(view)`: moves ELF-1 between rooms behind a door transition with a synthesized door sound | transitions, sounds |
| `src/rooms.ts` | Room views (labels, icons, which tasks they show) | adding a room |

A first-person or 3D front end only needs the store: `useMission.getState().travel('power')`, `.run('spark', 'power_fix')`, and `state.location` / `checkLaunch(state)` to read status.

## Running

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # engine, planner, NOVA and render tests
npm run build
```

### NOVA free chat (optional, free)

```bash
cp .env.example .env.local
# put GROQ_API_KEY=... in .env.local (https://console.groq.com/keys)
```

Add the same variable under Vercel → Settings → Environment Variables when deploying. The key stays server-side and never reaches the browser. Any OpenAI-compatible endpoint works; see `.env.example` for Gemini. Without a key NOVA answers from its rule engine.

## Tech

React 19 · Vite · TypeScript · Zustand · Tailwind CSS · Framer Motion · Vitest · Vercel Functions

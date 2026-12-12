# Mission scheme

A 10–20 minute run: 5 rooms, 8 required tasks, 1 choice, 1 optional task. All numbers live in `src/space_station.json`; `npm test` re-checks the balance below after any change.

## Map (10 sim-min per corridor)

```
 [Cockpit] ── [Power Core] ── [Life Support]
                   |
              [Navigation] ── [Capsule Port]
```

The Power Core is the hub. Life Support and the Capsule Port are dead ends, so visiting them too early costs a round trip.

## Tasks

| # | Room | Task | Mini-game | Bot | Min | Energy | Battery | Part | Unlocked by |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Cockpit | Diagnose alarms | Pick the root-cause alarm | NOVA | 15 | 0 | – | – | start |
| 2 | Power Core | Scan the fuse bays | Find the faulty bay | SCOUT | 25 | 5 | 10 | – | 1 |
| 3 | Power Core | Fix the power bus | Cable matching | SPARK | 35 | 25 | 20 | fuse | 2 → **Power fixed** |
| 4 | Life Support | CO₂ filter: **fast** / **eco** | Part swap | PATCH | 30 / 55 | 30 / 15 | 20 / 25 | filter | Power → **Life fixed** |
| 5 | Navigation | Replace control board | Repeat the light pattern | SPARK | 50 | 35 | 25 | board | Power |
| 6 | Navigation | Calibrate gyroscope | Dial to 1° and hold | SCOUT | 25 | 10 | 15 | – | 5 → **Attitude fixed** |
| 7 | Capsule Port | Fix release clamp | Torque timing | PATCH | 25 | 10 | 15 | seal | Attitude → **Clamp fixed** |
| 8 | Capsule Port | Final capsule check | Checklist | SCOUT | 25 | 5 | 10 | – | all 4 fixed |
| 🚀 | Cockpit | Separate & go home | – | – | 0 | 0 | – | – | 8, ELF-1 in the cockpit |
| ★ | Cockpit | Restore comms & family messages (optional) | Cable matching | SPARK | 20 | 10 | 10 | cable | Power |

## Resources

- **Time:** 360 sim-min to separate, then a fixed 120-min trip (arrival by 06:00 UTC). Only tasks and trips move the clock.
- **Energy:** 160, at least 30 at departure. Only tasks spend it.
- **O₂:** 500, at least 60 at departure. Drains 2/min until life support is fixed, then 0.5/min, during tasks **and** trips.

## Balance

| Route | Departs | Spare | Energy | O₂ |
|---|---|---|---|---|
| Best route, fast filter | 310 | 50 | 40 | 157.5 |
| Best route, eco filter | 335 | 25 | 55 | 107.5 |
| Best + comms at the end | 330 | 30 | 30 (at the limit) | 147.5 |
| Wasted trip to Life Support at the start | 350 | 10 | 40 | ~77 |
| Navigation and Capsule Port before Life Support | – | – | – | ❌ runs out |

Best route: Cockpit (1) → Power Core (2, 3) → Life Support (4) → Navigation (5, 6) → Capsule Port (7, 8) → Cockpit → separate.

## How bad routes are signalled

1. **Spare-time bar** (route HUD + forecast screen): best possible departure from the current state vs the deadline, computed by `planner.ts`.
2. **NOVA after every trip:** "Nothing to do here yet: …" and "That detour cost N min. Spare time: M min."
3. **Locked task cards** list every missing requirement; trying costs nothing.
4. **Doomed run:** when no route can get the crew home, NOVA says so and suggests Undo/Reset.

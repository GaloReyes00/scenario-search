# simple-stack

The "start simple" version of a real backend architecture:

```
                        ┌──────────────────┐
                   ┌──> │  API  (port 4001) │ ──┐
  you ──> control  │    └──────────────────┘   │     ┌──────────┐
          plane ───┤                           ├──>  │ data.db  │  (SQLite)
        (port 3000)│    ┌──────────────────┐   │     └──────────┘
                   └──> │  API  (port 4002) │ ──┘
                        └──────────────────┘
```

- **API** — Express, CRUD for `tasks` (`api/server.js`)
- **Database** — SQLite, a single file `data.db`, created automatically (`api/db.js`)
- **Control plane** — a ~90-line reverse proxy in plain Node that health-checks
  both API instances every 3s and round-robins requests between them
  (`control-plane/proxy.js`)

## Setup (once)

```bash
cd simple-stack
npm install
```

## Run it (3 terminal tabs)

```bash
npm run api1     # tab 1 — API instance on port 4001
npm run api2     # tab 2 — API instance on port 4002
npm run proxy    # tab 3 — control plane on port 3000
```

## Try it (tab 4)

All requests go to the **proxy** on port 3000 — never to the APIs directly:

```bash
# create a task
curl -X POST localhost:3000/tasks -H 'Content-Type: application/json' \
     -d '{"title":"my first task"}'

# list tasks — run this a few times with -i and watch
# the X-Served-By header alternate between api-4001 and api-4002
curl -i localhost:3000/tasks

# mark task 1 done
curl -X PUT localhost:3000/tasks/1 -H 'Content-Type: application/json' \
     -d '{"done":true}'

# delete task 1
curl -X DELETE localhost:3000/tasks/1
```

## The fun experiment

While curling `localhost:3000/tasks` repeatedly, press **Ctrl+C in tab 1**
(killing api-4001). Within ~3 seconds the proxy logs `api-4001 is DOWN` and
every request goes to api-4002 — no errors for the client. Start it again
(`npm run api1`) and it rejoins the rotation automatically. That's the whole
point of a control plane.

## API reference

| Method | Path       | Body                          | Result             |
|--------|-----------|-------------------------------|--------------------|
| GET    | /health    | —                             | instance status    |
| GET    | /tasks     | —                             | all tasks          |
| GET    | /tasks/:id | —                             | one task           |
| POST   | /tasks     | `{"title": "..."}`            | created task (201) |
| PUT    | /tasks/:id | `{"title": "...", "done": true}` | updated task    |
| DELETE | /tasks/:id | —                             | 204                |

## Where to go next

1. Add a third API instance (one line in `BACKENDS` + `PORT=4003 node api/server.js`)
2. Swap SQLite for MySQL (only `api/db.js` changes — the proxy doesn't care)
3. Give the proxy weighted routing or least-connections instead of round-robin
4. Add per-backend request counters and a `GET /stats` endpoint on the proxy

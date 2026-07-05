# OverTheHorizon

Network anomaly detection and threat intelligence platform.

> This README reflects the *currently verifiable* capabilities from the backend code in this repository (REST APIs, health check, WebSocket event streaming/subscriptions, and the detection/alert pipeline).

## Features (implemented)

### Event ingestion & monitoring (backend)
- REST endpoints for events and sources:
  - `GET /api/events`
  - `GET /api/sources`
- WebSocket endpoint for live event updates and filtered subscriptions.

### Real-time live updates (WebSocket)
- Socket.IO server supports room subscriptions via the `subscribe` event.
- On subscription, clients receive an `initial-events` payload containing the most recent events:
  - last 1 hour
  - ordered by timestamp desc
  - limited to 50 rows
- Server also supports `unsubscribe`.

### Detection & alerting (rules + engines)
- Detection rules are loaded from the database table `detection_rules` (enabled rules only).
- For each event, the backend:
  1. Evaluates enabled rule conditions.
  2. Runs enabled detection engines:
     - `routing` (includes event types like `bgp_hijack`, `bgp_leak`)
     - `latency` (includes `latency_spike`)
     - `scanning` (includes `port_scan`, `web_scan`)
     - `outage` (includes `outage`, `connectivity_loss`)
     - `attack` (includes `ddos`, `malware`, `phishing`, `intrusion`)
- When a detection matches, the backend creates an alert in `alerts` with `status = 'pending'`.

### Health check
- `GET /health` returns a JSON payload including service connection status (database/redis/kafka).

## API overview

- `GET /health`
- `GET /api/events`
- `GET /api/sources`
- `GET /api/analytics`
- `GET /api/alerts`

(Exact request/response schemas depend on controller implementations; see the controller files under `backend/src/api/controllers/`.)

## WebSocket (Socket.IO) usage

- The server expects JWT authentication via `socket.handshake.auth.token` (JWT validation uses `JWT_SECRET`).
- After connecting, the client can call:
  - `socket.emit('subscribe', filters)`
  - `socket.emit('unsubscribe', filters)`

Subscription filters supported by the backend:
- `filters.eventTypes` → joins `type:<eventType>` rooms
- `filters.severity` → joins `severity:<severity>` rooms
- `filters.country` → joins `country:<country>` room
- All clients also join `all-events`

## Quick Start

This repo is run via Docker Compose and `make`.

```bash
# Copy env (if present in your checkout)
cp .env.example .env

# Start the stack
make up
```

- Backend server runs on `PORT` (default `5000`).
- Web clients typically use `FRONTEND_URL` for CORS/socket origin.

## Pending / Verification

The following items are *not fully verifiable* from the files I inspected in this pass, or the referenced docs appear missing:

- Frontend dashboard routing and exact UI pages/ports.
- The existing README’s prior link to `docs/architecture/overview.md` is not present in this checkout; add/restore that doc if you want the architecture section to be accurate.
- Which ingestion pipelines/datasets are currently wired end-to-end (ingestion implementations exist in the repo, but the README has not been validated against them in this update).

## License

MIT


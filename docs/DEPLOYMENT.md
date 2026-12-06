# FLUX — Deployment

> No cloud account, domain, or production environment is claimed to exist.
> This document describes local development (implemented as Compose
> scaffolding) and the target cloud outline (not provisioned).

## 1. Local development — Docker Compose

Prerequisites: Docker + Docker Compose v2, Node 20+ (for running tests /
tooling outside containers), Android Studio (for the app — §4).

Expected layout (backend agent owns `backend/`, Android agent owns
`android/`; this doc describes the contract between them):

```
flux/
  docker-compose.yml        # backend + postgres/postgis + redis (+ mocks)
  backend/                  # Node/TypeScript Express service, Dockerfile
  android/                  # Kotlin/Compose app
  docs/
```

Compose services:

| Service | Image / build | Port (host) | Notes |
|---|---|---|---|
| `db` | `postgis/postgis:16-3.4` | 5432 | Volume `flux_pgdata`; init SQL enables PostGIS and creates the dev DB |
| `redis` | `redis:7-alpine` | 6379 | Pub/sub + cache; no persistence needed in dev (`--save '' --appendonly no`) |
| `backend` | build `./backend` | 3000 | `npm run dev` (watch) in dev profile; env from `.env` (copy `.env.example`, never commit a real `.env`) |
| `mock-euroacts`, `mock-poleposition`, `mock-signal-api` | backend dev tooling | 4011–4013 | Profile `mocks`: `docker compose --profile mocks up` |
| `mailhog` (optional) | `mailhog/mailhog` | 8025 UI | Profile `devtools`; catches dev email instead of sending real mail |

Bring-up:

```bash
cp backend/.env.example backend/.env   # fill local-only values
docker compose up -d db redis
docker compose up backend              # runs migrations on boot in dev
docker compose --profile mocks up -d   # optional adapter mocks
curl http://localhost:3000/health      # expect {"status":"ok", ...}
```

Seed data (dev only): the backend seed script creates one demo user per
role (`dancer@`, `venue@`, `producer@`, `admin@` `@flux.local`) and a
handful of NYC gigs across boroughs. Seed credentials are printed by the
seed script for local use only and must never be used outside local dev.

Reset: `docker compose down -v` deletes the local database volume.

Environment variables (names only — values live in `.env`, never in docs):

`DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
`PORT`, `CORS_ORIGINS`, `MAPS_API_KEY` (empty = placeholder maps),
`ESCROW_MODE` (`sandbox` — the only supported value in V1),
`FCM_*` (unset in V1 — push not live), `SIGNAL_LLM_*` (unset — LLM seam
unused), `OCR_PROVIDER` (`test` in V1).

## 2. Android build (local)

```bash
cd android
./gradlew assembleDebug        # debug APK
./gradlew test                 # unit tests
```

- Point the debug build at the local backend via the build config /
  `local.properties` base-URL entry documented in `android/` (emulator:
  `10.0.2.2:3000` reaches the host).
- Release signing requires a keystore that is **not** in the repo; no
  Play Store submission is part of V1.

## 3. CI/CD

GitHub Actions workflow: `.github/workflows/ci.yml` (this packet).

- **backend job** — on push/PR: Node 20, `npm ci`, `npm test` (plus build/
  typecheck if the backend defines those scripts — the workflow runs test
  as the gate; keep the workflow in sync with `backend/package.json`).
- **android job** — JDK 17, Gradle cache, `./gradlew assembleDebug`
  (and unit tests if configured in the Android project).
- CI is a *build/test gate*, not a deploy pipeline in V1. There is no
  automatic production deployment.

Target release flow (when a cloud environment exists):

1. Merge to `main` → CI green → build backend container image, tag with
   commit SHA, push to the registry (ECR or Artifact Registry).
2. Manual promotion step (human approval) → deploy to staging → smoke
   tests (health, login, gig create → fanout, sandbox escrow fund/release).
3. Manual promotion → production, rolling update, DB migrations run as a
   one-off job *before* the new backend starts; migrations must be
   backward-compatible with the previous release (expand → migrate →
   contract).

## 4. Cloud outline — AWS (primary outline)

| Concern | AWS choice | Notes |
|---|---|---|
| Compute | ECS Fargate (backend + WS gateway as separate services) | Gateway needs sticky sessions at the ALB (or shared-state design from `ARCHITECTURE.md §4`) |
| DB | RDS PostgreSQL 16 + PostGIS | Multi-AZ in prod; automated backups, 7-day PITR minimum |
| Cache / pub-sub | ElastiCache Redis | Same instance family for cache + pub/sub in V1 scale |
| Object storage | S3 (private) | Separate buckets: media, verification docs, signal raw payloads; signed URLs only |
| Secrets | Secrets Manager / SSM Parameter Store | No secrets in task definitions or images |
| TLS / edge | ACM + ALB (HTTPS/WSS) | HSTS; WS idle timeout tuned ≥ heartbeat ×3 |
| Logs / metrics | CloudWatch Logs + metrics | Structured JSON logs from backend |
| Push (future) | FCM (Android) via backend | Not live in V1 |

## 5. Cloud outline — GCP (alternative)

| Concern | GCP choice |
|---|---|
| Compute | Cloud Run (backend) + Cloud Run / GKE for the WS gateway if long-lived connections need it (Cloud Run websocket timeouts must be validated first) |
| DB | Cloud SQL PostgreSQL + PostGIS |
| Cache / pub-sub | Memorystore Redis |
| Object storage | Cloud Storage (private buckets, signed URLs) |
| Secrets | Secret Manager |
| Registry / CI deploy | Artifact Registry + Cloud Build or GitHub Actions with Workload Identity Federation |

Pick **one** cloud for the first real deployment; the outline is kept for
both because no account/billing decision has been made. Running both is a
non-goal.

## 6. Environments

| Env | Purpose | Data |
|---|---|---|
| local | Developer Compose stack | Seed/fake only |
| staging (future) | Pre-release checks, adapter mock + sandbox integrations | Fake + consented test accounts only — never a copy of production PII |
| production (future) | Live service | Real data; backups, audit log, takedown/SLA timers active |

## 7. Operational basics (pre-production checklist)

- [ ] Migrations tested up *and* down on a staging copy
- [ ] Backup restore actually rehearsed (an untested backup is not a backup)
- [ ] `/health` + dependency health (DB, Redis) wired to the platform checker
- [ ] Log redaction verified: no passwords, tokens, or safety-location data
      in logs (see `COMPLIANCE.md §5.3`)
- [ ] `ESCROW_MODE=sandbox` banner visible in admin UI in every non-live
      environment — and in production until a real processor is contracted
- [ ] Source Registry reviewed before any T3 source is enabled

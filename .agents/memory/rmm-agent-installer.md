---
name: RMM agent self-installer
description: How the RMM dashboard generates one-command install scripts for the monitoring agent
---

The RMM platform's `agent/rmm-agent.mjs` is a generic, secret-free script. Per-device
installers are generated server-side (`GET /api/devices/:id/installer?platform=linux|windows`)
with the server URL and that device's registration key baked in, so running the
downloaded script does everything unattended: installs Node if missing, downloads
the agent, and registers it as a systemd service (Linux) or a SYSTEM-level
Scheduled Task with auto-restart (Windows) — no manual config editing.

**Why:** the user wants zero manual setup — download and run, already working.

**How to apply:**
- The agent file is served publicly (no auth) at `GET /api/agent/rmm-agent.mjs` since it has no secrets; only the generated installer (which embeds the registration key) requires `requireAuth`.
- Server URL for the installer must be derived dynamically from the incoming request (`x-forwarded-proto` + `host` header), never hardcoded — the artifact proxy means the externally reachable domain differs between dev and production, and only the request itself knows which one was used to reach it.
- File path resolution for reading `agent/rmm-agent.mjs` from within the API server cannot rely on `process.cwd()` — it differs between `tsx` dev (cwd = `artifacts/api-server`) and the production build (cwd = repo root, since it's launched as `node artifacts/api-server/dist/index.mjs`). Resolve relative to `import.meta.url` with multiple fallback candidates instead.

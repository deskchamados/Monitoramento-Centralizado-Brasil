---
name: RMM Windows one-liner installer (irm | iex)
description: Why the RMM Windows agent installer needed a public key-authed endpoint and self-elevation
---

Users running the Windows installer often paste the whole script's text directly into an
interactive PowerShell prompt instead of saving+running it as a `.ps1` file. In that mode,
`exit`/`Write-Error` inside an `if` block only unwinds that block, not the "script" (there is
no script — each pasted line is its own top-level statement), so admin checks and Node-install
failure checks silently do NOT abort execution like they would in a real script file. This is
also exactly the shape of a `irm <url> | iex` one-liner — same non-file, streamed-into-current-session execution model.

**Why:** an unelevated run then fails later (Machine-scope env vars, Scheduled Task
registration) with confusing low-level errors instead of a clean early stop, and the user has
no saved `.ps1` file to just re-run elevated.

**How to apply:**
- For any Windows install script meant to be run via copy-paste or `irm | iex`, don't just error-and-exit on missing elevation — self-relaunch: detect non-admin, `Start-Process powershell -Verb RunAs -ArgumentList @("-Command", "irm '<canonical install URL>' | iex")`, then `exit 0`. Always re-fetch from the canonical URL rather than relying on `$MyInvocation`, since that works identically whether the current instance came from a file or a pipe.
- After an MSI install via `msiexec /quiet`, the current process's `$env:Path` is stale — refresh it from `[Environment]::GetEnvironmentVariable("Path","Machine"|"User")`, don't just append an assumed path.
- To let a one-liner run without any browser session, add a public endpoint authenticated by a per-resource secret in the query string (e.g. `?key=<registrationKey>`) rather than requiring a Bearer header — the target machine has no login. Keep this alongside (not instead of) the authenticated download/dashboard-only variant.

---
name: RMM WebSocket auth pattern
description: Browser WebSocket cannot set Authorization headers; use token query param for WS auth in Replit proxy environment.
---

## Rule
Browser `WebSocket` API does not support custom headers. Pass JWT as a query parameter for authentication.

**Client (frontend)**:
```ts
const token = localStorage.getItem('rmm_token');
const tokenParam = token ? `?token=${encodeURIComponent(token)}` : '';
const wsUrl = `${protocol}//${window.location.host}/api/ws${tokenParam}`;
const ws = new WebSocket(wsUrl);
```

**Server (ws handler)**:
```ts
function extractTokenFromRequest(req: IncomingMessage): string | null {
  // Authorization header (native WS clients)
  const authHeader = req.headers["authorization"];
  if (authHeader?.startsWith("Bearer ")) return authHeader.slice(7);
  // Query string (browser)
  const url = new URL(req.url ?? "", "http://localhost");
  return url.searchParams.get("token") ?? null;
}
// On connection: verify token, close with 1008 if invalid
```

**Why:** Replit proxy + browser security model blocks custom WS headers. Query param is the standard fallback for browser WS auth.

**How to apply:** Any WebSocket endpoint needing auth should accept both Authorization header and `?token=` query param.

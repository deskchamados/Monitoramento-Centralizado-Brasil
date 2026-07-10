---
name: Express 5 params typing
description: Express 5 types req.params values as string | string[]; must cast before parseInt or string ops.
---

## Rule
In Express 5, `req.params.id` has type `string | string[]`, not `string`. This causes TS2345 errors when passing to `parseInt()`.

**Fix:**
```ts
const id = parseInt(req.params["id"] as string);
```

Or use a sed one-liner to fix in bulk:
```bash
sed -i 's/parseInt(req\.params\.id)/parseInt(req.params["id"] as string)/g' src/routes/*.ts
```

**Why:** Express 5 changed route param typings to allow array values (for multi-value params), even though single `:id` params are always strings at runtime.

**How to apply:** Any Express 5 route that reads `req.params.<name>` and passes it to functions expecting `string` needs this cast.

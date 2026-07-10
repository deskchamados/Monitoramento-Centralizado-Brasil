---
name: RMM AuthProvider placement
description: Design subagent placed AuthProvider outside QueryClientProvider causing "No QueryClient set" crash; correct nesting order.
---

## Rule
`AuthProvider` (which calls `useGetMe` / React Query hooks) **must be inside `QueryClientProvider`** in the component tree.

**Wrong** (design subagent pattern):
```tsx
// Root.tsx — AuthProvider wraps App which has QueryClientProvider inside
<AuthProvider>   // ← crashes: no QueryClient yet
  <App>          // ← QueryClientProvider is here
    ...
  </App>
</AuthProvider>
```

**Correct**:
```tsx
// App.tsx — AuthProvider is nested inside QueryClientProvider
<QueryClientProvider>
  <Router>
    <AuthProvider>  // ← safe: QueryClient exists
      ...
    </AuthProvider>
  </Router>
</QueryClientProvider>
```

**Why:** React Query hooks (`useQuery`, etc.) call `useQueryClient()` internally, which throws if no provider is found above in the tree.

**How to apply:** Whenever a hook provider uses React Query internally, ensure it lives inside `QueryClientProvider`. Check `Root.tsx` / `main.tsx` for providers that wrap App-level providers.

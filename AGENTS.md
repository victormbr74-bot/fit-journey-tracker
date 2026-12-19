# Project architecture
- Use TanStack Start file routes in src/routes and the compatibility shim for existing React Router call sites to preserve navigation behavior during the upgrade.
- Keep the TanStack server entry, request error middleware and root error boundary together so SSR failures are captured and displayed safely.
- Keep design tokens as HSL triplets and map them to Tailwind v4 colors using hsl(var(--token)); the existing accent switcher and inline styles depend on this representation.
- Access social_global_state only through its authenticated read and sync RPCs; direct table access is revoked because private conversations and requests need participant filtering.

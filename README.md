# StallForge Admin

**Decoupled fullscreen admin plugin** for the StallForge commerce kernel.

Medusa/Vendure ship admins that are hard to fully own; this app is a **separate repo** so you can restyle, fork, and extend without fighting the kernel.

## Gaps this closes (vs prior embedded admin)

| Missing before | Now |
|----------------|-----|
| Sidebar / IA | Overview · Products · Inventory · Orders · Payments · Fulfillment · Audit · Settings |
| Fullscreen | `h-dvh` shell, no max-width trim |
| Product CRUD | Add product + variant + stock |
| Order detail | Lines, tax, pay / fulfill / cancel |
| Payments / Fulfillment desks | Dedicated queues |
| Settings | Connection, Users, and Roles tabs |
| Separate repo | `stallforge/stallforge-admin` |

Still kernel-limited (not admin bugs): customers, returns, multi-warehouse stock GET, promotions, regions — need API first.

## Run

```bash
source "$HOME/.cargo/env"

# Terminal 1 — kernel (from stallforge-rust-docs or stallforge clone)
cd /path/to/stallforge
STALLFORGE_SECRET_KEY=dev STALLFORGE_ENV=development cargo run -p stallforge

# Terminal 2 — this admin
cp -n .env.local.example .env.local
pnpm install
pnpm dev --port 3001
```

Open http://localhost:3001. Daily work uses a delegated account. Owner login (`owner@stallforge.dev` / `owner-change-me`) is break-glass recovery, not the everyday sign-in. Seeded demo also includes `user@stallforge.dev` / `user-change-me` on a fresh kernel. Role and user management live in Settings tabs (Connection, Users, Roles).

## Env

```
NEXT_PUBLIC_STALLFORGE_API=http://127.0.0.1:8080
```

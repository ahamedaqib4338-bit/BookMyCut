# SalonConnect

Salon discovery and booking platform for Sri Lanka, being moved from a browser-only demo to Supabase. Logins are real, and the salon list and salon websites come from the database. The admin website builder, owner editing and bookings still use sample data kept in the browser, and payment is simulated.

## Run it

Copy `.env.example` to `.env.local` and fill it in first.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Other scripts: `npm run lint`, `npm run typecheck`, `npm run build`.

Photos load from Unsplash, so presenting needs an internet connection.

## Logins

Logins are real and use Supabase. There are no demo accounts on this branch; the `main` branch keeps the demo with its role switcher.

- **Customers** sign up at `/signup` and are logged in straight away. "Confirm email" must be off in Supabase, under Authentication > Sign In / Providers > Email. On `/account` they can edit their details, change their password or delete their account. Administrators see and suspend them under Admin > Customers.
- **Salon owners** open a private link that an administrator creates under Admin > Owner logins.
- **Administrators** sign up like a customer, then their user ID is added to the `admins` table by hand. They need an authenticator app code at every login.

Until the project has its own email service, Supabase only sends email to members of its own team.

To present the platform, use the `main` branch: it has the role switcher and a walkthrough.

## How salons are added

Only administrators create salons. A salon asks to join on **For Salons**, and the enquiry lands in the admin dashboard. The builder at `/admin/salons/new` collects the business, website, hours, services and team. Publishing needs three verification checks: business registration, owner's identity and premises.

One record then produces the salon's own website (`/s/web-address`), its booking page, its marketplace listing and the owner's login. Owners can edit most of their site, but not the verified name, address or login email.

## How it's organised

```
src/app          Routes: (site) marketplace, s/[slug] salon websites, owner, admin
src/components   UI, grouped by booking, owner and admin
src/data         Sample salons, categories, images and seeded bookings
src/lib/types    Domain model
src/lib/salon-rules  What a salon needs before it can go live
src/lib/actions  Every write (book, approve, edit...)
src/lib/store    Reads and localStorage persistence
src/lib/availability  Slot calculation
```

`src/lib/auth.ts` checks who is signed in on the server, and `src/proxy.ts` keeps logins fresh.

## Prototype rules

- LKR 50 is added per booking. Platform revenue counts confirmed and completed bookings.
- Salons on automatic confirmation offer both Instant and Request booking. Salons on manual approval offer Request only.
- Pending requests hold their time slot. Cancelled and declined bookings release it and count as fully refunded.

## Supabase (in progress)

Logins and the public salon pages are real. The builder, owner editing and bookings still use browser demo data, so changes made there don't reach the public pages yet. They move over stage by stage: see [docs/supabase-plan.md](docs/supabase-plan.md).

- `supabase/migrations` holds every table, access rule and function, in the order they were applied.
- `supabase/seed.sql` loads the sample salons.
- `supabase/tests/access.sql` tries to break the rules as each kind of user, then undoes itself. Run it in the SQL editor after changing a rule. It ends with an error on purpose, and that message contains the results.
- Copy `.env.example` to `.env.local` and fill in the project's URL and publishable key.

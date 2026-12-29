# SalonConnect

Interactive frontend prototype of a salon discovery and booking platform for Sri Lanka. All data is sample data kept in the browser. There is no backend, real sign-in or real payment.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Other scripts: `npm run lint`, `npm run typecheck`, `npm run build`.

Photos load from Unsplash, so presenting needs an internet connection.

## Demo accounts

Use the **Demo** button at the bottom right to switch role, or log in with any password of 6+ characters:

| Role | Email |
| --- | --- |
| Customer | nethmi@salonconnect.demo |
| Salon owner | sandali@salonconnect.demo |
| Administrator | admin@salonconnect.demo |

**Before a presentation**, choose Demo > Reset demo data. Sample appointments are dated relative to the day the data was created, so a reset makes "today" busy again.

## Suggested walkthrough

1. As a guest, search for a salon and book a service at Sandali Hair & Beauty. Choose **Request Booking**.
2. Switch to Salon owner and accept the request.
3. Switch to Customer and see it confirmed. Reschedule or cancel it.
4. Switch to Administrator, open an enquiry and choose **Create website**. Finish the steps and publish, then open the salon's new site.

Two browser windows stay in sync, so the customer and owner can be shown side by side.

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

To add the NestJS and PostgreSQL backend, replace `store.ts` (reads) and `actions.ts` (writes) with API calls. Pricing, slot checks and role permissions must then be enforced on the server; here they only run in the browser.

## Prototype rules

- LKR 50 is added per booking. Platform revenue counts confirmed and completed bookings.
- Salons on automatic confirmation offer both Instant and Request booking. Salons on manual approval offer Request only.
- Pending requests hold their time slot. Cancelled and declined bookings release it and count as fully refunded.

## Supabase (in progress)

The app still runs on browser demo data. The real database is ready and the screens move over stage by stage: see [docs/supabase-plan.md](docs/supabase-plan.md).

- `supabase/migrations` holds every table, access rule and function, in the order they were applied.
- `supabase/seed.sql` loads the sample salons.
- `supabase/tests/access.sql` tries to break the rules as each kind of user, then undoes itself. Run it in the SQL editor after changing a rule. It ends with an error on purpose, and that message contains the results.
- Copy `.env.example` to `.env.local` and fill in the project's URL and publishable key.

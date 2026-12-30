# SalonConnect

Salon discovery and booking platform for Sri Lanka, being moved from a browser-only demo to Supabase. Logins are real. Salons live in the database: administrators create and publish them, owners edit them, and the public pages show them. Haircut bookings and each salon's calendar are in the database too. Inquiries and their chats are still kept in the browser, and payment is simulated.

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

## Practice page for barbers

`/barber` opens the barber's calendar and messages for a sample salon, with no login. It uses only the sample data in that browser, so anyone can try it. It has its own copy of the calendar rules in `src/lib/actions.ts`; the real calendar's are in the database.

## How salons are added

Only administrators create salons. A salon asks to join on **For Salons**, and the enquiry lands in the admin dashboard. The builder at `/admin/salons/new` collects the business, website, hours, services and team. Publishing needs three verification checks: business registration, owner's identity and premises.

The owner's login email is private. The website shows a separate public email, if there is one.

One record then produces the salon's own website (`/s/web-address`), its booking page, its marketplace listing and the owner's login. Owners can edit most of their site, but not the verified name, address or login email.

## How it's organised

```
src/app          Routes: (site) marketplace, s/[slug] salon websites, owner, admin
src/components   UI, grouped by booking, owner and admin. The barber's day is owner/day-calendar
src/data         Sample salons, categories, images and seeded bookings
src/lib/types    Domain model
src/lib/salon-rules  What a salon needs before it can go live
src/lib/diary    Loads bookings and calendars on the server
src/lib/actions  Inquiries, chats and the practice page, in the browser
src/lib/store    Reads and localStorage persistence
src/lib/availability  Slot calculation
```

`src/lib/auth.ts` checks who is signed in on the server, and `src/proxy.ts` keeps logins fresh.

## Prototype rules

- LKR 50 is added per booking. Platform revenue counts confirmed and completed bookings.
- **Haircuts** are paid for and booked at once. **Everything else** starts with an inquiry to a named person. The rule is `isInstant` in `src/lib/availability.ts`; a salon can change it for each service.
- An inquiry opens a chat. The salon accepts with a price, day and time, which holds the time for 24 hours. The customer then pays in the chat, and the booking is confirmed.
- Bookings, unpaid offers, phone bookings, walk-ins and closed time share one calendar per person, so none of them can clash.
- Online booking starts two half-hour slots from the one running now, so barbers keep room for walk-ins. Owners can change this under Settings.
- Cancelled bookings free their time and count as fully refunded.

## Supabase (in progress)

Logins, the public salon pages, the admin website builder, owner editing, enquiries, haircut bookings and the salon's calendar are real. Inquiries and chats are still in one browser, so a salon doesn't see them on another device yet, and a time agreed in a chat isn't held in the database. They move over stage by stage: see [docs/supabase-plan.md](docs/supabase-plan.md).

- `supabase/migrations` holds every table, access rule and function, in the order they were applied.
- `supabase/seed.sql` loads the sample salons.
- `supabase/tests/access.sql` tries to break the rules as each kind of user, then undoes itself. Run it in the SQL editor after changing a rule. It ends with an error on purpose, and that message contains the results.
- Copy `.env.example` to `.env.local` and fill in the project's URL and publishable key.

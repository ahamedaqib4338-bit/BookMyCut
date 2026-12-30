# Moving SalonConnect to Supabase

Goal: salons, logins, photos and bookings are real and shared by everyone, instead of living in one browser. The design and the screens stay as they are.

NestJS is not needed for this. Rules that must not be bypassed live in the database, so a separate backend can be added later without redoing them.

## Setup

- A new Supabase project named `bookmycut`, separate from `salon-general`, in Mumbai (`ap-south-1`).
- All work happens on a `supabase` branch. `main` keeps the working demo until stage 5.
- Every database change is a file in `supabase/migrations`, so it is reviewed and repeatable.
- Keys go in `.env.local`, which is never committed. `.env.example` lists the names only.

## Database

| Table | Holds | Who can read it |
| --- | --- | --- |
| `salons` | Name, web address, description, colours, photos, status | Everyone if live. Otherwise its owner and admins |
| `salon_private` | Registration number, owner's contact details, verification checks | Admins |
| `salon_hours`, `services`, `staff`, `staff_services` | Opening hours, menu, team, who does what | Same as `salons` |
| `profiles` | Customer name, phone, city | That customer and admins |
| `salon_members` | Which login manages which salon | That owner and admins |
| `invitations` | Unused owner links, stored as a hash | Admins, without the hash |
| `admins` | Which logins are administrators | Admins |
| `bookings` | Appointments, with the price and names copied at booking time | That customer, that salon, admins |
| `reviews` | Ratings, each linked to a completed booking | Everyone |
| `enquiries` | Salons asking to join | Admins. Anyone can send one |
| `audit_log` | Who created, verified, published or suspended a salon, and when | Admins. Nobody can edit it |

Differences from the demo:

- A salon gets a permanent internal ID, and its web address becomes a separate field.
- Verification details move out of `salons`, because that table is public.
- Roles come from `admins` and `salon_members`. They are never stored in details a user can edit about themselves.

## Rules the database enforces

Row Level Security is on for every table. On top of that:

1. **No double bookings.** The database refuses two active appointments that overlap for the same staff member, even if two people press Pay at the same moment.
2. **The browser never sets the price.** Booking goes through one database function that looks up the price, adds the LKR 50 fee, checks hours and shifts, and picks the status.
3. **Free times reveal nothing private.** Visitors get the busy times only, never who booked.
4. **Only admins create and publish.** Publishing fails unless all three checks are ticked and the salon has services and staff.
5. **Owners can't change verified details.** Name, address and login email are blocked in the database as well as in the form.
6. **Status changes follow an order.** For example, a customer can cancel a booking but cannot confirm it.

## Logins

| Who | How they get in |
| --- | --- |
| Customer | Signs up with email and password. No email confirmation for now; a code sent to their mobile comes later |
| Salon owner | Opens a private link that an admin creates once the salon is published, and chooses their own password |
| Admin | Added by hand in Supabase, with an authenticator app code required at every login |

There is one login page. The demo role switcher is removed.

Customers can delete their own account after entering their password again. Upcoming appointments are cancelled, and past visits stay in the salon's records without the name. Suspended customers, owners and admins can't do this themselves.

Owner links are copied and sent by the admin, for example over WhatsApp. Each works once, for 7 days, and only with the verified owner's email address. The database keeps a hash of the link, so it can't be read back. A salon has one owner login: when a new owner joins, the previous one loses access.

The public salon pages, the admin builder, enquiries and owner editing use the database. Until stage 4, bookings, chats and the barber's calendar still use the browser. `src/components/session-sync.tsx` joins the logins to it, and `src/lib/browser-salon.ts` matches database services and people to the browser's by name. Both are removed at the end.

## Photos

- One storage area for salon photos, with a folder per salon.
- Everyone can view. Only that salon's owner and admins can add or remove.
- JPG, PNG or WebP up to 5 MB, shrunk in the browser before upload so pages stay fast on slow connections.

## Stages

Each stage is tested before the next one starts.

1. **Database.** Create the project, tables, rules and sample data. Test each rule as a visitor, customer, owner and admin, including attempts to break them.
2. **Logins.** Sign up, log in, password reset, owner invitations, admin codes, protected dashboards.
3. **Salons.** Public pages (done), website builder (done), enquiries (done), owner editing (done) and photo uploads.
4. **Bookings.** Live availability, booking, accept, decline, reschedule and cancel, plus the dashboard figures.
   The screens now need more than the first database design has:
   - `services`: whether it is booked at once or by inquiry. The `instant` column is in place and the builder and the owner's Services page save it, but `book_appointment` still follows the older salon-wide setting.
   - `salons`: how many slots ahead online booking starts. The `lead_slots` column is in place, but `book_appointment` doesn't check it yet.
   - `blocks`: phone bookings, walk-ins and closed time, included in the no-double-booking rule.
   - `inquiries` and `messages`: readable only by that customer and that salon, with live updates.
   - `profiles`: gender, optional.
   - A login for each barber that opens only their own calendar, and alerts for new bookings.
5. **Go online.** Merge to `main`, host it, connect the domain and email, and remove the sample salons.

This touches most of the app: 28 files use the browser storage today, and they need to load from and save to the server instead.

## Needed before real salons use it

- **A domain and an email service.** Until then Supabase only emails members of your own Supabase team, so nobody else can reset a forgotten password.
- **A paid Supabase plan.** Free projects can be paused after about a week of low activity, and their backups can't be downloaded.
- **A decision on payment.** Payment stays simulated in these stages. Real bookings need PayHere or similar, or pay-at-salon with another way to collect the LKR 50.
- **A privacy policy and terms**, because real names and phone numbers will be stored.

## Later

Mobile number verification by SMS code, online payment, SMS reminders, owners filling in their own form for you to verify, customer complaints, and NestJS if it is ever needed.

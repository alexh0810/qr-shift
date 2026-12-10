# Demo script and QA checklist

## Demo (about 8 minutes)

Before: sign in at `/admin` as the owner on a laptop; have a phone ready; open a demo store's display link on a second screen or tablet.

1. **The problem (30 s).** Paper timesheets: late, illegible, easy to fake. QRShift: scan a QR, tap your name, done.
2. **Admin console (1 min).** `/admin`: press **Create demo store**. In the stores list press **Manage store** (it opens the store page): show the employees, the managers (**Add manager**) and the **QR code** panel (**Printed QR** / **Display QR**, store location, **Store timezone**). Managers edit the same roster from **Roster** in their sidebar (`/roster/<token>`).
3. **Display mode clock-in (1.5 min).** Press **Display QR**, copy the **Display link** (**Copy link**) and open it on the second screen: the QR rotates every 30 s. Scan it with the phone, choose your name, confirm the clock-in. Show the dashboard update (its **Open Reports** button leads to Reports). Demoing online without a phone: add `?demo=1` before the `#` in the display link and press **Simulate scan** under the QR; a phone-sized window opens on the scan page.
4. **Stale QR (30 s).** Take a photo of the display QR, wait 61 s, scan the photo: the page shows "QR code expired" and "Scan the code on the store display again to clock in or out."
5. **Printed mode (1 min).** Press **Printed QR**, scan the printed QR (**Download QR** in the registry) from outside the store radius (set it first with **Use my current location**) or with location denied: the clock-in works and is flagged.
6. **Reports (2 min).** Open Reports: totals in decimal hours, the location flag. Edit a clock time on a completed shift and give a reason in the dialog: the **Edited** badge shows who, when and why. **Export CSV**: `Location` and `Edited` columns.
7. **Pay-period close (1 min).** Set the date range to last week, press **Close period**: a "Closed pay period ... closed by ..." banner appears; editing a shift in it is refused. **Print / PDF**.
8. **Architecture (30 s).** Next.js on Vercel -> Fastify on Cloud Run -> Postgres on Neon; Firebase Auth sessions; CI deploys with a smoke-tested candidate revision.

## QA checklist (production)

Run on https://qr-shift-six.vercel.app with a demo store. Tick each; note the date.

| # | Check | Expected |
| --- | --- | --- |
| 1 | Sign in with email/password and with **Continue with Google** | Lands on `/admin`; **Sign out** works |
| 2 | Create a store from `/admin`, optionally listing manager emails (**Create store and generate QR**) | Store listed; its timezone equals the browser's |
| 3 | In **Manage store**: add an employee (**Add employee**), rename one (edit the name, press **Save**) and **Archive** one | Archived employee hidden on scan, kept in Reports |
| 4 | **Add manager** by email; sign in as that manager at `/stores` | Manager signs in at `/stores` (**Sign in** on the home page) and sees their store with **Dashboard** and **Reports**; `/admin` lists only stores they own |
| 5 | Printed mode: scan on a real phone, clock in and out | Status flips; dashboard shows IN then OUT |
| 6 | Printed mode with location denied | Clock-in works; Reports flag shows "Location unavailable at clock time" |
| 7 | Display mode: scan the live QR on a real phone | Clock-in works |
| 8 | Display mode: scan a QR photo older than 60 s | "QR code expired" page |
| 9 | Double clock-in (two taps fast) | Second one rejected ("This shift status changed. Go back and try again."); one IN in Reports |
| 10 | Correct a completed shift with reason `ab` | Inline error "Add a reason of at least 3 characters."; nothing saved |
| 11 | Correct it with a real reason | **Edited** badge with original -> new, email, time, reason |
| 12 | **Export CSV** for a range | Totals equal the Reports total; `Location` and `Edited` columns |
| 13 | Close last week (**Close period**, confirm) | "Closed pay period" banner with your email; **Close period** button gone |
| 14 | Edit a shift inside the closed week | "This shift is in a closed pay period."; no dialog; time reverts |
| 15 | **Print / PDF** a multi-week range | Header, banners, tables only; no rows cut at page breaks |
| 16 | Open `/reports/<other store's token>` as the manager | "You don't have access to this store." |
| 17 | Phone width (375 px): scan, dashboard, reports, reason dialog | Usable without horizontal scroll |
| 18 | `GET /api/health` | `{"status":"ok"}` |

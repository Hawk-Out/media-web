# Team Hub (media-web)

## Quick start: try everything in demo mode (no setup)

```bash
npm install
npm run demo        # quick to start, pages build the first time you open them
npm run demo:fast   # builds once (about a minute), then every page is fast
```

Open http://localhost:3000. The logo intro plays, then the landing page. Click **Sign in** and pick
one of the demo buttons (**Admin**, **Team lead**, **Member**, **Intern**, **SAR guest** or **Waiting for approval**). In demo mode, sign-up and password-reset codes show on screen instead of
being emailed. You can also sign in
with a password:

| Demo account | Sign in with | Password |
| --- | --- | --- |
| Admin (the one separate admin account) | username `admin` on the Admin sign-in page | `demo1234` |
| Team lead | `lead@umrt.test` | `demo1234` |
| Member | `member@umrt.test` | `demo1234` |
| Intern | `intern@umrt.test` | `demo1234` |
| SAR guest | username `arm.lead` | `demo1234` |
| Waiting for approval | `newbie@umrt.test` | `demo1234` |

Demo mode runs on sample data kept in memory: tests and shoots around today's date, attendance,
ratings, gear, gear requests, tasks at every stage of review, sign-up requests and complaints. You can add and change things; restarting the
server brings the sample data back. It never touches your real database, never sends email and
never writes to Google Calendar. A blue **Demo** badge shows in the top bar while it's on.
Don't turn it on for the real, deployed site.

To see the intro again, open the site in a new tab or private window (it plays once per browser
session), or run `sessionStorage.clear()` in the browser console and reload.

## Notifications and the theme button

- **Bell in the top bar** with an unread count. It checks for new ones about once a minute while the tab is in use. Click one to open it and mark it read, or use "Mark all as read". Kept for 60 days. Code: `lib/notify.ts`, `components/NotificationBell.tsx`, `app/notifications/route.ts`.
- **Who hears about what:** everyone: new or changed tests and shoots (when "Notify everyone" is ticked). The person concerned: tasks given, edited, moved, approved or sent back; gear requests approved, rejected or bought; ratings; role changes. Team leads and the admin: submitted work, gear requests, SAR shoots and their status. The admin: sign-ups waiting for approval. People who can pick up tasks: new open tasks. Nobody is notified about their own action. SAR guests have no bell.
- **Complaints never notify,** because a notification would save the exact time and complaints are anonymous. The dock badge counts them.
- **Database:** a new Notification table. Run `npx prisma db push` once. Until then the site works and the bell stays empty.
- **Light / dark** is now only the round button in the top bar (the Device / Light / Dark choice in the account menu is gone). The new theme opens as a circle from the button. Until someone clicks it, the page follows their device.

## What changed in v10

v10 is built on v8 (the v9 Mars landing page is not included; umrt-media-v9.zip is still there if you want it back).

- **SAR shoots page (`/sar`, in the dock):** a tracker for the System Analysis and Review videos. Every approved person (team leads, members, interns and the admin) can add and edit shoots; only team leads and the admin delete.
  Each shoot has: test / shoot date and time, sub-team, what we film, place, who's on it, status, footage location and notes, plus who added it and who changed it last.
- **SAR guests:** logins for the leaders of the other sub-teams. The admin makes them under Members → People & approvals → SAR guests (name, sub-team, username, password). They sign in on the normal sign-in page and get the SAR section only: add, edit and update any shoot and download the SAR Excel sheet, but not delete. The timeline shows them as "Name (Sub-team)". A new password or **Turn off** signs them out everywhere. In code, `requireViewer()` keeps guests out and `requireSarViewer()` lets them in (`lib/auth.ts`). This is a new SarGuest table: run `npx prisma db push` once, before deploying.
- **Footage location:** paste a folder path on your PC (like `D:\UMRT\SAR\Autonomous\06 Jan`) or a Google Drive link. A link gets an **Open** button; a path gets a **Copy** button so you can paste it into File Explorer (browsers can't open folders on your PC from a website).
- **Filters** by sub-team and by status, a count of shoots, done shoots and shoots with a footage location, and a quick status change on each row that saves in place.
- **Who's on it:** click the bar and a dropdown of the team opens (team leads, members, associate members, interns, grouped and searchable). Tick as many as you need; they show as chips in the bar with an × to take them off. To add a job or someone from another team, type it ("Rafi Ahmed (camera)") and press Enter. Only names are shown, nothing else about anyone (`components/CrewField.tsx`).
- **Excel:** "Download Excel" on the SAR page gives a SAR-only sheet to everyone who's approved. With a sub-team or status filter on, it downloads only those shoots (`/export/sar?team=…&status=…`). The main workbook now has a "SAR shoots" sheet too (team leads, the admin and members).
- **Calendar:** SAR shoots show on the dashboard calendar as violet "SAR" chips with a hover card; clicking opens that row on the SAR page.
- **Easy to change:** the sub-teams (Autonomous, Arm, Science, Communication, Electrical, Mechanical, Whole team; Software was removed because it is the same team as Autonomous) and the statuses (Planned, Shot, Footage saved, Editing, In review, Done) are lists in `lib/sar.ts`. The Excel columns are in `lib/export-columns.ts` under "SAR shoots". Both are a first guess; send your own sheet and they can be matched to it.
- **Database:** a new SarShoot table. On the real site run `npx prisma db push` once after updating.
- **New role: Associate member,** between Member and Intern (Team lead > Member > Associate member > Intern). Associate members have the same permissions as interns and are rated like members and interns. Team leads and the admin promote one step at a time (Intern → Associate member → Member); the admin can still set any role directly. The role list is `TAGS` in `lib/labels.ts`, the promotion steps are `NEXT_TAG` next to it.
- **SAR cards open and close:** each shoot shows its summary (date, sub-team, status, what we film, place, Edit). The arrow opens the footage location, notes, the **progress timeline** (who moved it to which status, when, with an optional note) and the update form (new status + "what's new" note).
- **SAR history and reports:** shoots marked Done leave the list and go to **History** (newest first). Each opens its report at `/sar/[id]`: all details, footage, days from added to done, and the whole timeline. Done shoots can still be edited. The timeline is a new SarUpdate table: run `npx prisma db push` once.
- **Calendar shows the edges of the next and previous months:** the first and last weeks of the grid now show those days (dimmed) with their tests, shoots and SAR shoots, so a shoot on Jan 1 shows in December's view. "Coming up" on the dashboard lists SAR shoots too.
- **Simpler waiting page:** people waiting for approval see only their status (email verified → admin approval → email) and a **Go to the home page** button. The approval email now lists the next steps: sign in, set up the profile, check the calendar and tasks.
- **Fixed:** the landing page no longer shifts to the left edge after clicking **← Home** on the waiting or sign-in page (the page frame is now picked in `components/AppFrame.tsx` on every page change).
- **Members post tests and shoots** like team leads: they can post a new test or shoot and edit any of them (the `postEvents` permission in `lib/auth.ts`). Marking attendance, rating and deleting stay as they were (team leads and the admin; only the admin deletes).

## What changed in v8

- **Profile picture saves without the console error.** "Save photo" no longer sends a button name (React doesn't allow that on a button with its own server action), so the red "Cannot specify a name prop" error is gone. The photo saves with or without JavaScript, even if the name box is empty.
- **Save buttons where you expect them.** "Save photo" now sits under the photo controls in the Picture card, with a preview beside it. "Save profile" is in a bar at the bottom of the form, on the right, that stays in view while you scroll.
- **Clear mode banner in the terminal.** `npm run demo` (dev mode) now says in yellow that it's slow on purpose: dev mode builds each page on first open, so 0.5 to 8 seconds per page there is normal and is not the real speed. `npm run demo:fast` says in green that it's the production build. Test speed and smoothness with `npm run demo:fast` only.
- Dev mode on Windows is slower still when the folder is on a slow or external drive, or when antivirus scans the `.next` folder. Copying the project to your main SSD helps dev mode; the real site isn't affected.

## What changed in v7

- **Our work is now a showreel.** Each card takes the colour of its kind, a live dot marks the section, and a colour-coded timeline with a playhead runs under the cards, with the card number and its kind.
- **Coloured kinds beside the title:** Reels, Explainers, Botcast, 2-minute films and Documentation. Point at one to light up its cards (the rest dim); click it to glide to its first card. A kind with nothing yet shows "Coming soon". Kinds and colours live in `WORK_KINDS` in `lib/work.ts`; give a work item `format: "Film"` or `"Documentation"` and it appears.
- **Hover a card** to see its kind, its length (add `length: "2:00"` to an item when you know it) and a short line, with a Watch link.
- **Smoother slide from first to last:** no backdrop blur inside moving cards, the coloured glow is plain gradients (no blur filter), every thumbnail is loaded and decoded up front instead of lazily, and the slider re-measures once images load so it always ends on the last card.

## What changed in v6

- **Faster pages.** Most of the wait in your terminal log was development mode building each page
  the first time you opened it (for example 7 to 12 seconds for an event page). Now:
  - `npm run demo` uses Turbopack, which builds pages much faster in development.
  - `npm run demo:fast` builds the whole site once, then runs it like the real site. Every page is
    quick from the first click. Use this to judge real speed (`npm run build && npm start` does
    the same for your real database).
  - The Google Calendar, photo storage and email libraries load only when they're actually used,
    so pages that don't need them build and load faster.
  - The 3D Mars scene loads after the landing page's text and buttons, so the landing page shows
    at once. The sign-in pages no longer load three.js at all (108 kB instead of 260 kB).
  - Clicking a link shows a light loading outline at once (`app/loading.tsx`) while the page
    arrives, and pages can be prefetched up to that point.
- **Smoother.** Cards no longer blur what's behind them (that blur was redrawn on every frame and
  made scrolling and page changes stutter), the background colours move without a blur filter,
  and the page fade is shorter.
- **No more jump after Set role.** Set role, Approve, Reject, Promote, Turn off, task Start /
  Submit / Approve / Ask for changes, Pick up, gear Approve / Reject / Mark as bought / Add to
  inventory, complaint Resolve / Reopen, Save attendance and Save ratings now update the page in
  place. The button shows a small spinner, then "✓ Saved", and the screen stays where it was.
- **The poster footer is on the landing page only.**
- **Prettier sign-in and sign-up:** a glowing edge that moves round the panel, an orbit ring round
  the badge, the Aurion photo faintly behind the hero, three small feature tiles, and icons in
  the boxes.
- **Complaints are truly anonymous.** Nothing that links a complaint to its sender is saved: no
  user, name, email, IP address or exact time, only the day. Nobody can see who sent one, the
  admin included. The button says **Send anonymously**. Team leads and the admin read, resolve
  and reopen; the history records who resolved it, never who sent it. Trade-off: with no link to
  the sender there's no per-person limit, so someone signed in could send many. Only approved,
  signed-in people can send at all, and the admin can delete spam.
- **Change password is in My profile** now (current password, new password, confirm). The
  Password item in the account menu is gone; old links go to My profile. (Since v10 the waiting page only
  shows the approval status; once approved, people change it in My profile.)

## What changed in v5

- **Sign-in and sign-up pages in the LEAF style:** the same layout as your LEAF sign-in. On the
  left, the #UMRT badge, a big line, a departure-board word that flips between SHOOTS, TESTS, TASKS,
  REVIEWS, GEAR and AURION, a row of chips, and red Mars dust drifting down. On the right, a glass
  panel with a **Sign in / Sign up** switch, password boxes with a show / hide eye and the gooey
  orange button. The email code, password reset, waiting for approval and admin sign-in pages use
  the same frame. UMRT colours and badge throughout. Code: `components/AuthShell.tsx` and
  `components/auth/`.
- **No more "Can rate" for members.** Only team leads give ratings. The admin switch for it, the
  "Member who can rate" demo account and the `canRate` column are gone.

**Moving your real database:** the v4 steps below still apply (push with `--accept-data-loss`,
then run `prisma/upgrade-v4-data.sql`). Going from v3 straight to v5 is the same two steps.

## What changed in v4

### Accounts and roles
- **One separate Admin account.** It signs in at `/admin-login` with `ADMIN_USERNAME` and
  `ADMIN_PASSWORD_HASH` from `.env` (unchanged from before). The old "Admin" switch on people is
  gone, and nothing in the site can make a person an admin. Give the admin password only to the
  people who should have it. Everything the admin does is recorded as "Admin".
- **Sign-up** (`/signup`): full name, varsity email, phone, password and confirm password. Only the
  email domains in `ALLOWED_EMAIL_DOMAINS` can sign up. A 6-digit code is emailed (SMTP) to prove
  the email; after that the account waits. **The admin checks who it is and picks the role**
  (Intern, Member or Team lead) when approving, or rejects the request. People can't pick their
  own role. After approval they sign in with **email + password**, no code. Forgot your password?
  The sign-in page emails a code to set a new one.
- **Waiting, rejected and turned-off accounts** get no access at all. Passwords are stored as
  bcrypt hashes. Role and permission changes apply on the very next page load.
- **Promotions:** a team lead or the admin can make an Intern a Member. Only the admin makes a
  Team lead (the first one too). Every change is listed under Members → People → Role history,
  with who did it and when.
- **Ratings:** only team leads rate, and only members and interns who came to the test or shoot.
  Nobody rates themselves, team leads aren't rated, and members, interns and the admin account
  don't rate.

| Can… | Admin | Team lead | Member | Intern |
| --- | --- | --- | --- | --- |
| Approve or reject sign-ups, pick and change roles, make a team lead, turn accounts off | ✓ | | | |
| Delete events, tasks, requests, complaints | ✓ | | | |
| Delete SAR shoots (in progress or done) | ✓ | ✓ | | |
| Delete inventory items (their photo goes too) | ✓ | ✓ | ✓ | |
| Promote Intern → Member | ✓ | ✓ | | |
| Post and edit tests and shoots (Members since v10) | ✓ | ✓ | ✓ | |
| Mark and fix attendance | ✓ | ✓ | | |
| Give, post and edit tasks, see all tasks (leads and members: for members, associate members and interns, not themselves) | ✓ | ✓ | ✓ | |
| Review submitted work | ✓ | ✓ | | |
| Rate members and interns who came | | ✓ | | |
| Approve or reject gear requests, mark bought, add to inventory, see purchase history | ✓ | ✓ | | |
| Read complaints and resolve or reopen them (nobody sees the sender) | ✓ | ✓ | | |
| See everyone's attendance and ratings | ✓ | ✓ | own only | own only |
| Add and edit inventory | ✓ | ✓ | ✓ | |
| Pick up open tasks | | ✓ | ✓ | |
| Start, submit and resubmit own tasks | | ✓ | ✓ | ✓ |
| Request gear, send complaints, edit own profile (the admin only receives complaints) | | ✓ | ✓ | ✓ |
| Download the Excel workbook | all sheets | all sheets | gear sheets | |
| Download the task list as Excel ("Download Excel" under All tasks, `/export/tasks`) | ✓ | ✓ | ✓ | |
| Download the components list as Excel ("Download Excel" under We have, `/export/components`) | ✓ | ✓ | ✓ | ✓ |

Every rule is checked on the server (pages, actions and downloads), not only by hiding buttons.

### Tasks
To do → In progress → **Waiting for review** → **Completed**, or → **Changes requested** (with
feedback) → resubmit. The person submits a short report and/or a link. Only a team lead or the
admin can approve, and nobody reviews their own work. Submitted work shows in a review queue on
the Tasks page and as a count on the dashboard and the dock. The full history of submissions,
feedback and approvals is kept under each task.

### Gear requests
Anyone approved asks for gear (item, quantity, reason, optional link and price). A request never
adds anything to the inventory by itself. Team leads and the admin approve or reject it, mark it
bought (a separate step), then add it to the inventory. Everyone sees how requests are going;
team leads and the admin see the purchase history (who changed what, and when). The old to-buy
list still shows under Components while it has rows.

### Complaints
Every approved person can send one. Team leads and the admin read them and resolve or reopen them
with a note; the history shows who did what and when. (v6 made them truly anonymous: see above.)

### Look and feel
- **Dashboard frame after the LEAF dashboard:** a dark dock of icons down the left (along the
  bottom on phones) with labels on hover and small counts for things waiting on you, a slim header
  with the #UMRT badge, softly drifting Mars colours behind, and Alt + 1…6 to jump between pages.
- **Smoother moves between pages:** pages are prefetched, a thin orange bar runs across the top
  while the next page loads, the page rises and fades in, and its title slides up.
- **New footer:** a Mars-orange poster pinned over pale paper. When you scroll to it the pin drops
  and the sheet rips, showing the #UMRT badge and name underneath. Click the pin for a new rip.
  It's on every signed-in page and the landing page (`components/TornFooter.tsx`).
- The landing page intro, 3D scene and every earlier animation are unchanged.

### Excel workbook
New sheets **Gear requests** and **Purchase history**; the Tasks sheet has the latest submission,
link and review feedback. Complaints and ratings are never in it. Columns: `lib/export-columns.ts`.

### Moving your real database to v4
Back up the database first (Neon and Supabase both have a one-click backup or branch). Then, with
`DATABASE_URL` in `.env`:

```bash
npx prisma db push --accept-data-loss
psql "$DATABASE_URL" -f prisma/upgrade-v4-data.sql   # or paste it into the Neon / Supabase SQL editor
```

- `--accept-data-loss` is needed only because old columns are removed: **isAdmin** (from v3), and
  if you ran v4 or v5, **canRate** and the complaint **senderId** (so any stored complaint senders
  are erased, which is what makes complaints anonymous). That's the one
  thing dropped; every user, event, attendance mark, rating, task, component, to-buy row and
  complaint stays. People who had the admin switch keep their own account with their team role;
  for admin work they sign in to the separate Admin account.
- `upgrade-v4-data.sql` marks everyone who joined before v4 as email-verified.
- **Old "Done" tasks** keep their value and show as **Completed** everywhere. The SQL file has an
  optional line to rewrite them as COMPLETED in the database.
- Add `ALLOWED_EMAIL_DOMAINS` to `.env` (and Vercel), for example `ALLOWED_EMAIL_DOMAINS=uiu.ac.bd`.
  Sub-domains count too. Your SMTP settings send the sign-up codes; nothing else changes in `.env`.
- After the push, sign in at `/admin-login` and pick a role for anyone waiting under Members →
  People & approvals.

## What changed in v3

- **Roles:** everyone has one team role (Team lead, Member or Intern), and **Admin is a separate
  switch** on top. So one person can be Team lead + Admin and another Member + Admin. Admins tick
  it in Members → Approvals. The last admin can't lose the switch, so the team is never locked out.
  Every rule below is checked on the server, not only by hiding buttons.

  | Can… | Admin | Team lead | Member | Intern |
  | --- | --- | --- | --- | --- |
  | Approve sign-ups, change roles, give admin | ✓ | | | |
  | Read anonymous complaints | ✓ | | | |
  | Delete events, tasks, components, to-buy items | ✓ | | | |
  | Post and edit tests and shoots, give tasks, mark attendance, rate | ✓ | ✓ | | |
  | See everyone's ratings and notes | ✓ | ✓ | | |
  | Add and edit components and to-buy items | ✓ | ✓ | ✓ | |
  | See and pick up open tasks | ✓ | ✓ | ✓ | |
  | See the whole team's attendance | ✓ | ✓ | ✓ | own only |
  | See own ratings, calendar, event details, own tasks | ✓ | ✓ | ✓ | ✓ |
  | Download the Excel workbook | all sheets | all sheets | gear sheets | |

- **Top bar:** no full name or long role text. Your picture (or initials) and a small role chip;
  click it for My profile, Password and Sign out.
- **Profiles** (`/profile`): profile picture (cropped to a square in the browser and saved at
  512 × 512), name, media skills, short bio, phone (only team leads and admins see it) and
  Facebook, Instagram and portfolio links. Members cards and details show them.
- **Open tasks:** team leads and admins can post a task to nobody in particular; members pick it up.
- **Excel workbook** (`/export/workbook`, buttons on Components, Members and Tasks): sheets Tasks,
  Components, To buy (with totals), Attendance (one row per past event and person) and Attendance
  summary. Members get the Components and To buy sheets. To match your own spreadsheet, change the
  columns in `lib/export-columns.ts`.

**Using your real database?** Run `npx prisma db push` once (adds the admin switch, profile fields
and open tasks; nothing is deleted). Then sign in with the fixed admin account, open Members →
Approvals and tick **Admin** for the people who should have it. Until you do, team leads no longer
have admin powers on their own.

## What changed in v2

- **Logo intro:** the liquid-glass reveal of the #UMRT badge plays on the first visit of a browser
  session, then fades into the Mars scene while the hero text floats in. Click, tap or any key
  skips it. It doesn't play for people who turn on "reduce motion".
  Code: `components/intro/`.
- **Smoother landing page:** the 3D scene keeps a pixel budget and adapts its resolution to hold
  the frame rate, eases scroll and pointer movement the same at any refresh rate, stops drawing
  when scrolled away, and no longer resizes when a phone's address bar moves. Mouse-wheel
  scrolling glides (`components/SmoothScroll.tsx`), the work slider eases between positions, and a
  few heavy blur and filter effects that redrew every frame were swapped for look-alike cheaper ones.
  All existing animations are still there.
- **Calendar:** an event is now a **Test** (blue) or a **Shoot** (orange). The calendar shows a small
  coloured chip; hover it for the time, title and place; click it for the full details page.
  Older events saved with a specific type (for example "Reels shoot") still work and show as
  Test or Shoot.
- **Members** now holds **Team**, **Attendance**, **Ratings** and (for admins and team leads)
  **Approvals**. The separate Present and Ratings pages are gone; old links redirect.
- **Components** now holds **We have** and **To buy** on one page (prices, bought tick and CSV
  download kept). The old Need to buy page redirects there.
- **Demo mode** (above).

**Using your real database?** The new Test and Shoot types are a small database change. Run this
once, with `DATABASE_URL` in `.env` pointing at your database (it only adds the two new types;
nothing is deleted):

```bash
npx prisma db push
```

---

One private website for the team: a test and shoot calendar linked to Google Calendar,
member tags (Team lead, Member, Intern), attendance, ratings, a components photo library,
gear requests, complaints and task assignment with review.

Built with Next.js 15, TypeScript, Prisma + Postgres and Tailwind. Made to run on Vercel.

The full plan, with every default marked as an assumption to check, is in the
"Team web app build plan" doc.

---

## What's in the app

| Page | Who can use it |
| --- | --- |
| `/signup` | Sign up with a varsity email, phone and password, then the emailed code |
| `/login` | Sign in with email + password (and reset a forgotten password by emailed code) |
| `/admin-login` | The fixed `admin` account (password from an environment variable) |
| `/` Dashboard | Month calendar with Test and Shoot chips (hover for details), coming up, my open tasks |
| `/events` | All tests and shoots. Admin and team leads post, edit, delete |
| `/events/[id]` | Full details. Admin and team leads mark attendance and give ratings with notes |
| `/members` | Team cards, everyone's attendance, ratings (all for admins and team leads, own for others) and approvals |
| `/tasks` | Admin and team leads assign tasks (the person is emailed); everyone updates their own |
| `/components` | Gear we have (photo library) and gear to buy (price in ৳, bought tick, CSV download) |
| `/complaints` | Anyone approved sends one anonymously; team leads and the admin read and resolve |

**How joining works (v4):** see "What changed in v4" above. In short: sign up with a varsity email,
enter the emailed code, wait for the admin to pick your role, then sign in with your password.

**Complaints:** truly anonymous. The complaint table has no user, email, IP address or exact time
column, only the day. In a small team people may still guess from the wording; the form says so.

---

## 1. Run it on your computer

You need Node.js 20 or newer and a Postgres database (the free Neon one from step 2 works for this too).

```bash
cd media-web
npm install
cp .env.example .env
```

Fill in `.env`:

1. `DATABASE_URL`: your Postgres connection string.
2. `SESSION_SECRET`: make one with
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
3. `ADMIN_PASSWORD_HASH`: run the command below, type the password you want, and paste what it prints.
   ```bash
   npm run hash-password
   ```
Check everything (settings, database connection, SMTP login; add an email address to also send a test email):

```bash
npm run check
npm run check -- you@example.com
```

Create the tables and start:

```bash
npx prisma db push
npm run dev
```

Open http://localhost:3000. Without SMTP settings, sign-in codes and other emails are
printed in the terminal instead of sent. Configure SMTP to deliver codes to users' inboxes.
Without a Blob token, photos are saved in `public/uploads` (local only).

---

## 2. Set up the services (you do these; nothing was created for you)

### Database: Neon (or Supabase)

1. Make a free account at neon.tech and create a project (region: Singapore is closest to Bangladesh).
2. Copy the connection string. Use the **pooled** one and keep `?sslmode=require` at the end.
3. That's your `DATABASE_URL`.
4. Create the tables once from your computer, with `DATABASE_URL` pointing at Neon:
   ```bash
   npx prisma db push
   ```
   Run this again whenever `prisma/schema.prisma` changes.

Supabase works the same way: Project Settings → Database → Connection string (use the
"Transaction pooler" string with `?pgbouncer=true` added at the end).

### Email: Gmail SMTP

1. Use a team Gmail account (not a personal one). Turn on 2-Step Verification.
2. Go to Google Account → Security → App passwords, make one called "Team Hub".
3. Set:
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=465`
   - `SMTP_USER=` the Gmail address
   - `SMTP_PASS=` the 16-character app password (no spaces)
   - `MAIL_FROM=Team Hub <the Gmail address>`

Gmail allows about 500 emails a day, which is plenty for a team. Event alerts go out as
BCC so members don't see each other's addresses. Any other SMTP service (Brevo, Resend,
Mailgun) works with the same five settings.

### Google Calendar

The app writes each test and shoot into one shared team calendar.

1. In Google Calendar, create a calendar called e.g. "Team tests & shoots".
   Its settings show the **Calendar ID** (looks like `abc123@group.calendar.google.com`). That's `GOOGLE_CALENDAR_ID`.
2. In Google Cloud Console (console.cloud.google.com): create a project, then
   APIs & Services → Library → enable **Google Calendar API**.
3. IAM & Admin → Service Accounts → create one (no roles needed). Open it → Keys →
   Add key → JSON. A file downloads. Keep it private and never commit it.
4. From that JSON file:
   - `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → `GOOGLE_PRIVATE_KEY` (paste it as one line, keeping the `\n` parts)
5. Back in Google Calendar → the team calendar's settings → **Share with specific people** →
   add the service account email with **Make changes to events**.
6. To let members see it on their phones: share the calendar with each member's email
   ("See all event details"), or make it available by link.

If these three settings are empty, the app works normally and just skips Google Calendar.

### Photos: Vercel Blob

After you create the Vercel project (next step): Storage → Create → Blob → connect it to
the project. Vercel adds `BLOB_READ_WRITE_TOKEN` for you. Photos up to 4 MB.

---

## 3. Deploy on Vercel

1. Put this folder in a GitHub repository (private is fine). `.env` is already ignored by git.
2. On vercel.com → Add New → Project → import the repository. Framework: Next.js (auto).
3. Under Environment Variables, add every name from `.env.example` with your real values:
   `APP_URL` (your Vercel address, e.g. `https://team-hub.vercel.app`), `APP_NAME`,
   `APP_TIMEZONE`, `APP_TZ_OFFSET`, `SESSION_SECRET`,
   `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `DATABASE_URL`, the five `SMTP_`/`MAIL_FROM`
   values and the three `GOOGLE_` values.
4. Deploy. The build runs `prisma generate && next build`.
5. Create the Blob store (above), then redeploy so the token is picked up.
6. Open the site, go to `/admin-login`, sign in as `admin`, and invite the team to sign up at `/signup`.

To change the admin password later: run `npm run hash-password`, replace `ADMIN_PASSWORD_HASH`
on Vercel, and redeploy.

---

## Security notes

- No passwords or keys are in the code. Everything secret is an environment variable.
- The admin password is stored only as a bcrypt hash (base64-encoded so `.env` files don't
  change the `$` signs). Wrong admin passwords are slowed down by one second each.
- Sign-in codes are stored only as a keyed hash, last 10 minutes, allow 5 tries, and a new
  code can be asked for once a minute.
- Sessions are signed cookies (httpOnly, Secure in production, 30 days).
- Members only see other people's names, not their emails. Only admin and team leads see emails.
- The CSV download guards against spreadsheet formula injection.
- Vercel itself keeps request logs with IP addresses for a short time, as every host does.
  The app does not store or link them to complaints.

---

## Project layout

```
app/                  pages (App Router) and server actions (app/actions)
components/           shared UI: Nav, MonthCalendar, EventForm, Flash
lib/                  auth, sessions, database, email, Google Calendar, photo storage, dates
prisma/schema.prisma  database tables
scripts/              hash-password helper
middleware.ts         sends signed-out visitors to /login
```

## Room to grow

Ideas already planned in the build plan: reminder emails the day before an event, two-way
Google Calendar sync, QR-code check-in, equipment checkout, monthly attendance and rating
reports, shoot planning (shot lists, scripts), Telegram or WhatsApp alerts, an audit log, and
an installable phone app. The code keeps each section in its own page and action file, so new
sections slot in next to the existing ones.

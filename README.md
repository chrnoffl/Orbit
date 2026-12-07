# Orbit — Academic Command Center (Redesign)

A responsive, static student planning web app with optional **bring-your-own-Supabase** synchronization.

## What's new
- Completely redesigned desktop sidebar, dashboard, mobile navigation, and forms
- Seven-day overview with daily class counts, deadline indicators, and attendance markers
- Dedicated **Insights** screen with per-subject attendance forecasts
- Dashboard quick actions for attendance and assignments
- Assignment deletion with an undo window
- A more approachable first-visit Supabase setup dialog
- Preserved V2 data format, attendance history, timetable, backup/restore and cloud sync

## Run

Host all files from this directory together on a static HTTPS host (GitHub Pages, Netlify, Vercel or equivalent):

- `index.html`
- `styles.css`
- `app.js`
- `cloud.js`
- `icon.svg`

For local development, run `python -m http.server 8000` in the directory and open `http://localhost:8000`. Avoid opening the file directly via `file://` because browser behavior differs.

## Upgrade from V2

1. **Export a JSON backup** from Orbit's Settings before replacing files.
2. Replace the deployment's site files with this folder's files.
3. Keep the **same domain and browser** to retain localStorage. Browser storage does not automatically migrate across domains.
4. Continue using your **existing** `public.orbit_data` table in Supabase with columns `user_id`, `payload`, `updated_at`. **No SQL migration is required.**
5. Confirm sync and data before using Orbit regularly. Do not delete your old deployment or backup until confirmed.

## Data and calculation notes

- Local data remains under `orbit-data-v2`; remote data remains in `public.orbit_data.payload` as JSONB.
- Monthly and overall attendance count `present` and `absent` hours. OD and cancelled are excluded from the calculation. Your institution may use different OD rules.
- Forecasts assume recurring classes continue through the entered semester end and account for listed holidays. Treat them as estimates, not an official attendance record.
- Editing recurring classes preserves historical marked attendance. Cloud changes use whole-document conflict resolution; concurrent edits from multiple devices can require a manual choice.
- Supabase URL and **public** key are stored locally. Never paste service-role / secret keys.

## Validation

- `node --check` performed on `app.js` and `cloud.js`.
- HTML references for JavaScript element IDs checked.
- Live browser rendering, Supabase sign-in, synchronization and cross-device conflicts **were not verified** in this build environment. Test these before production use.

## Update: Semester manager and UI refinements (November 2026)

- **Multi-semester workspace:** Settings → Semester manager creates, renames, edits, switches and deletes semesters. The selector in the top bar changes the semester displayed throughout Orbit.
- **Independent records:** Each semester has its own subjects, classes, attendance, assignment lists, semester dates, holidays and archived attendance history. Student name is shared.
- **Backward compatibility:** Existing single-semester `orbit-data-v2` and Supabase `public.orbit_data.payload` are migrated in-app into a first semester. The same database table and payload column are used; **no SQL migration** is necessary.
- **Migration safety:** Export a JSON backup of all semesters before replacing an existing deployment. Deleting a semester is permanent once synchronized.
- **Settings layout:** Semester calendar and saved semesters above cloud configuration, in an independent vertical stack; profile/subjects and backup in the other stack. Stacks collapse on narrow screens.
- **Interaction cleanup:** Redundant dashboard assignment CTA now opens Insights; one prominent global New assignment action remains. Important buttons and attendance controls have larger touch targets. Textareas resize upward/downward automatically without manual width or height dragging.

### Testing

Core JS syntax checks passed. A Chromium browser inspection with inline local assets showed the desktop and mobile layout. Browser interaction checks verified that creating two semesters, saving a different subject to each, switching semesters and serializing to localStorage maintained data isolation. Because test execution ran under an isolated browser origin, live deployment, actual Supabase authentication, cross-device synchronization and production hosting remain to be checked in your environment.


## Orbit V4 refinements (November 2026)

- The home hero uses the provided `logo.png`. Keep it beside `index.html`.
- Removed Insights from navigation; the attendance monthly view now includes summary, trend, and per-subject forecasts.
- Choose **75%** or **85%** in **Settings → Attendance target**, independently for each semester.
- **Monthly breakdown → Trend range** defaults to selected month, or switch to **Entire semester**. Trends calculate cumulative attendance *within the selected range*; this differs from overall semester percentages.
- Custom date/month picker and styled selects replace default date and month picker chrome.
- Cloud payload shape remains `public.orbit_data` with `user_id`, `payload`, `updated_at`. Attendance target is inside each semester's `semester.target`; **no SQL migration required**.
- Backup existing data before deployment. The V3 backup remains importable.

### QA note
Chromium static preview verified desktop and 390px mobile screen, custom month picker, 75% target setting, and absence of browser page errors with local-memory storage mocks. Actual Supabase synchronization must be tested on the deployed site.

## Orbit V5 — Saturday makeup timetables (December 2026)

- In **Attendance → Daily attendance**, select a Saturday. If that Saturday has not been configured, a dialog asks which weekday timetable to follow (Monday–Friday). You may also select the normal Saturday timetable or explicitly mark that Saturday as having no classes.
- Selecting a weekday copies the *hourly schedule for that date only*, without changing the normal weekly timetable; those records count toward the current semester's attendance totals and month/semester reports.
- The chosen mapping is stored per semester under `semester.saturdayOverrides` keyed by ISO date; the existing `public.orbit_data.payload` JSONB structure remains unchanged. **No SQL migration required.**
- A configured Saturday may be changed from the **Change timetable** button. If that date already has attendance marks, Orbit asks before removing those marks, since they may no longer correspond to the selected weekday. Export a backup first.
- Saturdays without an assigned timetable are not assumed to have classes and do not inflate future attendance forecasts. Once configured, upcoming Saturdays enter forecasts automatically. Special Saturday timetables can take precedence over a date otherwise listed as a holiday.
- Local browser smoke checks validated selection, copying a two-hour weekday session, isolation from other Saturdays, attendance totals, and no JavaScript page errors. Live Supabase sync remains unverified.

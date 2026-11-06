# OnStar Admin — Feature 3: Support tickets — Implementation Report

**Project:** OnStar Admin (desktop-web internal tool for the OnStar vertical short-drama demo)
**Date:** 2026-11-06
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Sonnet 5.5)
**Repository:** https://github.com/azonova-technologies/onstar-app · **Folder:** `D:\Azonova\code\demo_app\onstar-app`
**Branch:** `feat/admin-support-tickets`, cut from `origin/main` at `03ff009` (Feature 2 is merged as #20). **Local commits, not pushed** (§9)
**Supabase project:** `OnStar-Staging` (`nhaorkhjgwvophvqebsn`). The migration is **applied** and the demo tickets are **loaded** there.
**Status:** **Code complete and statically verified.** Admin `lint`, `typecheck`, `build` and `vitest` (121 tests) pass. The browser walkthrough was done with your Google sign-in in the built-in browser (§5).

> **Known pending blocker from Feature 2, untouched here:** Cloudflare Stream, R2 and Pages hosting are still not set up (payment details needed). Nothing in this feature touches them; no workaround was attempted and the account status was not re-checked. See `docs/admin-feature-2-report.md` §7.

Decision letters restart at **A for this feature**. A–J are the plan questions; your answer was "Approve, my picks", which I applied as my recommendations (below).

---

## 1. Done and pending at a glance

| Area | Done | Pending |
| --- | --- | --- |
| Database | Migration applied: `internal_note`, `updated_at` (+ trigger), `contact_phone`, indexes, `update (internal_note)` grant | – |
| Demo data | 8 tickets (1 new, 2 open, 5 resolved), matching wireframe p.4 | – |
| Support tickets screen | List, search, pills, detail panel, status, note, Mark resolved / Reopen, Reply by email, empty / error / not-found states | Error and not-found states not exercised in a browser |
| Nav badge | Live count of new + open, 60 s refresh + focus + invalidation on save | – |
| Rules and tests | Pure rules in `ticket-rules.ts`, 34 new tests, 7 new format tests; 121 pass | – |
| Coming soon page (#14) | **Already existed** from Feature 1; only the Support tickets entry was removed | – |
| Gmail | Compose link only | Gmail API sending (follow-up) |
| Cloudflare Stream / R2 / hosting | **Untouched** | Still the Feature 2 blocker |
| Git / GitHub | 3 local commits | Push, PR, merge |

## 2. Inputs

| Source | What it contributed |
| --- | --- |
| Your brief "Feature 3" | Scope, the investigate-first list, the plan-first rule |
| `docs/OnStar_Admin_Demo_Wireframe.pdf` | **Rendered to images and viewed** (pp.4–6) this time: list, panel, #14, #15, changelog |
| `docs/admin-feature-2-report.md` | Conventions, report format |
| `supabase/migrations/20261031000000_feedback.sql` and `src/features/feedback/feedback.ts` | The real Feedback table and what the consumer app writes |
| `admin_catalogue_v2.sql` | `feedback.status`, the admin select / update policies, `is_admin()` |
| Supabase MCP | `execute_sql` (live schema check, seed), `apply_migration`, `list_migrations` |
| Your answers | "Approve, my picks" for A–I; J (my choice, see §6) |

## 3. What was built

### Investigation result
- **No phone number exists** in the consumer app or `feedback` (the profile migration says "No phone column: mobile number + OTP comes later"). The only contact field is `contact_email`, filled only when the user ticks "OK to contact me". There is **no subject, no `updated_at`, no note** either. The wireframe's banner ("the number the user typed in Profile → Feedback") describes something the consumer app does not do yet. **The consumer app was not touched.**
- `status`, the admin policies and the badge hook already existed from Feature 1.

### Database (`supabase/migrations/20261106083851_admin_support_tickets.sql`, applied as `admin_support_tickets`)
Tickets **are** the `feedback` table, extended in place (decision A).
- `internal_note text not null default ''` (max 2000 characters). Users have no SELECT on `feedback`, so they can never see it.
- `updated_at timestamptz` (backfilled from `created_at`) plus trigger `feedback_set_updated_at` (reuses `set_updated_at()`): the UPDATED column changes on any status or note change.
- `contact_phone text` (nullable, `^\+[1-9][0-9]{7,14}$`): admin-side only for now (decision B).
- Partial indexes on `contact_phone` and `contact_email`; `grant update (internal_note)`.
- **RLS: no new policies.** `is_admin()` with `feedback_select_admin` / `feedback_update_admin` already gives admin-only read and write; users stay insert-only (the insert grant lists its columns, so they cannot set status, note or phone); `anon` has nothing; there is no delete policy, so tickets cannot be deleted. Admins can update only `status` and `internal_note`.
- **Seed:** `supabase/seed/admin_support_tickets_seed.sql` replaces the 3 old demo rows with 8 (ids `f0001`–`f0008`). Two tickets share +91 98100 00210 and one email; one has an email but no phone; one has no contact at all. `admin_demo_seed_cleanup.sql` now removes `f0001`–`f0008`.

### Admin app (`admin/src/features/support-tickets/`)
- **`SupportTicketsPage.tsx`:** header "8 total · 3 open", the caveat banner, search box, All / New / Open / Resolved pills (`aria-pressed`), table (PHONE masked, SUBJECT, STATUS pill, UPDATED), newest activity first. Loading, error with **Try again**, and the empty states. **#15** ("All caught up / No open support tickets right now.") shows when the New / Open / All list is empty; it is reachable by resolving every ticket, then choosing **Open**.
- **`TicketPanel.tsx`** (same pattern as the episode panel): full number or email, **Copy number** / **Copy email**, **See N other ticket(s) from this number** (applies that contact as the search), **Reply by email (Gmail)**, opened line, subject, topic, read-only message, **Status** dropdown (saves on change), **Internal note** with **Save note**, **Mark resolved** (becomes **Reopen** when resolved; saves a typed note in the same update). `role="alert"` for errors, `role="status"` for "Saved".
- **`ticket-rules.ts`** (pure, tested): `toTicket`, `subjectFor`, `categoryLabel`, `normalizePhone`, `normalizeEmail`, `parseSearch`, `matchesSearch`, `filterTickets`, `sortTickets`, `primaryContact`, `otherTicketsFrom`, `openTicketCount`, `statusCounts`, `allowedNextStatuses`, `canChangeStatus`, `resolveAction`, `noteError`, `normalizeNote`, `isNoteDirty`, `gmailComposeUrl`.
- **`ticket-api.ts`, `use-tickets.ts`:** one capped load (500 rows) and one update call. The update reads back the id, because RLS makes a non-admin update match zero rows without an error; zero rows is reported as a failure.
- **`lib/format.ts`:** `maskPhone`, `maskEmail`, `formatPhone`, `formatRelative`, `openedLine`, `ticketsHeaderLine`, `ticketStatusLabel`, `otherTicketsLine`, `badgeLabel`.
- **Routes:** `/support-tickets` and `/support-tickets/:id`. The nav item points there and the Support tickets entry was removed from `soon-sections.ts`.

### Badge
`useOpenFeedbackCount` (one `head` count query, new + open) now refetches every 60 s (paused in a hidden tab), on window focus, and after any save on the tickets screen. No Realtime, so no publication change. The page header derives its count from the loaded list with the same definition.

## 4. Layout and accessibility
Desktop only, black-and-white wireframe styling. Status pills: New red, Open amber, Resolved green (as on the wireframe). The table uses `role="table"` / `row` / `cell`; the selected row has `aria-selected`; the phone cell is the keyboard button that opens a row. The message is `role="textbox"` `aria-readonly`. **Not audited** with a screen reader.

## 5. Verification

| Check | Result |
| --- | --- |
| `npm run lint` (admin) | 0 problems |
| `npm run typecheck` (admin) | 0 errors |
| `npm run build` (admin) | OK (one 593 kB chunk warning, as before) |
| `npx vitest run` (admin) | **5 files, 121 tests pass** (80 before, **41 new**): `ticket-rules` 34, `format` +7 |
| Staging data | After the seed: new 1, open 2, resolved 5 (badge = 3) |
| Supabase security advisors (after the migration) | **No new findings.** Remaining are the earlier ones: `is_admin` executable by `authenticated` (by design), the "anonymous access policies" WARN that every admin-policy table shows (including `feedback`, which is admin-only), `coins` without policies, leaked-password protection, `cron.*` |

**Browser walkthrough (built-in browser, Google sign-in by you, against staging):**

| Check | Result |
| --- | --- |
| List | 8 tickets, header "8 total · 3 open", masked phones, masked email, "No contact given", badge 3 |
| Panel | Opens from a row (`/support-tickets/:id`): full number, Copy number, "See 1 other ticket from this number", Gmail compose link with the right address and subject, opened line, subject, topic, message, status options, note |
| Search | `9810000` → "Type the full number or email" (no rows); `98100 00210` → the 2 tickets with that number |
| Mark resolved | Ticket became Resolved, button became **Reopen**, header 3 → 2 open, badge 3 → 2 |
| Save note | "Note saved."; confirmed in the database (note stored, `updated_at` moved past `created_at`) |
| #15 | With every ticket resolved, **Open** shows "All caught up / No open support tickets right now." and the badge disappears |
| Data restored | Demo tickets reset to 1 new, 2 open, 5 resolved afterwards |

| **Not run** | **Reason** |
| --- | --- |
| Load error and "ticket doesn't exist" states, Copy number result, Reopen, Status dropdown change | Not exercised in the browser |
| Screen reader, other widths | Out of scope |

## 6. Decisions

| # | Decision |
| --- | --- |
| **A** | Tickets = the `feedback` table extended in place, not a separate `support_tickets` table (no sync trigger, one status, badge hook and seed unchanged) |
| **B** | Phone is an admin-side nullable column plus seed data; **the consumer Feedback form was not changed**. Email is the real identifier today |
| **C** | Banner reworded to "phone or email the user gave in Profile → Feedback — exact match only, no linked user profile yet" |
| **D** | Search = exact match on the whole normalized phone or email. A bare 10-digit number is read as +91. Partial or masked input matches nothing and the page says "Type the full number or email". The placeholder was changed (the wireframe's masked placeholder can never match exactly) |
| **E** | "Other tickets from this sender" = same non-empty phone **or** same non-empty email (exact), not `user_id` |
| **F** | Table shows masked values; the panel shows the full number or email; **Copy** copies the full value |
| **G** | Gmail = compose link (`mail.google.com/mail/?view=cm`), no Google Cloud OAuth. Gmail API sending is a follow-up |
| **H** | Saving a note does not change the status; the admin changes it explicitly |
| **I** | The status dropdown saves on change; **Mark resolved** also saves a typed note; it becomes **Reopen** on a resolved ticket |
| **J** | The modified `docs/admin-feature-2-report.md` (left on the merged Feature 2 branch) was carried onto this branch and committed on its own |
| K | Allowed moves: New → Open / Resolved, Open → Resolved, Resolved → Open. Nothing goes back to New |
| L | Subject = first sentence of the message (70 characters max); the topic is shown separately in the panel |
| M | **#14 Coming soon already existed** (Feature 1); not part of this feature |

## 7. Pending work and manual steps

| # | Step | Who |
| --- | --- | --- |
| 1 | Optionally walk the states not exercised (§5) | You / Claude |
| 2 | Cloudflare Stream, R2, hosting (Feature 2 blocker, **untouched**) | You |

## 8. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| Plan said the PDF page render tool was available; `pdftoppm` is not installed | Rendered pages with PyMuPDF (`pymupdf`) and viewed the PNGs |
| Wireframe's masked search placeholder cannot match under "exact match only" | Placeholder reworded and an "exact match" hint added (decision D) |
| The seed's `contact_ok` constraint forbids phone-only rows with no email | Every seeded row with a phone also has an email |
| Status pill text was read twice by screen readers (hidden duplicate span) | Removed the duplicate |
| Existing seed used `on conflict do nothing` and "Demo:" messages that make poor subjects | Replaced the three old rows with eight new ones |

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `origin/main` at `03ff009` → branch `feat/admin-support-tickets` |
| Commits (local, **not pushed**) | `8c83f90` feat(supabase): columns and seed · `dd4b8bf` feat(admin): tickets UI and tests · docs commit (this report and the Feature 2 report edit) |
| Push | `git push -u origin feat/admin-support-tickets` (only on your go-ahead) |
| Pull request | `gh pr create --base main --title "Feat/admin support tickets" --body-file docs/admin-feature-3-report.md` (only on your go-ahead) |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/admin-support-tickets` |

## 10. Follow-up tasks

1. Walk the remaining states (§5).
2. **Phone capture in the consumer app:** add an optional phone field to Profile → Feedback (or wait for mobile + OTP), then fill `contact_phone` from it. Until then phone is seed-only.
3. **Gmail API sending** (Google Cloud project, consent screen, `gmail.send` scope, an Edge Function): only if replies should be sent from inside the admin.
4. **User link:** match by `user_id` once the Users section exists.
5. **Replies / history** (a thread per ticket) would justify the separate `support_tickets` table from decision A.
6. **Admin name on notes** ("Note by …"): not stored.
7. **Code-split** the admin bundle (593 kB now).
8. Root Expo typecheck errors from Feature 1 remain.

## 11. How to run

| Command (in `/admin`) | Purpose |
| --- | --- |
| `npm install` | Install |
| `npm run dev` | `http://localhost:5173` (needs `admin/.env.local`, as before) |
| `npm run lint` · `npm run typecheck` · `npm run build` · `npx vitest run` | Checks |

**Reach the screen:** sidebar → **Support tickets** (`/support-tickets`).
**Demo data:** already loaded on staging (`supabase/seed/admin_support_tickets_seed.sql` re-creates it; `admin_demo_seed_cleanup.sql` removes it).

---

## Summary

✅ **Built:** the Support tickets screen on the existing `feedback` table (migration applied to staging, 8 demo tickets loaded), exact-match search by phone or email, detail panel with status, internal note, Mark resolved / Reopen, Copy, "other tickets" link and a Gmail compose link, the #15 empty state, and a live sidebar badge. 121 tests pass; lint, typecheck and build are clean.

⚠️ **Assumptions:** phone exists only as admin-side data (the consumer app collects none); subject is derived from the message; Gmail is a compose link only.

🔲 **Pending:** push / PR, and the untouched Cloudflare Stream / R2 / hosting blocker from Feature 2.

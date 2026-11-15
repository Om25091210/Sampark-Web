@AGENTS.md

# SAMPARK Web — Conventions

Admin/desktop portal for SP Bijapur. Read the root `../CLAUDE.md` for project-wide rules first.
**Heed `AGENTS.md` above: this is Next.js 16 — do not assume Next 14/15 behavior. Consult
`node_modules/next/dist/docs/` before writing framework code.** As of Phase 4 (SAMPARK Web /
B-Smart plan), **auth and the dashboard/records pages are wired to the real backend** via
`NEXT_PUBLIC_API_URL` (default `https://api.bsmart.net.in/api/v1`). As of Phase 5, **`/users`
(User Management) is wired to Phase 2's real CRUD API** — searchable/paginated table, create,
edit (role/thana/subDivision/designation), a separately-confirmed password reset, and deactivate,
all via `lib/api.ts`; gated `super_admin`-only per ADR-056 (nav link hidden for UX via
`Sidebar.tsx`'s `getRole()` check, but the real gate is the API's `requireRole('super_admin')` —
confirmed live: a non-super_admin token gets a real 403 from `GET /users`). As of Phase 6, **`/config`
(Configuration) manages exactly one non-secret value** per ADR-059 — the Apps Script Web App
deployment URL, via `GET`/`PATCH /config` — plus a read-only sync status panel (`GET
/config/sync-log`, last-successful-sync-per-type + recent activity, `super_admin`-only, same real
403 gate as `/users`). **The shared-secret sync credential is never entered, displayed, or
reachable from this page or any other web endpoint** — hand-provisioned into Secrets Manager only,
per ADR-059 §2; do not add a credential field to this page. As of this dashboard rework, **every
`/dashboard` widget is wired to a real endpoint**: the 4 top cards and the recency bar chart share
one `GET /stats/dashboard` fetch; the recent-reports table reads `GET /reports`; the approval-ladder
widget (`ApprovalQueue`) reads/acts on `GET /changes?awaitingMe=true` + `POST /changes/:id/approve`|
`reject` (ADR-026); the hierarchy panel (`SDOPPerformance`) reads `GET /stats/hierarchy` (ADR-055).
The mock "लाइव गतिविधि" feed and the fabricated "माह की रिपोर्ट" figure were removed outright — no
backing endpoint existed for either. `officers`/`tracker`/`notifications`/`profile` pages and the
`/stats/hierarchy` drill-down beyond the dashboard panel remain **mock/unwired** — no backend
endpoint yet for a cross-domain activity log or leaderboard; those stay out of Phase 1 backend
scope.

**`/stats` (आंकड़े और विश्लेषण)** is the real analytics surface and replaces the old mock
`/records/analytics` (now a redirect). Seven tabs, view state in the URL (`?tab=&from=&to=&sd=&thana=&sort=&cat=`):
अवलोकन (`/stats/dashboard` + `/stats/hierarchy`), रिपोर्टिंग (`GET /stats/reports/daily` — reports and
distinct cadres per IST day, with a date-range changer), क्षेत्र और अधिकारी (`/stats/hierarchy` incl. `?by=thana`
and `?by=officer`, plus `/stats/recency-by-thana`), कैडर प्रोफ़ाइल (`/stats/cadre-profile`: gender, age, caste, rank,
grade, fill rates), समर्पण रुझान (`/stats/surrenders`: by surrender year + reporting cohort), जेल/जमानत
(person counts by case stage / UAPA / जनहानि / FIR — exact server `total`s from one-row `GET /cadres` pages
with the case filters, no backend change) and कार्यप्रवाह (status mix + HQ-ready vs SDOP-waiting split for the
four approval queues — `total`s from each queue's own list endpoint via `countApprovalQueue`, plus the
"SDOP-वार लंबित अनुरोध" chart from `GET /stats/pending-approvals`: each pending request is on exactly one rung —
an SDOP's (bucketed by the sub-division owning the cadre's thana), HQ's, or nobody's (thana outside the 22) — with
the oldest wait per SDOP, so HQ knows whom to call to a meeting. Its buckets must sum to the four queues' pending
totals; `Category-Migration/stats-audit.mjs` checks that). The per-SDOP/per-officer "पूर्णता दर" ranked card was
removed deliberately (its flat 30-day figure disagreed with the category-tier recency shown beside it); the officer
scatter remains. Cadres on a thana outside the 22 are in the headline total but in no thana chart — the region tab
says how many rather than dropping them silently.
Charts are hand-rolled SVG/CSS in `components/stats/` (no charting library — the stack rule below
stands); series colours are the `--chart-cat-*` tokens in `globals.css`, palette-validated. Every chart
ships a table twin, a tooltip that never gates a value, and states its definition (thana completion is
*coverage*, SDOP/officer completion is 30-day *recency* — do not merge them). Snapshot charts say so
and do not respond to the date filter. The reporting/profile/surrenders/region-scatter/recency tabs
call endpoints that only exist on a backend that includes the Phase 1-2 stats work: on an older
backend those cards show "आंकड़े लोड नहीं हो सके।" (each fails independently). Still NOT built, because each
needs a new backend aggregate (never page thousands of rows into the browser to fake one): document/proforma
coverage by thana, approval turnaround and most-changed fields, app adoption, and case breakdowns by crime
thana / court / outcome.

## Stack (do not change without instruction)

- **Next.js 16.2.9 (App Router)**, React 19.2.4, TypeScript 5 (`strict: true`), Node 22.x.
- **Tailwind CSS v4, CSS-first** — configured via `@tailwindcss/postcss`; there is **no
  `tailwind.config.js`**. All tokens live in `app/globals.css`.
- Icons: `lucide-react` **v1.x** (note: not the common v0.x). Fonts via `next/font/google`.
- **No** state library, data-fetching library, `zod`, or `cn`/clsx/tailwind-merge helper.

## Design tokens — single source of truth: `app/globals.css`

- `@import "tailwindcss";` then an `@theme` block (`--font-sans`, `--color-brand: #0ea5c4`,
  `--color-navy`) plus a large `:root` block of CSS custom properties: brand cyan
  (`--brand`, `--brand-strong`, `--brand-soft`, `--brand-ring`), status colors
  (`--amber/-soft`, `--emerald/-soft`, `--violet/-soft`, `--rose/-soft`), surfaces, slate text
  hierarchy (never pure black), borders, 8pt spacing scale, radii, elevation, layout, motion.
- globals.css also defines the **type scale as utility classes** (`.t-h1`…`.t-h4`, `.t-body`,
  `.t-caption`, `.t-overline`) and **component primitive classes** (`.card`, `.btn`+modifiers,
  `.input`, `.badge`, `.nav-item`, `.stat-grid`, `.dash-card`, ...).

### Non-negotiables

1. **Consume tokens, never raw values.** Style with the primitive/semantic classes above and/or
   inline `style={{ ... }}` referencing `var(--token)`. Never hardcode hex/px in feature code.
2. **Legacy files vs new work.** `app/page.tsx` (landing) and `login/page.tsx` use hardcoded hex +
   inline `<style>` (an older "preserved palette"). **When editing those two files, preserve their
   existing style** — do not "modernize" them to tokens as a side effect. **Every new page/component
   uses the token system**, never the legacy hardcoded-hex pattern. Do not copy the legacy style into
   new files.
3. **Fonts are global.** Inter + Noto Sans Devanagari are loaded in `app/layout.tsx` as CSS
   variables and chained in `--font-sans`; `<html lang="hi">`. Never set font-family per element —
   Devanagari falls through automatically.

## Structure & components

- `app/` — App Router. `(dashboard)` route group gives authed routes a shared Sidebar shell with
  no URL prefix. `login/`, `page.tsx` (landing), `layout.tsx`, `globals.css`.
- `components/` — `ui/` primitives (`Button`, `Card`, `Badge`, `Text`, `Container` + `index.ts`
  barrel) consumed by feature folders `dashboard/`, `records/`, `profile/`, `landing/`, `layout/`.
- `lib/` — `constants.ts` (UPPER_SNAKE mock data, all Hindi) and `cadres.ts` (domain types +
  pure helpers like `applyFilter`, `formatDate`; **mirrored from the mobile app** so both platforms
  behave identically — keep them in sync).
- **Default to Server Components; add `"use client"` only where needed** (interactivity, hooks,
  browser APIs). Pure display pages/components stay server components.
- Function components. **Default export** for single-component files; **named exports** when a file
  exports several. Props typed with **`interface XxxProps`**; local unions use `type`; type-only
  imports use `import type`.
- **No `cn()` helper.** Compose classes manually: `[...].filter(Boolean).join(" ")` or template
  strings. Active state via `data-active={bool}` attribute selectors, not conditional class strings.
- Import alias **`@/` = project root** (tsconfig `"@/*": ["./*"]`); used for all internal imports
  (`@/components/...`, `@/lib/...`). Relative paths only inside a folder's own barrel.

## State, data, auth

- **No global store / Context.** Local `useState` / `useMemo` only; lift filter state and pass
  callbacks down as props (see `records/page.tsx`).
- **`lib/api.ts` is the one typed API client** — plain `fetch`, no React Query/axios. Every
  authenticated call goes through `apiFetch()`, which attaches the `Bearer` token and retries
  once through `POST /auth/refresh` on a 401 (single-flight, mirrors the mobile client's
  interceptor). Pages still not wired to the backend keep reading `lib/constants.ts` mock arrays.
- **Auth is real** (ADR-042 email+password, then TOTP for admin/super_admin — see `app/login/page.tsx`'s
  two-step form). Tokens live in plain (non-httpOnly) cookies — `proxy.ts` (Next 16's renamed
  `middleware.ts`) reads the access-token cookie server-side to gate every non-public route before
  the page renders. This is a real, server-enforced gate — a step up from the old sessionStorage
  flag — but the cookie is still readable by any script (no httpOnly), so it is not bank-grade
  security; per-role authorization stays the backend's job (API-enforced, never UI-only).

## Language

Hindi hardcoded in JSX and `lib/` mock data (labels, aria-labels, errors). No i18n library.

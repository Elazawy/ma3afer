# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js App Router (`apps/web`), TypeScript, Tailwind CSS v4, shadcn/ui, and the OpenNext Cloudflare Workers adapter (keeping the compressed Worker bundle under the 3 MiB Cloudflare Workers Free limit, with SSR strictly for public SEO pages and CSR for authenticated workspaces).

## Users

- **Primary — Student (طالب):** Egyptian General Secondary (**الثانوية العامة**, Grades 1–3 across Scientific Sciences `علمي علوم`, Scientific Math `علمي رياضة`, Literary `أدبي`, and Baccalaureate) students browsing public teacher profiles, watching free previews, topping up an internal EGP wallet, and studying purchased lectures, PDF attachments, and auto-graded quizzes on mobile-first devices.
- **Secondary — Teacher (معلم):** Approved educators publishing structured courses, sections, lectures, and monthly packages, answering lecture Q&A, and tracking purchases, entitlements, and earnings.

## Product Purpose

Ma3afer (**معافر**) is an Arabic-first online learning marketplace built specifically for Egyptian General Secondary students and independent teachers, enabling per-lecture and per-package discovery, prepaid EGP wallet purchasing, and mobile-first study.

## Positioning

Unlike generic video marketplaces or horizontal LMS tools, Ma3afer is built end-to-end for Egyptian General Secondary (`الثانوية العامة`): structured around Grades, Tracks, and Subject Offerings, supporting individual Lecture (`محاضرة`) and monthly Package (`باقة`) purchases in EGP alongside Free Previews (`معاينة مجانية`), auto-graded Quizzes (`اختبار`) with math rendering, and layered anti-piracy controls.

## Operating Context

- **Primary domain:** `mo3afer.com` (API at `api.mo3afer.com`).
- **Primary reading & viewing context:** Mobile-first Arabic (`lang="ar"`, `dir="rtl"`) Progressive Web App installed or opened on Android/iOS phones and desktop browsers during daily study sessions.
- **Vocabulary:** Strictly follows `GLOSSARY.md` (`معافر`, `الثانوية العامة`, `محاضرة`, `باقة`, `المحفظة`, `معلم`, `طالب`, `كورس`, `اختبار`, `معاينة مجانية`).

## Capabilities and Constraints

- Arabic-only at launch, built strictly RTL-first (`lang="ar"`, `dir="rtl"`).
- All UI copy is sourced from an i18n message catalog (`src/i18n/`) with no hardcoded UI strings so future English localization requires zero component rewrites.
- Typed API client generated from `apps/api/openapi.json` (`openapi-typescript` + `openapi-fetch`) and shared Zod/domain types from `@ma3afer/shared`.
- Public SEO pages use SSR; authenticated dashboards and media playback are client-rendered per ADR-0005.
- PWA manifest and install icons ship from `apps/web`.
- **M0 scope:** Only the live API + PostgreSQL health endpoint (`GET /health`) is implemented so far.

## Evidence on Hand

- Live API health status (`GET /health` returning `{ status: 'ok' | 'degraded', database: 'up' | 'down', timestamp }`).
- **Absences (do not fabricate):** No real teachers, courses, lectures, pricing, student counts, reviews, or testimonials exist in M0 and none may be invented as real claims.

## Product Principles

- **Arabic RTL Native:** Typography, layout flow, logical spacing, icons, and PWA metadata are designed natively for right-to-left Arabic reading rather than mirrored from LTR.
- **Honest Live Connectivity:** Public landing state surfaces real API and database health from the typed backend contract without placeholder metrics or fabricated social proof.
- **Lean Edge Budget:** Minimal client JavaScript, self-hosted fonts, and strict Worker bundle discipline to stay well below Cloudflare Workers Free's 3 MiB compressed limit.

## Accessibility & Inclusion

- Semantic HTML landmarks, explicit `lang="ar"` and `dir="rtl"`, high-contrast legible Arabic typography, keyboard-focusable controls, and `aria-live` / accessible status reporting for live system connectivity.

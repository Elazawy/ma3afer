# Ma3afer API (`@ma3afer/api`)

NestJS 11 + Prisma 7 REST API backed by PostgreSQL (`@prisma/adapter-pg`).

## Workspace Commands

Run commands from the repository root using **pnpm** and **Turborepo** (which builds `@ma3afer/shared` automatically before running API tasks):

```bash
pnpm build          # Build @ma3afer/shared and @ma3afer/api
pnpm lint           # Lint all workspace packages
pnpm typecheck      # Typecheck all workspace packages
pnpm test           # Run unit tests across the workspace
pnpm test:e2e       # Run Postgres-backed API integration tests
pnpm openapi:export # Export deterministic OpenAPI 3 spec to apps/api/openapi.json
pnpm dev            # Start development watchers
```

> **Note:** Running filtered `@ma3afer/api` commands directly (e.g. `pnpm --filter @ma3afer/api test`) requires `@ma3afer/shared` to be built first (`pnpm --filter @ma3afer/shared build`). Root Turborepo scripts handle this automatically via `^build`.

## Environment Variables

Copy [`.env.example`](./.env.example) to `.env` (and `.env.test.local` for integration tests):

| Variable | Description |
|---|---|
| `DATABASE_URL` | Primary PostgreSQL connection string used by Prisma CLI and runtime `PrismaService`. |
| `TEST_DATABASE_URL` | **Required** for `pnpm test:e2e` (never falls back to `DATABASE_URL` and must differ from it). Jest `globalSetup` applies Prisma migrations / schema push to this database before e2e suites run. |
| `DB_POOL_MAX` | Bounded `pg.Pool` max connections per process (`1..7`, default `5`). Sized for Heroku Postgres Essential-0's 20-connection ceiling across 2-dyno rolling deploys while reserving headroom for `pg-boss` and migrations (ADR-0005). |
| `DB_POOL_IDLE_TIMEOUT_MS` | Idle client timeout in milliseconds (default `30000`). |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | Connection acquisition timeout in milliseconds (default `5000`). |
| `ENABLE_OPENAPI_DOCS` | Set to `true` to expose `/docs` and `/openapi.json` when `NODE_ENV=production` (exposed by default in non-production environments only). |
| `PORT` | HTTP listen port (default `3000`). |

## Student phone verification

Set `WHATSAPP_PHONE_NUMBER_ID` to the Meta sender ID and `WHATSAPP_ACCESS_TOKEN` to an API-only token with permission to send messages. Set `WHATSAPP_AUTH_TEMPLATE` to the name of the approved Arabic (`ar`) authentication template with a copy-code button and a five-minute expiry. Missing configuration disables sending. Keep the token and codes out of logs.

Use `VerifiedPhoneAction` with the Student profile and a callback for the selected Top-Up, Purchase or redemption. The prompt sends only on explicit request. Codes expire after five minutes or five incorrect attempts. The Student can request a replacement after one minute.

Call `await requireVerifiedPhone(tx, user.id)` at the start of the server transaction, before creating a payment, consuming a Recharge or Content Code, or granting an Entitlement. Use the signed-in Student ID. The check holds a shared lock on the profile until commit and rejects unverified attempts with `403 VERIFIED_PHONE_REQUIRED`. The Ledger rechecks verification for Student-initiated postings. The Wallet withholds pending checkout links while unverified. Signed Paymob settlements of previously authorized Top-Ups and eligible Admin Refunds still credit the original Wallet. Viewing a Wallet and playing Free Previews need no verification.

## Admin account lookup and Registered Device resets

In **أجهزة الطلاب وهواتفهم** at `/admin/student-devices`, search by Student name, email or full Egyptian mobile number. Use the account details and last activity to confirm the selection. Search accepts local and international phone formats and Arabic digits. For more than 20 matches, narrow the query.

`POST /admin/student-devices/reset` takes a Student user ID and one or two active Registered Device IDs with their registration versions from the search response. A stale or mismatched selection rejects the entire request. The transaction revokes those devices and their refresh sessions, ends any associated Playback Session and records the acting Admin, device and time in `admin_device_resets`. The Student can sign in again within the two-device limit. The 30-day self-removal clock does not change.

## Admin review of Verified Phone conflicts

A valid WhatsApp code for a number already held by another account consumes the code and marks the claim for support. Find the requesting Student by email in **أجهزة الطلاب وهواتفهم** and select **مراجعة تعارض الهاتف**. Compare both accounts before confirming a correction to either number or releasing verification alone. A new OTP request supersedes the reviewed claim. If the decision is stale, search again.

`POST /admin/phone-conflicts/resolve` records the Admin, both Students, decision, numbers and time in `phone_reviews`. Correcting the claimant leaves the verified holder alone. Correcting the holder or releasing verification ends their Playback Session and invalidates outstanding codes for that number. Neither action transfers Wallet funds, Entitlements or verification. Ask the Student to request a fresh WhatsApp code to resume the original action.

## Paid Video playback

In the [Bunny Stream library security settings](https://github.com/BunnyWay/documentation/blob/main/stream/security-options.mdx), enable MediaCage Basic DRM and Embed View Token Authentication. Restrict allowed domains to the web app and block direct access. Configure the API with the matching `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_WEBHOOK_SECRET` and `BUNNY_STREAM_TOKEN_AUTH_KEY`. Use the library's token key for playback. Verify the library settings independently since a ready database record alone cannot guarantee that MediaCage is enabled.

`POST /student/courses/:courseId/lectures/:lectureId/items/:itemId/video/playback` checks the signed-in Student's Verified Phone, current Lecture or Package access, publication and Video readiness on each request. Keep the private response, signed URLs and phone numbers out of logs. Each successful start replaces the Student’s previous Playback Session. The signed URL and lease last at most 30 seconds, capped at the last full second of access. An issued URL can remain valid until that deadline.

The [embed token protects loading the iframe](https://github.com/BunnyWay/documentation/blob/main/stream/security.mdx). The web player keeps the same iframe and sends a `PATCH` to the same path every five seconds with the session ID and newly watched intervals in milliseconds. Each update checks the original Registered Device, Student, Video, lease and current access. The app removes the iframe on denial or timeout. Closing the Video sends a final update with `stop: true`. If the player disconnects, the lease expires automatically. A handoff does not revoke sign-in cookies or remove devices.

[Bunny Player.js events](https://bunny.net/blog/introducing-player-js-support-for-bunny-stream-advanced-player-control-and-monitoring-api/) provide viewing samples. The client skips seeks and pauses. The API merges overlapping intervals per Student and Video and limits new coverage to twice elapsed time. This measures reported playback, without proving attention. Percentages use the provider duration and stay at zero while it is unknown. A Lecture is complete when every Video has at least 95% coverage. Quiz pass status and View Count are independent.

### Price and access limits

Admins can open **حدود السعر والوصول** at `/admin/content-limits`. The panel displays EGP and saves all five limits together using `PUT /admin/content-limits`. Use `GET` on the same path to read them. The initial values are `{"minPricePiasters":1000,"maxEarlyExpiryDays":365,"maxLateExpiryDays":0,"minViewLimit":1,"maxViewLimit":10}`. The minimum is a positive integer in piasters. Both day offsets are integers from 0 to 3650. The positive view bounds are inclusive and may be equal.

The minimum applies to paid Lecture and Package pricing, new Wallet Purchases and Content Code issuance. Teachers must bring draft prices, including those copied by cloning, up to the current minimum before submitting a Course. Raising the minimum leaves existing prices, Purchases, issued codes and Free Previews intact. Expiry and view bounds govern new Teacher edits. Changing the bounds preserves existing Entitlements and View Counts.

### Per-Video view limits

Each paid Lecture and Package defaults to four views per Video. Admins read or change the inclusive range for future Teacher edits with `GET` or `PUT /admin/view-limit-bounds`. The initial range is `{"minViewLimit":1,"maxViewLimit":10}`. If four falls outside the range, new content starts at the nearest allowed value. The owning Teacher can choose **الحد الأقصى للمشاهدات لكل فيديو** in the course editor or send `targetType` (`LECTURE` or `PACKAGE`), `targetId` and an integer `viewLimit` to `PUT /teacher/courses/:courseId/view-limit`.

Changes apply to current and future access. Wallet Purchases and Content Code redemptions share one View Count per Student and Video. When several routes grant access, the highest active limit applies. Study and playback return `viewLimit` and `remainingViews` for each paid Video.

Unique intervals accumulate across interruptions until 70% of the Video has been watched. The rest of that Playback Session can still increase lifetime progress. A new session starts fresh coverage after a counted view. Once no views remain, new starts return 403 with `VIEW_LIMIT_REACHED`. If a previous viewing lacks a duration, a new start refreshes Bunny metadata and returns 409 if the duration is still unavailable. Migration preserves watch percentages and starts each View Count at zero.

### Real Bunny smoke check

1. Use an isolated test deployment with a real Bunny library and a test Student with a Verified Phone and access to a published paid Lecture. Prepare two ready Videos and a separate published Free Preview. Set the playback TTL to 30 seconds for this check and restart the API.
2. Open the Arabic Lecture and choose the second Video. In the network panel check that only its playback request returns a private, non-cacheable signed URL. Verify the phone is absent from the URL and public data. Start the protected stream and confirm seeking and audio work. Check that an unsigned embed and an expired signed embed fail to load from the allowed domain.
3. Watch for several four-second moves. Only the test phone should appear, semi-transparent and within the picture. Use **ملء الشاشة** on desktop and a supported mobile browser, rotate the device and exit fullscreen. Check that controls remain usable and the watermark stays visible. The app uses wrapper fullscreen where available and disables iframe fullscreen and picture-in-picture. Test inline playback on browsers without wrapper fullscreen.
4. Watch past two renewals and check for fresh leases without a restart. Seek forward, replay a segment and reload on another Registered Device. Confirm only unique viewing counts. Start playback there and confirm the original player stops with an Arabic explanation. Unpublish the Lecture or revoke the last Entitlement. The next authorization must fail, the player and phone must disappear and an Arabic explanation must appear. Repeat with a near-expiry Entitlement to check the access deadline.
5. Confirm a signed-out visitor can play the Free Preview and the owning Teacher can use their editor preview, both without a Student watermark. Restore the original TTL.

## Lecture PDF Attachments

Use a separate S3-compatible Bunny Storage zone for PDFs. Set the `BUNNY_ATTACHMENTS_*` variables in the API environment example. Match the regional S3 endpoint to the zone. Browser uploads need HTTPS and cross-origin PUT support for `Content-Type` and `x-amz-checksum-sha256`. Each PDF is limited to 50 MiB. The browser sends only metadata and the Base64 SHA-256 checksum to the API.

Connect the storage zone to a Bunny CDN Pull Zone with Advanced Token Authentication enabled and IP validation disabled. Use the matching token key and CDN base URL, without a query or fragment. If the URL includes a path prefix, configure the CDN to map that prefix to the storage root. Verify that unsigned URLs are denied and no public Pull Zone exposes the same objects.

For paid PDFs, configure the Pull Zone to return `Content-Disposition: attachment` for PDF downloads. The client requests `GET /student/courses/:courseId/lectures/:lectureId` after navigation, then `GET /student/courses/:courseId/lectures/:lectureId/items/:itemId/attachment` when the Student requests a file. Both recheck current access and publication. A signed Bunny link lasts at most the configured TTL or the remaining access time, whichever is shorter. Unpublishing or revoking access blocks new links immediately. Already issued links can work until their signed deadline.

## Access expiry

An Academic Year ends after June 30 in Cairo. For example, access for 2026/2027 ends at the start of July 1, 2027. Admins can read or replace the bounds with `GET` or `PUT /admin/access-expiry-bounds`. The default body is `{"maxEarlyExpiryDays":365,"maxLateExpiryDays":0}`. Both limits count calendar days relative to June 30 and apply to new edits.

In **مدة الوصول وعدد المشاهدات**, the owning Teacher selects a paid Lecture or Package and sets its last accessible day. `PUT /teacher/courses/:courseId/access-expiry` accepts `targetType`, `targetId` and `accessEndsOn` (YYYY-MM-DD or null for the default). The saved offset follows changes to a draft's Academic Year. Each Wallet Purchase or Content Code redemption records the applicable deadline at grant time. The code batch's `expiresOn` is the last day to redeem. Changing the offer leaves existing Entitlements intact. Migration assigns the Academic Year default to grants with no expiry.

Send the reviewed `accessEndsOn` at checkout to detect a changed deadline. Wallet `access.lectureExpiresAt` and `access.packageExpiresAt` give each accessible ID's exclusive deadline. For overlapping access the latest valid deadline applies.

Run `STUDY_BROWSER=1 pnpm --filter @ma3afer/api test:e2e study.e2e-spec.ts` with an isolated test database, Chrome, port 3000 free and the web dev server running on 3001. The tests use a fake Bunny adapter.

## Enrolled Students

In the Course editor, expand **الطلاب المسجلون** to see everyone with a current Entitlement to a published Lecture or a Package in that Course. Select a Package to see only its current holders. Direct access to a Lecture in the Package does not enroll the Student in that Package. Unpublishing the Course clears both lists until republication.

`GET /teacher/courses/:courseId/students` accepts an optional `packageId` and requires the approved Teacher who owns the Course. It returns a distinct count and a list of Student profile IDs and Arabic names. The list refreshes when opened or filtered.

## Video View Counts

In the Course editor, open **مشاهدات الفيديوهات** beside a Lecture. Each opening fetches the current totals in Lecture Item order, including Videos with zero views. A Lecture with no Videos returns an empty list.

`GET /teacher/courses/:courseId/lectures/:lectureId/view-counts` requires the approved Teacher who owns the Course. Each row contains the Lecture Item `id`, `title` and `viewCount`. The report sums the same qualifying viewings used by Student playback across all Students, independent of how many Entitlements cover the Lecture. Reading it leaves Playback Sessions and view allowances unchanged.

## Lecture Q&A

Students with current Lecture or Package access can ask questions on the study page. In the Course editor, the owning Teacher opens **أسئلة المحاضرة** beside a Lecture to answer once or hide a question and its answer. Hidden questions remain visible to that Teacher.

Questions and answers accept text, up to four images, or both. JPEG, PNG and WebP images use the Bunny Storage configuration above, with a 5 MiB limit per image. The API checks size, type and successful decoding before publishing. Use still images up to 25 megapixels. The browser uploads directly to storage and can retry without publishing a partial message.

The API checks the parent question and current access on every image request, fetches the bytes from Bunny using an internal signed URL and serves them with private, no-store caching. Hiding the question or losing access blocks new Student reads immediately. The pg-boss cleanup job runs every 15 minutes and removes unclaimed uploads at least an hour after their upload windows expire.

With the same browser setup described above, run `STUDY_BROWSER=1 pnpm --filter @ma3afer/api test:e2e lecture-questions.e2e-spec.ts` to exercise both enrolled Students, an outsider, the owning Teacher and an unrelated Teacher.

## Student Wallet

Run `psql "$DATABASE_URL" -f apps/api/prisma/reconcile-ledger.sql` from the repository root to check the ledger. A transaction or total with `valid = false` needs investigation. Account balances are signed integer piasters.

The PostgreSQL suite covers postings and direct Wallet requests. For the browser reload check, start the web dev server on port 3001 with `pnpm --filter @ma3afer/web dev`. With Chrome installed, port 3000 free, and an isolated `TEST_DATABASE_URL` configured, run this from the repository root in another terminal.

```bash
WALLET_BROWSER=1 pnpm --filter @ma3afer/api test:e2e wallet.e2e-spec.ts recharge-codes.e2e-spec.ts
```

## Account notifications

Set `RESEND_API_KEY` and `NOTIFICATION_EMAIL_FROM` to a Resend API key that can send and retrieve emails and a sender on a verified domain. Set `WEB_BASE_URL` to the web app for email links. The PostgreSQL integration tests use a fake email client.

`GET /notifications` lists the signed-in account’s messages newest first across role changes. Pass `expectedUserId` to detect a session change (409). The Student-only route `GET /student/notifications` remains available.

A paid Paymob Top-Up or redeemed Recharge Code creates a private confirmation in the Wallet transaction. Teacher Application reviews record one decision per submission in the review transaction. Approvals link to `/teacher` and rejections link to `/teacher/apply`. The rejection reason and identity documents stay in the application. To add an event, call `notify(tx, notice)` inside its transaction with a stable event key, recipient, Arabic message, local path and Arabic link label.

A Lecture's first public appearance creates one announcement per Student with current access to a published Lecture or a Package in its Course. Both channels link to the public Course outline. Study access still requires the usual Entitlement and Quiz Gate checks. Publication records `has_been_public` even if nobody is enrolled, so restoring visibility cannot announce old Lectures to Students who gain access later. The migration uses Course release and Lecture moderation dates to preserve Lectures hidden before the first release.

When a Teacher answers a Lecture question, the answer and the asking Student's notification commit together. The inbox and email link to the answer on the study page without including question text, answer text or images. Opening the link checks current Lecture access and question visibility, including after sign-in.

Send the `submissionNumber` returned by the Admin detail endpoint when approving or rejecting a Teacher Application. A stale review returns 409. Omitting the number selects submission 1 for compatibility with older clients. The migration assigns 1 to previously submitted applications, including reopened drafts, so a delayed retry cannot decide their next submission.

The pg-boss job `send-notification-emails` checks for due messages every minute. It uses the recipient’s Google identity email and leaves messages pending if that address is absent. Failed sends remain due for retry, including when the sender is unconfigured. The worker records the provider ID on acceptance and checks [delivery status](https://resend.com/docs/api-reference/emails/retrieve-email) on subsequent runs. It waits for pending mail and resubmits only after an explicit send failure. A null `email_due_at` ends processing, including for permanent bounces and suppressions.

Retries reuse a [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) based on the notification ID. A confirmed failure adds the failed provider ID to the next key. Resend retains keys for 24 hours. Automatic retries stop after 23 hours for a send with an uncertain outcome. Check rows with `email_due_at IS NOT NULL AND email_retry_until <= now()` against the provider log before resuming delivery. Explicit rejections without any prior uncertain attempt remain eligible for retry. Monitor subsequent delivery or bounce events in Resend using the provider ID.

## Lecture and Package Purchases

A Student confirms the displayed price in integer piasters through `POST /student/lecture-purchases` with `lectureId`, `pricePiasters` and `expectedUserId`. The API rejects a session switch after review and always identifies the Wallet through the authenticated account. The response and later `GET /student/wallet` reads include the Purchase and direct Entitlement IDs in the debit's activity row. Retrying a completed Purchase returns the current Wallet without a second debit.

For a Package, send `POST /student/package-purchases` with `packageId`, `pricePiasters`, `expectedUserId`, the displayed public `lectureIds` and the subset `overlapLectureIds` the Student can already access. The full price applies. Review the offer again if membership or overlap changes before confirmation. The private Wallet includes current `access.lectureIds` and `access.packageIds` when available. Receipt IDs remain historical.

A single Package Entitlement covers all current members. Teacher edits and Purchases lock the Course before checking membership. Any previous Package Entitlement blocks removals, including a grant without a Purchase. Direct and Package access exclude revoked and expired Entitlements.

The initial `platform_settings.commission_rate_bps` is 1,000 (10%). A non-null `teacher_profiles.commission_rate_bps` overrides it, including zero. The Purchase stores the applied rate, rounds Platform Commission to the nearest piaster with ties rounded up, and credits the exact remainder to pending Earnings. Zero-value legs are omitted. The reconciliation report checks each split against its saved rate and the accounts credited and debited.

### Platform Commission

Admins can open **عمولة المنصة** at `/admin/platform-commission` to view and change the global default rate and per-Teacher overrides. `GET /admin/platform-commission` returns the current global rate and every approved Teacher’s override (`null` when absent) and effective rate from a single snapshot. `PUT /admin/platform-commission` updates the global rate with `{ "commissionRateBps": 0..10000 }`. `PUT /admin/platform-commission/teachers/:teacherId` adds or updates an approved Teacher’s override (`0..10000`, where `0` is distinct from `null`) or clears it (`null`) to restore the current global rate. Changes apply only to future Lecture and Package Purchases and Content Code batches, leaving previously recorded rates, Ledger Entries and pending Earnings intact.

### Refund policy, eligibility and confirmation

Admins can open **الاسترداد واحتجاز الأرباح** at `/admin/refunds` to configure the Earning hold period and Refund watch threshold and check whether a Lecture or Package Purchase qualifies for a Refund without mutating the Wallet, Earnings or access.

- `GET /admin/refunds/policy` and `PUT /admin/refunds/policy` read and update `platform_settings.earning_hold_days` (default `7`, minimum `3`, maximum `365`) and `platform_settings.refund_watch_threshold_percent` (`1–100`, or `null` when unconfigured). Changing `earning_hold_days` takes effect on the next `settle-teacher-earnings` run.
- `GET /admin/refunds/eligibility?receipt=<id>` looks up a Purchase by its Wallet receipt Transaction ID (`purchases.transaction_id`) or Purchase ID (`purchases.id`) inside a read-only `RepeatableRead` snapshot. Content Codes, Content Code Entitlements and Content Code batch transactions return `409 Conflict` (`CONTENT_CODE_NOT_REFUNDABLE`); unknown receipts or non-Purchase Ledger Transactions return `404 Not Found` (`PURCHASE_NOT_FOUND`).
- A Purchase is eligible only when `status = 'COMPLETED'` (unrefunded), its Earning has not settled (`settlement_transaction_id IS NULL`), current time is strictly within the first three days (`now < posted_at + 72h`, disjoint from the minimum 3-day settlement window), a watch threshold is configured (`refund_watch_threshold_percent IS NOT NULL`), and duration-weighted unique watch coverage is strictly below that percentage (`watchedMs * 100 < thresholdPercent * knownDurationMs`).
- `POST /admin/refunds` accepts only `{ "purchaseId": "<uuid>" }` from the reviewed Purchase. It locks the Purchase and Entitlement against settlement, serializes with Student playback and rechecks the Admin role, current policy, watch coverage and original Ledger Entries. A stale or repeated confirmation returns `409 Conflict`. After a lost response, look up the receipt again to check the outcome.
- A successful confirmation returns the updated review with `refund.adminId`, `refund.transactionId` and `refund.refundedAt` from the reversal posting. The Student Wallet links the credit to the sale with `refundOfTransactionId`. Both the Wallet and Teacher Dashboard keep the original sale marked `REFUNDED`. Only the purchased Entitlement is revoked. No card payment is initiated.
- Run `prisma/reconcile-ledger.sql` to compare every reversal with the original posting by account and integer piasters.
- **Watch coverage rules**:
  - **Duration & replays**: Coverage sums unique merged `video_progress.segments` clipped to each in-scope Video’s `duration_seconds`, weighted by total duration across Videos (`sum(watchedMs) / sum(durationMs)`). Replays and multiple views do not multiply coverage.
  - **Live Package membership**: For a Package Purchase, in-scope Lectures are resolved live from `package_lectures` (published paid Lectures, plus any member Lecture on which the Student already recorded progress). Adding a paid published Lecture to a Package immediately updates coverage; Free Previews and unpublished drafts without progress are excluded.
  - **Overlapping access**: Because `video_progress` is tracked per `(student_id, video_id)`, viewing recorded through any overlapping Lecture/Package Purchase or Content Code Entitlement counts toward coverage, and active overlapping Entitlements are surfaced in the eligibility response.
  - **Missing Video durations**: Only `READY` Videos (and any Video with recorded progress) are in scope. If an in-scope Video lacks a positive `duration_seconds`, zero watched segments across all in-scope Videos yields `0%` coverage; if any viewing occurred (`watchedMs > 0`), coverage cannot be proven below threshold and fails closed (`MISSING_VIDEO_DURATION`).

## Teacher Earnings

`GET /teacher/dashboard` returns the signed-in Teacher’s Wallet sales and Earnings in integer piasters. Each Purchase appears once with its recorded price, Platform Commission and net Earning. Pending and available balances come from the Teacher’s Ledger Accounts. Withdrawals count the Teacher’s available Earnings debited in transfers paid entirely to Payout Clearing. Content Code batch debits appear separately.

With the Student Wallet browser setup above, run `WALLET_BROWSER=1 pnpm --filter @ma3afer/api test:e2e lecture-purchases.e2e-spec.ts` to check the dashboard before and after issuing a batch.

The API runs the `settle-teacher-earnings` pg-boss job at the top of each hour. The database role needs permission to create the `pgboss` schema on first startup. The worker uses the API database and TLS settings with up to two additional connections per process.

Set `platform_settings.earning_hold_days` in whole 24-hour periods. It defaults to seven days and must cover the three-day Refund window. The current setting applies to all pending Earnings, measured from the original Ledger Transaction's posting time. Each run includes overdue Purchases, so missed runs require no manual replay. A failed transfer rolls back independently, and the job retries it after processing the other Purchases.

Only completed Purchases with unrevoked access and a matching positive pending credit qualify. Each transfer debits pending and credits available for the same Teacher. The Purchase links to that transfer through `settlement_transaction_id`. The reconciliation report checks both amounts against the recorded Earning.

## Monthly Payout Requests

Admins set a positive whole number of piasters at `/admin/payouts` using `PUT /admin/payouts/minimum`. The initial `minimumPayoutPiasters` is null, so requests are disabled until an Admin sets the minimum.

The Teacher Dashboard shows the available Ledger Account balance, the amount reserved by open requests (`requestedPiasters`), the remainder (`spendablePiasters`) and the Teacher’s request history. The Content Code workspace reports that same remainder as `availablePiasters`. Both operations serialize on the Teacher’s user row. Requesting a payout leaves the Ledger Accounts unchanged.

Send the signed-in `teacherId`, reviewed `minimumPayoutPiasters` and `spendablePiasters`, `amountPiasters`, `method` (`BANK_TRANSFER`, `INSTAPAY` or `MOBILE_WALLET`) and a new UUID `requestId` to `POST /teacher/payout-requests`. Retry the identical body after an uncertain result to retrieve the same request with its current status. On a conflict, refresh the dashboard before confirming updated terms.

Admins list requests awaiting review with `GET /admin/payouts/requests` and send `{"status":"APPROVED"}` or `{"status":"REJECTED"}` to `PUT /admin/payouts/requests/{id}/decision`. The same Admin can repeat the same decision to retrieve the original receipt. A different decision or reviewer gets a 409. Approval keeps the amount reserved for manual transfer. Rejection releases it. Neither decision posts a Ledger Transaction.

Admins can list approved requests with `GET /admin/payouts/requests/approved`. After transferring the approved amount manually by the listed method, send `{"reference":"…"}` to `PUT /admin/payouts/requests/{id}/payment`. The reference must be nonblank and at most 200 characters. The application never sends money. On an uncertain result, retry with the same Admin and reference to retrieve the original receipt. A different Admin or reference gets a 409 once paid.

Recording payment saves the reference, Admin and timestamp on the request alongside its original method. The request becomes `PAID` in the same transaction that debits available Earnings and credits Payout Clearing. The reservation ends, leaving spendable Earnings unchanged. The reconciliation report checks both entries against the request.

Each decision and payment commits with a private Arabic notification. The inbox and email link to the request in the signed-in Teacher’s history at `/teacher#payout-{id}`. The message omits transfer details.

With the Student Wallet browser setup, run `WALLET_BROWSER=1 pnpm --filter @ma3afer/api test:e2e payout-requests.e2e-spec.ts` to exercise Admin configuration, a lost response, retry, review and the notification link after reload in Chrome.

## Teacher Content Codes

Approved Teachers open أكواد المحتوى on `/teacher`. `GET /teacher/content-code-batches` lists eligible published content, available Earnings, the effective commission rate and the Teacher's batch history. Review the unit price, quantity (1–1,000), rate and inclusive Cairo expiry before issuing. Send the reviewed terms and a fresh UUID as `requestId` to `POST /teacher/content-code-batches`. Reuse that UUID for retries of the same confirmation.

Issuance rounds the total commission once to the nearest piaster, with ties rounded up. The batch stores the unit price, rate and amount. A zero charge needs no ledger posting. Otherwise the transaction moves available Earnings to Platform Revenue. Reconciliation checks the batch size and both postings.

Reopen a batch to see each code's status and download active codes as plain text. Treat the file as private. Revoking an active code is permanent and leaves the original commission in place.

## Student Content Codes

Students enter a Teacher's code on `/student`. With a Verified Phone, send `{ "code": "…" }` to `POST /student/content-codes/redeem`. Student Home also sends the displayed Student’s ID as `expectedUserId` to prevent redemption after an account switch. A successful response identifies the Lecture or Package by type, ID, current title and Course ID. The code and Entitlement are linked in one transaction. Redemption creates no Purchase or Ledger Transaction. If the target is unavailable or the Student already has a valid direct Entitlement for that target, the code stays unused. A new code can replace an expired or revoked Entitlement while preserving the earlier Purchase or code history.

## Recharge Code batches

Admins can issue and reopen batches at `/admin/recharge-codes`. Each batch contains 1–1,000 codes to bound the cost of synchronous PDF generation. The API accepts an integer value in piasters. Codes remain valid through the selected date in Cairo. Only approved Teachers may be tagged, and attribution gives them no access to the batch.

Re-exporting includes every original code and its current status. Distribute only active cards. The database stores recoverable codes for reprints, so protect database dumps and downloaded files like prepaid cards. Revocation affects only unredeemed, unexpired codes.

## Paymob sandbox Top-Ups

Use an Egyptian **test** merchant on the production hosts while [staging is paused](../../docs/adr/0006-pause-staging-until-mvp.md). Use test Student accounts only. Never use real payment details, cash or live credentials. Keep checkout URLs, callback query strings, payment payloads and secrets out of logs.

1. Apply the API migrations and configure WhatsApp verification as above. Set the Heroku API config vars in [.env.production.example](./.env.production.example) with the merchant's test secret key (`sk_test_`), public key (`pk_test_`), HMAC secret and separate numeric **test** integration IDs for cards, Egyptian wallets and kiosks. Both keys can carry an Egyptian `egy_` prefix. The Wallet lists only methods with configured test credentials and integration IDs.
2. Check that `API_PUBLIC_URL` is `https://api.mo3afer.com` and `WEB_BASE_URL` is `https://mo3afer.com`. The API creates a [Paymob intention](https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention) restricted to the chosen integration. If the dashboard requires callback defaults, use `https://api.mo3afer.com/webhooks/paymob` for the processed POST and `https://mo3afer.com/student` for the browser response. Only the [signed transaction POST](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/transaction-callbacks) can settle a Top-Up.
3. Sign in at [Student home](https://mo3afer.com/student), note the balance and start a **125.50 EGP** card Top-Up. Complete the phone challenge if prompted. Reload before paying and check for **بانتظار الدفع**, a deadline, a continuation link and an unchanged balance.
4. Choose **متابعة الدفع** and use Paymob's sandbox success card. Confirm the test dashboard shows a successful EGP transaction for 12,550 piasters and a 200 callback. Return to the Wallet and choose **تحديث المحفظة** if the callback arrived after the redirect. Check **تم الدفع**, one **إيصال الشحن** with a transaction ID and a balance increase of exactly 125.50 EGP. Reload and, if available, redeliver the callback. The receipt ID and balance must stay the same.
5. Repeat with a sandbox mobile wallet and confirm on the test phone simulator. For a [kiosk](https://developers.paymob.com/paymob-docs/payments-and-features/payment-methods/kiosk-egy), save the reference shown in hosted checkout for the enabled Fawry/Aman network. Use only a Paymob test settlement facility. If the merchant lacks kiosk simulation, leave it disabled and use the fake provider suite below. [Paymob documents sandbox limitations](https://developers.paymob.com/paymob-docs/ai-solutions/ai-agent-skill).
6. Try a declined card and an abandoned checkout. Expect **فشل الدفع** after final failure or **انتهت مهلة الدفع** after expiry, with no credit. The requested payment windows are one hour for cards and wallets and 72 hours for kiosks. Wallet reads derive expiry from the deadline even without a callback. Run the reconciliation query above and match the receipt to a balanced transaction, with equal and opposite changes to the Student Wallet and Paymob Clearing.

A declined transaction stays failed. Paymob may send a [distinct retry on the same order](https://developers.paymob.com/paymob-docs/ai-solutions/ai-agent-skill) before the deadline. Only one success can post. The deadline applies when the API receives the callback, before it waits for any database locks. A transaction creation time can precede kiosk settlement. Investigate any `Late Paymob success` warning by matching the internal Top-Up ID to the dashboard special reference. An expired Top-Up receives no automatic credit.

For local coverage, run `pnpm --filter @ma3afer/shared build` followed by `pnpm --filter @ma3afer/api test:e2e top-ups.e2e-spec.ts` with an isolated test database. The suite fakes Paymob HTTP responses and exercises real HMAC verification, expiry, concurrent delivery, rollback and ledger reconciliation without merchant credentials.

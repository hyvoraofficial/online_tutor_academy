# ScholarB Academy — External Services Register

This register lists **every external dependency and environment variable** discovered directly in the codebase (`process.env.*` and `package.json`). All core internal workflows (closed-loop wallet, double-entry ledger, sponsor receipts/allocations, marketplace checkout, enrollments, attendance, assignments, assessments, internal mailbox, announcements, SSE, certificates, career centre, Zoho CSV dry-run) function **with zero external provider subscriptions**.

| Category | Provider | Req / Opt | Affected Features | Exact Env Vars (from codebase) | Current Status | Behavior When Unconfigured |
|---|---|---|---|---|---|---|
| **Database** | PostgreSQL / Supabase Postgres | **Mandatory** | All persisted modules | `DATABASE_URL`, `DIRECT_URL`, `DB_SSL_CA`, `DB_SSL_REJECT_UNAUTHORIZED` | **Configured locally** (`127.0.0.1:5439`) | App fails closed on startup |
| **File Storage** | Supabase Storage / S3-compatible | **Mandatory for prod files** | Materials, submissions, receipts, attachments, recordings, resumes | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `STORAGE_BUCKET_NAME`, `MAX_STUDY_MATERIAL_SIZE_MB` | **Not configured locally** | Logs warning; never fabricates URLs |
| **Online Payments** | Razorpay | Optional | Online tuition fees, online sponsor funding, online course checkout | `RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET` | **Not configured** | Fail-closed HMAC-SHA256 webhook rejects requests (`403`/`400`); offline receipts & internal wallet stay fully operational |
| **Banking / Payouts** | RazorpayX / Bank API | Optional | Automated instructor bank payouts | *(none yet — future adapter)* | **External approval required** | Internal payroll calc & manual payment recording work fully |
| **Live Video** | Jitsi / JaaS (or Zoom/Meet) | Optional | Embedded virtual classrooms | `JITSI_DOMAIN`, `NEXT_PUBLIC_JITSI_DOMAIN`, `JITSI_APP_ID`, `JITSI_APP_SECRET` | **Not configured** (demo domain fallback) | Scheduling, attendance & notes work independently; do NOT use unauthenticated public rooms for minors in prod |
| **Transactional Email** | Resend / SMTP / Zoho Mail | Optional | Activation links, password reset emails, external guardian/sponsor emails | `EMAIL_PROVIDER`, `RESEND_API_KEY`, `SMTP_HOST`, `SUPPORT_EMAIL` | **Not configured** | Internal mailbox & in-app notifications work fully; outbound logs mark `simulated` (demo) or `provider_config_required` (prod) |
| **SMS & OTP** | MSG91 / Twilio | Optional | SMS reminders & OTP | *(interface preserved)* | **Not configured** | Disabled safely; zero universal OTPs |
| **WhatsApp** | Meta WhatsApp Business API | Optional | External guardian/student WhatsApp messages | *(interface preserved)* | **Not configured** | Disabled safely; never claims delivered |
| **Calendar Sync** | Google Calendar / MS Graph | Optional | Two-way external calendar sync | *(future adapter)* | **Not configured** | Internal IANA TZ-aware calendar works independently |
| **Shipping / Courier** | Shiprocket / Courier API | Optional | Physical kit tracking | *(future adapter)* | **Not configured** | Manual fulfillment & hold capture work independently |
| **Accounting / Tax** | Zoho Books / GST e-Invoicing | Optional | Statutory accounting & GST e-invoicing | *(future adapter)* | **External approval required** | Operational double-entry ledger works independently; statutory mapping requires accountant approval |
| **AI Assistant** | Gemini / OpenAI | Optional | Optional drafting/summaries | *(none required)* | **Disabled** | Zero core dependencies |
| **CAPTCHA** | Cloudflare Turnstile | Optional | Public enquiry anti-bot | *(future adapter)* | **Not configured** | Server rate-limiting middleware active independently |
| **Error Monitoring** | Sentry / Better Stack | Optional | External crash & uptime alerting | *(future adapter)* | **Not configured** | Structured logs & `GET /api/v1/health` active internally |
| **Zoho Migration** | CSV Export Import | Optional | Importing legacy Zoho records | *(none — offline CSV)* | **Configured** (`/admin/zoho-import`) | Non-destructive dry-run validator & duplicate detector |

## Webhook & Security Notes
- **Razorpay Webhook:** `POST /api/v1/finance/webhooks/razorpay` — requires `RAZORPAY_WEBHOOK_SECRET`, verifies raw body HMAC-SHA256 with `crypto.timingSafeEqual`. No bypass strings exist.
- **Public Enquiry Webhook:** Protected by `PUBLIC_WEBHOOK_API_KEY` when configured.
- **No Raw Secrets in Frontend:** `/api/v1/integrations/status` returns only status enums and env variable *names* — never secret values.
- **Live Verification Required:** None of the unconfigured third-party providers above are classified as production-verified until sandbox/live credentials are supplied and tested.

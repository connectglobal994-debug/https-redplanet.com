# Red Planet engineering continuation — 2026-12-26

## Scope and release boundary

Candidate branch: `engineering/experience-auth-careers-20261226`, based on the Stripe sandbox candidate commit `f7951cf823aab901c90c7273b8bd50815f956d20`. Current GitHub repository `connectglobal994-debug/www.xxxredplanet.com` is the renamed repository formerly known as `https-redplanet.com` (same GitHub repository ID). Keep this work out of production until review and environment-specific acceptance.

The approved subscription tiers remain Free USD 0, Recommended USD 20/month and Pro USD 42/month. Stripe test configuration is still intentionally disabled; do not promote or swap in live keys while account verification and commercial billing acceptance remain incomplete. No payment/provider credentials are included in this branch.

## Shipped in this candidate

- Account: explicit confirmation resend using the existing Supabase SDK, without a password, and a 60-second UI cooldown; provider rate limits remain authoritative. Expired email-link and unconfirmed-account guidance, verified password sign-in, existing secure session/cookie bridge and logout preserved. No raw password persistence, forced email verification bypass or automatic repeated messages.
- Home: original, optimized Mars-horizon artwork; responsive, fully interactive destination cards; direct listening, careers, research, AI, media and portal links. Existing team, studio, operations and trading destinations remain accessible without changing their permissions.
- Listening: new `/listen` uses the same approved catalogue API and player as the primary Music workspace. Legacy `/listen.html` forwards to it.
- Careers: candidate profile, CV, applications, listings and user-controlled keyword matching; original, local practice exercises for AI evaluation; explicit entry to existing AI Studio with a career-coaching prompt. No fake job listings, paid projects, assessments, earnings, automatic applications or employer selection decisions. Keyword matching is not an AI hiring score.
- Platform directory: Research and Jobs now go to their specific routes rather than the directory itself.

## Verified offline

- `npm ci` installed the locked packages. Local Node 24 differs from configured deployment runtime Node 26.
- `npm test`: 135 pass, 0 fail, including mocked Supabase SDK resends, provider rate-limit propagation, signup/signin/signout, destination source checks, candidate keyword comparison, and Stripe fail-closed rules.
- `npm run typecheck`, `npm run lint`, `npm run build`: passed.
- Local Next.js production-build HTTP smoke: 29 unique home-page link destinations, 11 named critical routes and the WebP hero asset returned HTTP 200. Stripe status without test configuration: authenticated=false, configured=false, eligible=false, testMode=true.
- Browser UI automation could not run locally: the supplied Chromium launcher points to a missing executable. The above is route/build/mocked-behavior evidence, not a claim of interactive browser acceptance or actual email delivery.

## Connected production data (read-only)

- `rp_jobs`: 5,212 rows with published status (not a count of unexpired vacancies).
- Row-level security enabled for checked `rp_jobs`, `rp_job_applications`, `rp_candidate_profiles`, and `rp_ai_conversations` tables. Confirm cross-account denial and permissions with two authorized QA users before release.
- Storage bucket metadata: `rp-ai-private` (0 objects), `rp-music-private` (1), `rp-music-public` (0), `rp-tv-media` (0); all four are private. Public delivery should remain via the approved signing route; an empty delivery bucket is not evidence that all music plays or that publishing/storage works end-to-end. No storage objects read, modified, deleted or moved by this audit.

## Next acceptance gates

1. Supabase Auth Dashboard: verify the actual production Site URL, allowed canonical and QA return URLs, and transactional SMTP configuration. The SDK now explicitly requests a fresh confirmation email; the built-in Supabase sender has a project-wide limit of two emails/hour and a per-recipient minimum interval. Configure a verified custom SMTP sender and an appropriate provider-approved rate limit for public signup, not unrestricted sends. Verify with an authorized new test inbox: initial confirmation, resend after 60 seconds, latest link, confirmed password sign-in, reload/session recovery, sign-out, sign-in again. Check delivery logs and spam folder. Password recovery remains a separate acceptance item.
2. Verify the preview against the isolated Development Supabase environment and preserve production keys and data. Test application/CV ownership boundaries, signed file upload/playback, authorization of real team identities, mobile responsiveness and error states.
3. Verify live AI model entitlements and budget before enabling model-generated career coaching; test real work applications and project assessment workflows with human review.
4. Stripe: secure account verification, sandbox products/prices, least-privilege credentials, signed webhook and QA ledger; then separate production entitlement, risk/refund/cancellation, tax and owner-approved release review.
5. Release only after reviewer acceptance of the exact preview commit. No change to production deployment or provider credentials is approved by this document.

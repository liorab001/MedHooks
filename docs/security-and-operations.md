# Security, reporting, and production operations

This document is an implementation checklist, not a legal opinion or a claim
that the prototype complies with any law.

## Current deployed security posture (2026-12-31)

The canonical public origin is `https://medhooks.app/`, hosted by GitHub Pages from `Solo`. The owner reports five core flow tests succeeded on the custom domain. Netlify's Free credit allowance is exhausted and it is not a dependable fallback until its balance resets and a successful production deployment is verified. See `docs/netlify-migration.md`.

The public deployment is an early beta. The following controls have been checked
or implemented in the connected Supabase project:

- All nine exposed application tables (six core tables, two sanitized public projections, and the private report-rate-limit table) have Row Level Security enabled.
- Google OAuth is the only sign-in method shown by the website. The project
  owner supplied a Supabase Authentication screenshot confirming the Email
  provider toggle is disabled. Supabase's leaked-password advisor warning is
  therefore not relevant to the current Google-only login configuration.
- The browser contains only the Supabase publishable key. The OpenAI API key and
  Supabase service-role key remain server-side in Edge Function secrets/runtime.
- The `submit-mnemonic` Edge Function verifies the session, checks posting
  restrictions, validates text and owned image paths, verifies image signatures
  and pixel dimensions, screens text and eligible images, and assigns publication
  status on the server.
- Automatic publication is enabled server-side. Only complete, unflagged
  safety screens with every attached image successfully screened are published.
  Flagged, unavailable, unsupported, or incompletely screened submissions stay
  in `pending_review`. A database trigger forces unverified direct member writes
  to pending review and resets any client-supplied AI result.
- Public content is served from `published_mnemonics`, a sanitized projection
  with no author UUID, email, role, or moderation fields. Anonymous posts display
  as "Anonymous". Public vote totals use `published_vote_counts`; individual
  vote rows are visible only to the voter.
- Anonymous users cannot select base mnemonics, profile rows, individual votes,
  reports, rate-limit hashes, or moderation records. The private image bucket
  exposes only images belonging to the owner, moderators, or published posts.
- The report-rate-limit table permits service-role access only; report rows can
  be inserted only by the server-side report Edge Function.
- API roles no longer have table-wide `TRUNCATE`, `REFERENCES`, or `TRIGGER`
  privileges on application tables.

Controls still outstanding before a broader public launch:

- The privacy and terms notice publishes operator label `liorab001` and contact `abk6.yt@gmail.com`; the owner considers this disclosure complete for the present non-commercial beta. This checklist is not a legal opinion or compliance certification. Reassess legal bases, processor terms, transfer safeguards and retention as the service model changes.
- Report intake is server-side with a 16 KiB JSON request cap, field/type validation, honeypot/minimum-time checks, HMAC-based limits (8/network/hour where the gateway supplies the network header; temporary 10/email/24h launch allowance, review due on/after 2027-01-30), and a daily cleanup job. `submit-report` v17 accepts contributor post-removal and personal data/privacy requests; they enter human review and do not auto-hide content. The live `submit-report` v17 performs a plain INSERT into the INSERT-only reports table; no broad read grant was added. Turnstile enforcement is active: Siteverify checks success, allowed hostname and action=anonymous_report; the public Site Key is configured in browser code and the owner has saved the server-only secret in Supabase. A real browser challenge and report insertion were completed successfully. Missing/invalid verification fails closed.
- Moderation decision email delivery is prepared but not active. The proposed Resend integration uses a private outbox, JWT-protected worker, idempotency, retries and an 80-reserved-send rolling-day cap with serialized quota reservations; migration and worker are not applied/deployed until sender DNS, provider secrets and privacy notice are ready. See `docs/email-notification-setup.md`.
- `Solo` is now the repository default branch. Its encrypted backup workflow supports manual dispatch and a weekly Monday 03:30 UTC schedule, in addition to reusable-workflow calls. A full backup run completed successfully on 2026-12-31 and uploaded an encrypted artifact retained until 2027-01-28. The current workflow also verifies HMAC integrity, decrypts the archive, and checks database exports and Storage objects against the manifest before upload. The isolated restore drill most recently passed in run [53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850), including strict data replay, 9/9 RLS, anonymous-denial, published projection and private Storage checks; repeat only if the backup format, schema, RLS or Storage restore behavior changes. The workflow requires three repository Actions secrets: `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `BACKUP_ENCRYPTION_PASSPHRASE`.
- The CSP is a baseline meta policy. GitHub Pages does not let this repo set arbitrary HTTP response headers. The current policy allows inline/eval scripts to support the classic single-file page and Tailwind CDN; a stricter policy requires a build-based migration and removal of inline/eval dependencies.
- The browser re-encodes normal image uploads as WebP and strips metadata, while the submission endpoint verifies signatures and dimensions (maximum 12 MP). There is no malware scanner, and a direct API upload can bypass the browser re-encoding path while still being subject to server signature/dimension checks.
- Ordinary contributors cannot edit published posts. A published-post version-history/re-screening workflow is required before live edits are enabled. Continuous post-publication patrol/audit agents are not deployed.
- Self-service account deletion is deployed through the JWT-protected `delete-account` v3 Edge Function. It blocks admin accounts, removes uploaded files from the account's private Storage folder, redacts report personal data, deletes role/profile rows, retains only eligible published CC BY-SA text with a recorded grant or an individual legacy rights reconfirmation (public attribution becomes Anonymous), removes other posts and the Auth identity. A destructive end-to-end acceptance test with a disposable non-admin account remains outstanding; no existing user has been deleted. Self-service account data export is not implemented yet.
- Guest browsing already reads the sanitized public projection. However, bookmarks are still localStorage-only, and the official share dialog and single-card Anki export currently lack account gates. The intended policy is in DEC-019; implement server-backed bookmarks and minimal account-linked share/export events before describing those actions as monitored. Public CC BY-SA content and direct URLs remain manually copyable.
- Do not ask contributors to upload patient records or identifiable clinical information. MedHooks is a study-mnemonic community, not a clinical system.

### Data collected and third-party processing

The current application stores a Google-authenticated account (including the
provider identity/email in Supabase Auth), a profile display name/handle,
submitted mnemonics and images, individual votes, community reports (which may
include reporter name/email), role state, and moderation/audit records. New
submissions record the contributor's explicit CC BY-SA 4.0 acceptance timestamp;
historic contributions are not treated as consent when no such record exists.
Published posts and non-anonymous display names are public. Anonymous posts
are shown without the contributor UUID or name; public users see vote totals,
not individual voter identities. Report details, pending content, role state,
and moderation records remain restricted.

For safety screening, MedHooks sends the post title, mnemonic hook, explanation,
and an attached image only when the image passes the server's signature and
dimension checks to OpenAI's Moderation API. It does not send the contributor's
Google email or authentication token to OpenAI. OpenAI states API data is not
used for model training by default, but abuse-monitoring logs may contain
prompts, images, and classifier metadata and are retained for up to 30 days by
default. The privacy notice must disclose this processing.

The browser Supabase client stores its sign-in session in browser local storage
so the user remains signed in between visits; the site does not use a custom
HttpOnly session cookie. The application also stores the user's theme preference
and current bookmarks locally. Bookmarks are not yet account-synchronized or tied
to a member identity; local bookmarks are cleared after successful account deletion. Google Fonts and the Tailwind CSS CDN receive ordinary browser requests
and may see connection metadata such as IP address and user-agent.

The Supabase project is hosted in the EU West (Ireland) region. Supabase states
that project APIs use TLS 1.2/1.3 and stored database data/backups use AES-256.
Regional hosting is not an absolute promise that every limited processing
operation stays in the selected region; refer to Supabase's data-residency
FAQ and DPA when documenting transfers.

Supabase supplies TLS 1.2/1.3 for project APIs and AES-256 encryption at rest.
These platform protections do not replace RLS, data minimization, backups,
retention controls, or a complete privacy notice.


## Report and notice intake

The public report route must remain available without sign-in. The form should
collect:

- Exact URL or stable post identifier (and preserve the submitted reference)
- A reason/category and a clear explanation
- Reporter name and a reliable contact address
- A good-faith confirmation
- For a formal copyright notice, the additional declarations and information
  required by the law applicable to the operator and the type of notice

A general community report and a formal copyright takedown notice are not the
same thing. The production workflow should distinguish them and present the
appropriate notice fields when a reporter selects copyright infringement.

For EU deployment, assess the hosting provider's obligations under the
Digital Services Act (Regulation (EU) 2022/2065). Article 16 addresses accessible,
user-friendly electronic notice-and-action mechanisms and sufficiently precise
and adequately substantiated notices. Article 17 addresses statements of
reasons for certain restrictions. The applicable obligations depend on the
service/operator classification and facts; confirm the design with qualified
counsel before launch.

For a U.S. DMCA workflow, do not assume that a generic "good faith" checkbox is
enough. Section 512 notices have prescribed elements and a provider seeking
the relevant safe-harbor protection must designate and keep current an agent
with the U.S. Copyright Office and publish the agent's contact details.
Counter-notice and restoration handling also need a documented procedure.

Primary references:
- EU Digital Services Act, Regulation (EU) 2022/2065:
  https://eur-lex.europa.eu/eli/reg/2022/2065/oj/eng
- U.S. Copyright Office, Section 512 resources:
  https://www.copyright.gov/512/
- U.S. Copyright Office, DMCA designated agent directory:
  https://www.copyright.gov/dmca-directory/

## Moderator decision workflow

Every decision should be attributable and transactional:

1. Verify the moderator's role on the server.
2. Load the report and target post; do not trust a submitted client-side post
   title or author.
3. Allow distinct decisions: dismiss, remove without strike, or remove and
   issue a strike.
4. Record the moderator, report, post, timestamp, decision, reason, and
   resulting notification state in an append-only audit record.
5. Notify the reporter and contributor when policy/law requires it; record
   queued/sent/failed status rather than claiming delivery.
6. For suspensions, provide an operator-defined review/appeal path and record
   reinstatement as a separate audit event.

The exact strike threshold and consequences are policy decisions. Do not
silently equate every content removal with a copyright strike; distinguish
copyright infringement from medical accuracy, spam, harassment, irrelevant
tags, and other community issues.

## Tag relevance and student conduct

Encourage contributors to add all tags that genuinely describe a mnemonic:
body system, specialty, condition, drug/class, mechanism, and relevant exam
topic. More accurate tags improve discovery. Do not encourage indiscriminate
tag volume: unrelated tags make search less useful and unfairly boost a post.

The public report form should include a reason for irrelevant, excessive, or
misleading tags. Moderators should be able to:

1. Review the post's existing tags and prepare a revised list, removing
   irrelevant tags and adding accurate ones.
2. Save the corrected tags and issue a tag-change notice to the contributor.
3. Issue a separate conduct warning when the pattern appears intentional or
   exploitative. Explain that tags must accurately describe the content and
   that repeated abuse may result in posting restrictions.
4. Apply an account-level posting block when warranted, and later restore
   posting access where appropriate.

A tag correction or conduct warning is not a copyright strike. Keep these
outcomes separate in account history and the audit log. Store the actor,
report, post, old/new tags, reason, timestamp, and notification delivery
status. Use a documented and proportionate moderation policy, with an
appropriate review/appeal path for account blocks. Do not publicly expose
private reporter or contributor information.

The prototype only simulates the notices and posting blocks in browser state.
Production must persist the changes and enforce blocks on the server for every
post-submission endpoint. A notice is sent only after the configured mail
provider confirms delivery; do not infer delivery from a moderator clicking a
button.

## Profiles and inappropriate-language review

Public contributor profiles should expose only a display name, published
mnemonics, and upvote aggregates for published posts. Do not expose email
addresses, moderation history, reports, posting blocks, or pending content.
Pending-review and removed posts must be excluded from public profile totals.
A contributor may see their own pending-review count after authentication.

The submission language screen is a conservative heuristic, not a complete
profanity, harassment, or hate-speech classifier. Match whole tokens to avoid
false positives from substrings within medical words. Start with a small,
maintained list of obvious profanity; review false positives and false
negatives before expanding it. Detection should trigger an explanatory prompt
and offer edit-or-submit-for-review choices. It must not silently delete a
post, publish flagged content, or automatically punish an author.

Flagged submissions should be stored with pending status, remain unavailable
in public browse/search/profile results, and appear in a moderator review
queue with the matched terms visible only to authorized moderators. A
moderator may approve and publish or remove the post. The detector's output
alone must never generate a copyright strike or conduct warning.

The public report form should also accept reports of inappropriate or
offensive language/content on existing posts. A human moderator must assess
the wording in context: mnemonics may use informal or mildly profane wordplay
for educational recall, but gratuitously offensive, discriminatory, targeted,
or unrelated language may be restricted under the published community policy.

## Upload handling

- Accept only raster formats required by the product (PNG, JPEG, WebP).
- Reject SVG and active formats unless a separate hardened sanitization process
  is explicitly designed and reviewed.
- Verify file signatures server-side; never trust the filename or browser MIME.
- Enforce a strict byte limit, pixel/dimension limit, and decompression-bomb
  protection.
- Re-encode raster images where appropriate, strip metadata, scan for malware,
  and serve with a safe content type and X-Content-Type-Options: nosniff.
- Store objects outside the application web root and use generated object keys.
- Keep image alt text optional but encourage concise descriptions.

The existing prototype accepts SVG and keeps image bytes in browser memory.
Those behaviors are demo-only and must not be copied into production.

## Account, application, and data security

- Use OIDC authorization code flow with PKCE through a maintained auth library.
- Validate issuer, audience, signature, nonce, state, expiry, and callback URL.
- Bind accounts by issuer + subject; never trust email as a unique identity.
- Resolve moderator roles from server-controlled claims/allowlists.
- Enforce authorization and suspension on every mutation endpoint.
- Use secure, HttpOnly, SameSite cookies; rotate sessions and use CSRF protection.
- Apply CSP, security headers, dependency scanning, and secret management.
- Rate-limit anonymous reports, login callbacks, post submission, and votes.
- Validate and bound all text fields; render user content as text, not HTML.
- Do not expose reporter emails or private account details in public API payloads.
- Minimize telemetry and avoid retaining IP addresses unless a documented,
  lawful security need and retention period are approved.

## Operations

The no-cost GitHub Actions health workflow runs on Solo pushes and every 30 minutes. Production run [53012898005](https://github.com/liorab001/MedHooks/actions/runs/53012898005) passed all four checks: GitHub Pages homepage, Supabase public browse API, report-function CORS preflight and recent encrypted-backup success. GitHub Actions failure email preferences still need to be enabled in the owner's GitHub account.

Before launch, assign owners for:

- PostgreSQL backups, restore drills, migrations, and access review
- Object storage lifecycle and deletion requests
- Email delivery failures and retry queue
- Moderator onboarding and offboarding
- Incident response and security contact
- Privacy requests and data retention
- Copyright notices, counter-notices, and designated-agent renewal where
  applicable
- Status page and user-facing service announcements

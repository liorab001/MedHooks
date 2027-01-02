# Decision log

Record durable product and engineering decisions here. Each entry should include date, status, decision, rationale, consequences, and a superseding decision if it changes. Do not silently rewrite history.

## DEC-001 — `Solo` is the active source branch
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** `Solo` is the GitHub default branch, active development branch, and GitHub Pages source. `main` is retained as a legacy branch unless the project owner explicitly requests its removal.
- **Rationale:** `Solo` contains the live cloud-enabled product, backend integrations, current tests, and operational workflows.
- **Consequences:** New commits and agent work target `Solo`. Scheduled GitHub workflows must live on this default branch.

## DEC-002 — One shared international core, optional institutional modules
- **Date:** 2026-12-31
- **Status:** Direction approved; implementation not started
- **Decision:** Build one global MedHooks platform. Organization sharing, institutional identity/SSO, curriculum packs, and locale-specific capabilities should be modular and permission-gated, not implemented as separate forks.
- **Rationale:** Preserve global discovery and shared knowledge while allowing institutions to add affiliation-based/private workflows.
- **Consequences:** Complete tenancy/visibility/affiliation design before schema changes. The shared core must work without an organization context.

## DEC-003 — Applied migrations are immutable
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Migration files in `supabase/migrations/` must stay aligned with the live migration timestamps and SQL. Once applied, a migration is historical record; corrections are new forward migrations.
- **Rationale:** Avoid schema drift, accidental duplicate execution, and unreproducible environments.
- **Consequences:** Check live migration history before every production schema change. Never blindly run `db push`, repair, or reset.

## DEC-004 — Backups are encrypted before artifact storage
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Database and private Storage backup exports are encrypted before upload; an HMAC sidecar is included. The passphrase remains outside GitHub and chat.
- **Rationale:** The repository is public; artifacts may be downloaded by users with repository access.
- **Consequences:** Loss of the passphrase means the archive cannot be decrypted. The workflow export is not a full Auth backup and is not considered disaster-recovery-ready until a restore drill succeeds.

## DEC-005 — Repository files are the inter-agent coordination layer
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** `AGENTS.md`, `PROJECT_STATE.md`, `ROADMAP.md`, `TASKS.md`, `DECISIONS.md`, `AGENT_LOG.md`, and `AGENT_MESSAGES.md` are mandatory shared context for every agent.
- **Rationale:** Multiple agents must be able to continue work without depending on one chat transcript or hidden context.
- **Consequences:** Agents read before acting, update tasks, append logs, and leave explicit handoffs. Journal and mailbox entries are append-only.

## DEC-006 — AI screening is a safety gate, not a medical fact checker
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Automated moderation can help identify safety-policy concerns but must not be represented as verifying medical accuracy, copyright, or clinical correctness.
- **Rationale:** A moderation classifier is not a medical reviewer or legal review process.
- **Consequences:** The server controls publication status; incomplete or flagged screens remain in review; human moderation remains available.

## DEC-007 — No current university target; optional student-organization integration only
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** MedHooks is **not** currently aiming to integrate with a specific university. The primary practical partner scenario is optionally adapting a **student organization's website** (which already manages its own users) to MedHooks' shared core if that comes up. Public affiliation badges on `global` posts are deferred.
- **Rationale:** Matches current project scope and avoids premature university-specific SSO/tenancy complexity.
- **Consequences:** Keep the standalone Google OAuth beta core primary; treat student-organization user-system adaptation as an optional future integration; keep `org_only` safety screening aligned with `global` screening (OpenAI moderation) when implemented.

## DEC-008 — Design defaults for `ORG-ARCH-001` and `I18N-001`
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:**
  1. Student-organization archive/exit export grace period is **30 days** before purging `org_only` content (while keeping required moderation/legal audit records).
  2. First non-English UI locale for RTL validation is **Hebrew (`he`)**.
  3. While only English and Hebrew are supported, use a simple language toggle; once more languages are added, switch to a **collapsed toggleable language list**.
  4. Review/approval of translated medical tag labels (`tag_labels`) is deferred until that table is built, defaulting to project maintainers/moderators.
- **Rationale:** Matches owner preferences and keeps early UX simple while preserving a clean upgrade path.
- **Consequences:** `ORG-ARCH-001` and `I18N-001` design notes are complete for the current planning phase; no production schema changes have been applied.

## DEC-009 — Canonical tags remain English-only
- **Date:** 2026-12-31
- **Status:** Active (supersedes item 4 of `DEC-008`)
- **Decision:** Tags stay **English-only**. Do not translate tags or introduce `tag_labels` translation overlays.
- **Rationale:** MedHooks serves international students who mostly study medicine in English; keeping one shared English tag vocabulary avoids terminology drift and unnecessary complexity.
- **Consequences:** UI localization and optional non-English mnemonic content remain supported in `docs/i18n-design.md`, while tags, tag normalization, and tag search stay English-only.

## DEC-010 — Zero additional-fee constraint, Netlify hosting target, and interim privacy operator label
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:**
  1. All services, hosting, CAPTCHA, email, and monitoring for this portfolio/beta project must remain **\$0 / free of additional fees** unless the owner explicitly approves a paid upgrade.
  2. Target hosting move from `liorab001.github.io/MedHooks/` to **Netlify free tier** (`*.netlify.app`). Keep GitHub Pages active until the Netlify URL is verified end to end.
  3. The privacy notice publishes operator label **`liorab001`** and contact email **`abk6.yt@gmail.com`** (no personal phone number or home address for this free non-commercial beta).
- **Rationale:** Matches the owner's zero-cost requirement and personal privacy preferences while improving the public URL and keeping auth/CORS safe during cutover.
- **Consequences:** Paid domains, paid Supabase branches, and paid email plans are excluded by default; Netlify migration proceeds once the owner creates the site and supplies its exact URL.

## DEC-011 — On-demand Google Identity Services (`signInWithIdToken`) with SHA-256 cryptographic nonce
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Use Google Identity Services popup sign-in (`accounts.google.com/gsi/client`) paired with `supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: rawNonce })` and a fresh 256-bit random `rawNonce` / `SHA-256(rawNonce)` pair per sign-in dialog, while retaining `signInWithOAuth` as an explicit fallback if popups or third-party scripts are blocked. Load `gsi/client` **on demand only** when the user clicks `Sign in`.
- **Rationale:** Removes `nyfmtjewncporixcowcf.supabase.co` from Google's user-facing sign-in prompt at **\$0 cost** (without a paid Supabase Custom Domain), preserves full server-side RS256 + nonce verification in Supabase Auth, keeps the exact same `(provider='google', sub)` user identity, and avoids third-party requests to `accounts.google.com` during anonymous browsing.
- **Consequences:** Only the public Google OAuth Web Client ID is stored in `backend/supabase-config.js` (the OAuth Client Secret remains server-only); narrow GIS paths are whitelisted in CSP and `Cross-Origin-Opener-Policy: same-origin-allow-popups` is set on Netlify.


## DEC-012 — $0 custom branded domain instead of the default GitHub Pages URL
- **Date:** 2026-12-31
- **Status:** Active, acquisition pending
- **Decision:** Preserve the owner's preference for a clean branded public URL and $0 recurring hosting. Pursue `medhooks.edu.eu.org` through EU.org's open educational namespace and use the existing GitHub Pages site as the eventual static host. Keep Netlify production serving visitors until the new domain is registered, delegated, HTTPS-enabled, and fully smoke-tested.
- **Rationale:** Returning to `liorab001.github.io/MedHooks/` would remove the Netlify badge but recreate the unattractive URL the owner explicitly rejected. A free custom domain plus GitHub Pages is the better target if EU.org approves the request.
- **Consequences:** No Netlify plan upgrade or paid domain purchase. The EU.org request requires configured external nameservers, an owner-managed contact account using a non-Gmail email (the official form warns Gmail validation mail is rejected), and manual approval. Do not change canonical metadata, Google OAuth origins, Supabase Auth URLs, Edge Function CORS, or GitHub Pages custom-domain settings until domain control is confirmed. The `edu.eu.org` label is an EU.org volunteer namespace, not an official European Union domain or an accredited `.edu` domain.
- **Handoff:** See `DOMAIN-EUORG-001`, `HOST-GHPAGES-CUSTOM-001`, and the custom-domain section of `PROJECT_STATE.md`.


## DEC-013 — DNS provider must support pre-delegation EU.org zones
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Do not use DNSExit for the initial EU.org application: its setup documentation says the domain must already point at DNSExit nameservers before creating the DNS zone. Use Hostry Free DNS only if its portal successfully creates and serves an undelegated zone for `medhooks.edu.eu.org`; its published nameservers are `ns1.hostry.com` through `ns4.hostry.com`. If the portal rejects a pre-delegation domain, stop and select another DNS provider rather than submitting an invalid EU.org request.
- **Rationale:** EU.org requires nameservers/DNS already configured before the registration request, so the zone host must permit pre-configuration without parent-zone delegation.
- **Consequences:** No DNS account or zone has been created by the agent. Hostry's free DNS claims and nameserver list were checked, but pre-delegation zone behavior remains untested. No application or domain record should be submitted until zone behavior is confirmed.
- **Supersedes:** The DNSExit provider suggestion in `DEC-012`/`MSG-20261231-013`; the underlying $0 custom-domain direction remains unchanged.


## DEC-014 — Registered `medhooks.app`; use custom-domain GitHub Pages for $0 static hosting
- **Date:** 2026-12-31
- **Status:** Active, domain registered; hosting cutover pending
- **Decision:** Owner has purchased/claimed `medhooks.app` through the GitHub Student / Name.com promotion for $0 for the first year (renewal displayed as $26.99/year). Use the existing public GitHub Pages site with `medhooks.app` as its custom domain to remove the injected Netlify badge without moving to the ugly `github.io/MedHooks/` public URL. Keep Netlify production live until the new domain passes complete DNS, HTTPS, authentication, and authenticated journey checks.
- **Rationale:** EU.org was unnecessarily complex and has been superseded. GitHub Pages custom domains are supported for public repositories on GitHub Free, and Name.com already provides DNS hosting. Name.com included Domain Safe for $0; do not purchase its separate SSL or paid Domain Safe Pro add-ons because GitHub Pages supplies HTTPS.
- **Consequences:** First verify the domain at GitHub profile Settings → Pages using GitHub's generated TXT record. Only then add `medhooks.app` in repository Settings → Pages and configure Name.com A/CNAME records. After DNS and HTTPS, update Google OAuth JS origin, Supabase Auth Site URL/redirects, all Edge Function CORS lists, CSP and canonical/social metadata. Retain all old origins during migration.
- **Supersedes:** DEC-012 and DEC-013's EU.org / third-party DNS route; the $0 branded-domain and no-Netlify-badge goals remain active.
- **Handoff:** Follow `GITHUB-DOMAIN-VERIFY-001`, `NAME-DNS-001`, `AUTH-ORIGIN-CUTOVER-001`, and `HOST-GHPAGES-CUSTOM-001` in `TASKS.md`.

## DEC-015 — Canonical production URL is medhooks.app; Netlify is not a current fallback
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Use `https://medhooks.app/` as the canonical public URL, served by GitHub Pages from `Solo`. Do not rely on `https://medhooks.netlify.app/` while the team's Free credit hard limit is exhausted; keep old auth/CORS allowlist entries until the owner explicitly approves removing them.
- **Evidence:** Owner confirmed the custom domain loads and five core flows succeeded; the owner reports Google/Supabase Auth URL settings updated. Netlify account inspection found one Free team and one MedHooks site; five recent production deploys were skipped with `account credit usage exceeded`.
- **Rationale:** Keep the branded domain and avoid a paid upgrade. Current Netlify docs state 15 credits per successful production deploy and that sites pause when the team's Free quota reaches zero. Repeated pushes likely consumed most/all credits; exact metered breakdown must be checked in the Netlify dashboard.
- **Consequences:** No Netlify plan upgrade or auto-recharge. Any future rollback to Netlify requires the credit balance to reset and a successful production deployment first.

## DEC-016 — Moderation policy: contextual human review and proportionate enforcement
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** Publish clear community rules covering educational relevance, material medical inaccuracies, copyright, spam, harassment, tag misuse, patient/private data, human review, proportionate actions, and a review/appeal contact route. Automated screening is triage, never a verdict. Do not promise an automatic three-strike system or automated notice delivery until those systems exist.
- **Consequence:** Policy is published in the app and `docs/moderation-policy.md`. Full durable warning/strike/appeal state and email delivery are separate tasks.

## DEC-017 — Keep MedHooks operating costs at zero unless approved
- **Date:** 2026-12-31
- **Status:** Active
- **Decision:** No paid Netlify upgrade, auto-recharge, email service tier, CAPTCHA add-on, monitoring service or storage spend without the owner's explicit approval. Prefer included/free tiers and GitHub/Supabase features already available. If a Free hard limit is reached, preserve the current canonical GitHub Pages service rather than automatically upgrading.
- **Consequences:** Netlify is not a dependable rollback host while exhausted; email and Turnstile remain blocked only on owner setup credentials once code is ready.
 
## DEC-018 — Use Resend Free for transactional moderation notices, only after sender verification
- **Date:** 2026-12-31
- **Status:** Active, database lifecycle and worker deployed; provider send verification pending
- **Decision:** Use Resend's Free transactional email tier for notices to report submitters and contributors after a moderator decision. Use the verified root sender `notices@medhooks.app` (existing restricted Sending-access Resend key) and the private Supabase outbox pipeline. Do not use marketing lists or promotional email.
- **Quota guard:** Current Free quota is 100 emails/day and 3,000/month (inbound also counts). The database claim RPC caps MedHooks to 80 reserved sends per rolling 24 hours using an advisory transaction lock; it counts completed, in-flight and ambiguous attempts and releases only provider-confirmed quota rejections. The scheduler runs every five minutes and skips safely if the existing GitHub Actions service-role secret is absent. No paid plan or pay-as-you-go.
- **Activation condition:** `RESEND_API_KEY` must be present in Supabase Edge Function Secrets and the GitHub Actions `SUPABASE_SERVICE_ROLE_KEY` must be present. The worker uses the verified root sender fallback; the privacy notice discloses Resend. No keys are stored in Git or chat.
- **Consequences:** `docs/email-notification-setup.md` is the operational runbook. The outbox and privacy lifecycle migrations are applied and the worker is deployed. A controlled provider send remains to be verified.


## DEC-019 — Public guest browsing; account-gated and attributable member actions
- **Date:** 2026-12-31
- **Status:** Approved direction; implementation pending
- **Decision:** Anyone may browse, search, filter, open and read published mnemonics without creating an account. Public profiles and shared post URLs remain guest-readable. Reporting remains available without sign-in. A Google-authenticated MedHooks account is required for official in-app actions that create or manage member-specific activity: saving/bookmarking cards, using the official share tool, exporting cards/decks to Anki, voting, contributing, and editing one's own submissions.
- **Accountability:** Bookmarks must become server-side per-account records and synchronize across devices. The official share and Anki actions should create minimal first-party interaction records tied to the authenticated user, card and action timestamp. Public users see aggregate counts only; event-level records remain restricted. Record that a share action was invoked/copied or an export was generated, not who ultimately received a link or whether an Anki package was imported.
- **Data minimization:** Do not track anonymous page views, reading time, scroll depth, or recipients for this purpose. Update the privacy notice before collecting account-linked share/export events. Do not retain IP addresses for this interaction ledger.
- **Security and UX:** Enforce the account boundary in server authorization/RLS as well as the UI. Guests should see a calm sign-in prompt when selecting a gated feature; do not silently create local-only bookmarks. A shared card link must still open in guest mode.
- **Limit:** This gates MedHooks' built-in features, not the public content itself. Published contributions are licensed under CC BY-SA 4.0; a visitor can still manually copy public material or share a URL outside the app. Do not describe the feature as DRM or copy prevention.
- **Rationale:** Keep the educational library welcoming and frictionless while making persistent personalization and official contribution/engagement actions attributable to accounts. Google-only sign-in remains the beta provider; guest browsing reduces the cost of that constraint.
- **Implementation notes:** Public reads already use the sanitized published_mnemonics projection. Current bookmarks are localStorage-only, while share and individual Anki export are not account-gated. Cloud action counters are not persisted as account-level events. Convert the intended behavior before claiming account-level usage monitoring.


## DEC-020 — Account erasure, post-level rights reconfirmation, and separate content-removal review
- **Date:** 2026-12-31
- **Status:** Approved; production implementation deployed; disposable-account acceptance test pending
- **Decision:** New mnemonic submissions (and edits) require an explicit contributor confirmation that they created the material or have authority to license it under CC BY-SA 4.0. The submission Edge Function enforces this server-side and records `license_accepted_at`; direct authenticated table writes cannot set that timestamp and remain pending review. Historical rows are not backfilled with invented consent.
- **Account deletion:** A signed-in non-admin member may request deletion. The application lists every published post. For each older post with no recorded licence grant, the contributor may individually confirm that they own/control the rights to license that post; only selected IDs are recorded in `legacy_rights_reconfirmed_at`. Published, unflagged CC BY-SA posts with either a recorded grant or an individual reconfirmation may remain as text with `author_id = NULL`, `is_anonymous = true`, and public author label `Anonymous`. Images, pending/unpublished/hidden/removed posts, flagged material, incompatible licences, and unconfirmed legacy posts are removed. Reports submitted by the account (including matching anonymous reports using its email) have personal details redacted. Account-owned private Storage objects, `user_roles`, `profiles`, and then the Supabase Auth user are removed. Administrator accounts are excluded from self-service deletion.
- **Separate content requests:** A contributor can request removal of a specific post, and anyone can raise a privacy/identity concern via the report form. These requests enter the human moderation queue and do not automatically hide content. A moderator or operator assesses the evidence and any applicable legal obligation.
- **Licensing limit:** Account deletion is not a revocation of rights already granted under CC BY-SA 4.0 and cannot recall copies already redistributed by others. When a creator requests it, identifying attribution information is removed from the MedHooks copy to the extent reasonably practicable. A separate content-removal request remains available where deletion is appropriate.
- **Data minimization:** Redact reporter name, email and explanatory free text; keep only minimum case-routing/moderation metadata for the documented retention period. Keep individual identities out of public projection and account-deletion audit metadata. Do not retain activity views or scroll history.
- **Rationale:** Separate identity erasure from the status of a previously licensed public educational contribution, while never presuming that a historical checkbox was accepted when no server record exists.
- **Legal qualification:** This is a conservative product/engineering policy, not a conclusion that every retention decision is lawful in every circumstance. Review GDPR erasure exceptions, the factual rights in each contribution, third-party material, and applicable notice-and-action obligations with qualified counsel before broad launch.


## DEC-021 — Report contact data is temporary and detached from accounts
- Date: 2026-12-31
- Status: Implemented in production; provider-send acceptance test pending
- Reporters explicitly provide name and email for each case. The intake validates an attached session but does not persist the reporter's account/user ID.
- While pending, the report holds the contact details for moderator follow-up. On resolution, a database trigger queues a minimal outcome email and immediately erases reporter name, email, legacy user ID and free-text explanation from the report row.
- The private outbox holds the email only while delivery is attempted. It is erased on provider acceptance/permanent failure, or after seven days if stuck. Pending case contact details are erased after 12 months. Non-identifying resolved reports and moderation audit records retain their 24-month retention.
- No account identifier or email is included in the anonymous-post recovery mapping. The recovery-code hash maps only to retained post IDs.


## DEC-022 — Anonymous recovery must never regain account identity linkage
- Date: 2026-12-31
- Status: Permanent architectural requirement
- Anonymous-post recovery proves authority over specific retained post IDs using a high-entropy recovery code. Persist only a one-way code hash, opaque token ID, and the exact post-ID mapping required for authorization.
- Never store or derive a reporter/contributor email, display name, Supabase Auth user ID, profile ID, or other stable account identifier in the recovery-token tables, recovery items, or code-verification lookup path. Do not join recovery records back to deleted accounts.
- Reporter contact information is a separate, explicitly provided, per-report contact channel. It may be held while the case is pending for moderator follow-up, then must be erased on resolution after queuing the minimal outcome notification. Outbox recipient data is transient and follows the documented send/retry expiry. Pending-report contact data has a finite safety cap. Do not silently add account IDs to this flow.
- Account deletion must erase the Auth identity/profile and redact account-associated report/contact data without invalidating the independent anonymous recovery code for eligible retained posts.
- Any proposed change that reconnects anonymous recovery to account identity requires a new explicit architecture decision, documented purpose, privacy review, and owner approval. Future agents must preserve this invariant and add regression coverage before changing adjacent code.

## DEC-023 — Report disposition and post moderation are independent actions
- Date: 2026-12-31
- Status: Implemented in Solo; live browser acceptance pending
- Report cards must provide context and navigation to the exact linked post, including an exact-ID moderator lookup when the post is outside the normal browse result set.
- Moderators need distinct post-level actions (inspect/open, hide, remove) and case-level actions (dismiss, resolve/action recorded, duplicate). Neither class of action may silently perform the other.
- Missing/removed posts must be represented explicitly; never substitute a different post or allow a stale report reference to target another item.

## DEC-024 — Direct moderator actions do not require a community report
- Date: 2027-01-01
- Status: Implemented in Solo; production schema applied; disposable PostgreSQL integration #37 and CI #783 passed; Pages #641 deployed; live browser acceptance pending
- Moderators may initiate post-level actions independently of student-submitted reports. Do not create a synthetic report or reporter identity for a staff-initiated action.
- Supported actions: flag/unflag for internal follow-up (no visibility change), hide, soft-remove, and publish/restore. Every action requires an 8–1000 character reason.
- The post state change and moderation audit insert occur in one SECURITY INVOKER database RPC transaction. The audit entry records actor, post, action, reason, before/after state, timestamp, and an optional report link only when the action originated from that exact report.
- The RPC is executable only by authenticated users and performs its own active moderator/admin check. Existing RLS governs post updates and audit inserts. Moderator UI provides a searchable content library and an audit log.
- The audit log is separate from community report intake/resolution. Existing 24-month retention applies.

## DEC-025 — Low-friction, layered copyright governance
- Date: 2027-01-01
- Status: Approved product direction; implementation backlog created
- Keep the existing single plain-English, server-enforced confirmation that a contributor created the submission or has rights to share it under CC BY-SA 4.0. Do not add a multi-checkbox copyright questionnaire, mandatory source URL, or proof-of-rights attachment for ordinary mnemonic uploads.
- Adapt Wikimedia's operational principles at MedHooks scale: clear content rules, proactive community/moderator review, a rights-holder complaint route, human evaluation of claims, auditable actions, contributor notice/reconsideration where appropriate, and proportionate handling of repeat substantiated infringement.
- AI and automated checks are triage signals only. They must not make final legal determinations, automatically issue strikes/bans, or permanently delete content. Mention of a commercial resource is not itself proof of infringement.
- Preserve the existing DEC-024 direct moderator action workflow; moderators do not need a student report to flag, hide, restore, or soft-remove content, and every action must retain a reason/audit trail. Keep report disposition separate from post visibility.
- Formal legal notices must be distinguished from informal community concerns and evaluated under applicable law. No assumption is made that DMCA safe harbor or a DSA hosting exemption automatically applies to MedHooks. Obtain qualified Czech/EU counsel review before representing the process as legally sufficient or implementing a formal counter-notice workflow.
- Canonical implementation plan: `docs/copyright-governance-plan.md`. No schema, production, or legal-process change is authorized by this design decision alone.


## DEC-026 — AI provides broad moderation coverage; humans retain decision authority
- Date: 2027-01-01
- Status: Approved architectural direction; implementation not started
- MedHooks should use AI to compensate for its limited human moderation capacity, not to replace human judgment. AI screening should cover every new submission and periodically re-screen existing published content, rather than relying primarily on community reports.
- AI returns explainable, structured risk signals (category, evidence, uncertainty/confidence and review priority) and helps prioritize a human moderation queue. It may flag and recommend inspection; it does not make final copyright findings, decide formal legal notices, issue strikes, ban/suspend users, or permanently delete content.
- Moderator decisions remain human-owned and use the existing DEC-024 atomic audit path. An AI flag is not proof of infringement and is not itself a moderation action.
- Build feedback/evaluation for false positives and missed detections, including sampled unflagged content; do not blindly train or change production policy from individual moderator actions. Version screening logic and deduplicate repeat alerts.
- Screening should include image and text signals where feasible, remain cost-conscious, retry visibly on service failure, and preserve the privacy requirements in docs/privacy-architecture.md. No paid service or recurring cost without explicit owner approval.
- Canonical details: docs/copyright-governance-plan.md, section 5A. This decision authorizes design/implementation planning, not production behavior changes or paid service adoption.


## DEC-027 — Collapsible post-level moderator actions and manual contributor strikes
**Status:** Accepted — 2027-01-01

- Moderator actions are available from a collapsed **Moderate** menu on both browse cards and opened post details. This preserves a clean student UI while allowing moderators to act in context.
- One-click flagging remains a non-punitive internal review marker; it does not hide content, create a report, or interrupt the current tag patrol.
- A formal contributor strike is a separate, reasoned, human-issued action tied to the exact post and its verified author account. The strike and its audit details are committed atomically.
- Strikes do not automatically suspend or block accounts at a numeric threshold. Any posting restriction requires a separate explicit moderator decision.
- AI screening may never issue strikes or account restrictions.


## DEC-028 — AI moderation is a shared multi-policy screening platform
- **Date:** 2027-01-01
- **Status:** Architectural direction approved; staged implementation required
- **Decision:** Evolve MedHooks from separate safety and copyright checks into one shared screening/orchestration layer with independently versioned policy modules. The intended scope includes safety/abuse, copyright/IP, medical-accuracy concerns, spam, and privacy/PII. Each module returns structured signals, evidence locations, uncertainty, and review priority; multiple categories may apply to one post.
- **Authority:** AI remains triage only. It cannot make final legal or medical determinations, issue contributor strikes or sanctions, hide/remove content permanently, or ban/suspend users. Consequential actions stay human-owned through DEC-024 and the manual-strike safeguards.
- **Medical limitation:** DEC-006 remains in force for the existing OpenAI Moderations endpoint: it is a safety classifier, not a medical fact checker. A separate medical-accuracy module must not be activated or described as operational until it has a suitable evidence/evaluation method, explicit handling of mnemonic simplification, uncertainty controls, and an acceptable zero-cost or owner-approved cost model.
- **Privacy/cost:** Preserve DEC-022 and existing report-contact retention rules. No invasive behavioral tracking, unnecessary personal-data retention, secret exposure, paid provider, or recurring cost without explicit owner approval.
- **Rationale:** MedHooks cannot rely on a large volunteer moderation team. A common pipeline should reduce operational duplication while allowing independent, testable policy modules to mature at different rates.
- **Consequences:** Canonical implementation contract: `docs/ai-moderation-architecture.md`. Copyright screening is the first specialized policy module. Existing safety and copyright checks must be integrated without pretending unimplemented modules are clear. Implementation, migration, production deployment, and acceptance remain separate tracked steps.


## DEC-029 — Medical-accuracy AI signals are advisory and non-blocking
- **Date:** 2027-01-01
- **Status:** Design approved; medical-accuracy module not implemented or activated
- **Decision:** MedHooks may add a dedicated medical-accuracy triage module to help identify potentially material factual errors, dangerous misconceptions, and omissions that materially distort a post's central teaching point. The module must treat deliberate mnemonic compression and partial coverage as normal, not as errors.
- **Non-blocking authority boundary:** Medical-accuracy signals are for human moderator review only. They must never hide, unpublish, remove, edit, strike, warn, suspend, ban, or otherwise restrict a post or contributor. A future module must set `blocksPublicationOnSignal: false`; an advisory signal may coexist with automatic publication and must not change the visibility of an existing post.
- **Evidence:** Every positive signal should identify the exact proposition or missing qualifier, explain its materiality, cite a checked, versioned source and state uncertainty. If evidence is insufficient, disputed or out of date, return an uncertain/not-assessable state rather than a factual-error finding. The module must not invent citations or rewrite the contribution.
- **Activation gate:** Keep the module `not_configured` until a provider/model, approved medical source corpus, privacy/terms review, acceptable zero-cost or owner-approved cost, domain-reviewed synthetic evaluation set, and conservative false-positive/missed-detection thresholds are in place.
- **Implementation contract:** `docs/medical-accuracy-triage.md`. The shared engine now separates review signals from publication-blocking signals so this future module can alert moderators without hiding posts.
- **Rationale:** MedHooks should catch consequential educational mistakes without turning a mnemonic library into a demand for textbook-complete explanations or allowing an AI system to censor student contributions.

## DEC-030 — Cloudflare Workers AI is a conditional zero-cost image-vision candidate, not an approved live processor
- **Date:** 2027-01-01
- **Status:** Conditional POC direction; no account, licence, API, or production activation approved
- **Decision:** Cloudflare Workers AI may be evaluated on Workers Free for copyright-image triage using only synthetic/public-domain test images. Candidate model: `@cf/meta/llama-3.2-11b-vision-instruct`. Owner's non-negotiable constraint is no paid API usage, no Workers Paid upgrade, no payment method, no prepaid credits, and no paid fallback. Workers Free's published 10,000-Neuron daily allocation and fail-closed over-quota behavior are the required operating boundary; verify actual model/account entitlement before use.
- **No live MedHooks uploads yet:** Cloudflare's revised Self-Serve Subscription Agreement scheduled for 2027-01-15 requires necessary rights/permissions to supply Customer Content and warrants that Customer Content does not infringe third-party rights. This may conflict with sending the very suspected textbook scans/copied commercial illustrations that MedHooks needs to inspect. Cloudflare must clarify in writing that rights-enforcement/moderation analysis of suspected infringing content is allowed under the applicable terms, or qualified counsel must establish another route, before live suspect content is sent.
- **EEA/privacy conditions:** Cloudflare's DPA includes EU SCCs and formal security commitments, but Workers AI inference is global, not EEA-only; its GPU subprocessors include CoreWeave (US) and Nebius (England), and it is not compatible with Regional Services. Before live EEA personal-data processing, the controller must complete a transfer/legal-basis assessment, any required supplementary measures, privacy-notice/subprocessor transparency, and image-derived PII exclusion. Existing MedHooks PII checks are text-only; no live image may be sent until local OCR/image-PII preflight or equivalent reliable exclusion exists. Do not send patient-identifiable images, clinical records or PHI.
- **Model licence and safety:** Owner must explicitly accept Meta Llama 3.2 Community License/AUP before first model use; review any attribution requirement. Model is for copyright-risk triage only, not medical practice/advice or medical-accuracy decisions. Outputs remain advisory and human-reviewed; failures and quota exhaustion remain `incomplete`, never clear.
- **Technical constraints:** Use stateless direct inference only; no AI Gateway content logging/caching, storage, stateful/batch features, or image/prompt logs. Apply a MedHooks-side daily budget below the provider cap, SHA-256 + policy-version cache, bounded outputs and no retry on daily-limit errors.
- **Rationale:** preserve a zero-cost path while avoiding unsupported claims that a free endpoint is automatically lawful or contractually permitted for suspected infringing content.
- **Implementation contract:** `docs/cloudflare-workers-ai-review.md`; tasks `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` and `CLOUDFLARE-WORKERS-AI-POC-001`.
- **Consequences:** No Cloudflare account, key, API request, payment method, licence acceptance, application code, or production configuration is authorized by this decision. Synthetic/public-domain POC requires a separate owner-driven account setup and explicit Meta licence acceptance. Live production requires all conditions above plus explicit owner go-live approval.


## DEC-031 — Local-first image moderation MVP and reuse of permissively licensed engines

- **Status:** Accepted for planning and implementation on `Solo`; no production deployment authorized.
- **Decision:** MedHooks will pursue a local-first, human-reviewed image moderation MVP. Do not make external semantic vision or a perfect automated image-PII detector a prerequisite for the first controlled image-enabled release. Keep uploaded image objects private and image-bearing posts pending human review until a moderator has inspected and approved the image. No image is sent to a third-party AI/vision provider in this MVP. Local OCR, face, barcode, metadata, exact-hash, perceptual and page-layout checks remain advisory evidence that prioritizes review; a no-match or incomplete result is never a guarantee that an image is safe or non-infringing.
- **Architecture direction:** Do not run OCR, face, QR/barcode and fingerprinting as one monolithic operation under a single Supabase Edge worker's CPU budget. Prove bounded, independently invoked detector jobs, with results cached idempotently by image SHA-256 plus detector/version/config. An aggregator presents a single transparent state. Each detector must independently satisfy the hosted runtime's resource limits; parallelism does not remove per-worker CPU/memory constraints.
- **Reuse policy:** Prefer established, actively maintained, permissively licensed components over writing custom OCR/barcode/face engines. Evaluate `zxing-wasm` as the UPC-E-capable local barcode reader; compare Tesseract.js v7 against existing Xberg OCR for confidence and element geometry. Retain the current offline TFJS face-detection candidate until a fixed corpus and resource audit justify a replacement. Pin exact versions and assets, self-host all WASM/model/language data, preserve every applicable licence/NOTICE, and prove zero network use.
- **Release boundary:** Text-only moderation continues independently. Image-bearing posts/attachments remain private and pending until human image review; detector positives, ambiguity, failure or incomplete results never auto-publish, auto-remove, decide infringement or sanction a user. Human moderators retain all consequential decisions and must use the existing audited moderation path.
- **Semantic vision:** Deferred as an optional later capability (P3), not part of MVP critical path. Reconsider only after a demonstrated benefit over human review, owner approval, exact model/code/weight licence review, contractual rights clearance for suspected infringing content, EEA/privacy transfer assessment, image-derived PII controls, source-disjoint evaluation, no-cost proof and an explicit go-live approval. Cloudflare Workers AI remains governed by DEC-030.
- **Operational safety:** First reconcile current `Solo` source with deployed Supabase Edge Functions. Do not deploy, migrate, change secrets, enable a provider, spend money or alter production behavior under this documentation decision. Keep the existing Supabase 2-second CPU / 256-MB memory limits unchanged.
- **Rationale:** Existing detector work has produced useful building blocks, but the combined runtime is unstable and the privacy gate cannot reliably clear images. Requiring full automated clearance before any live image feature traps the project in an endless preflight loop. Human review plus private storage offers a bounded first release while mature local engines and better evaluation are developed.
- **Implementation contract:** `docs/IMAGE-TOOLING-LICENSE-REVIEW.md`, `docs/image-vision-evaluation-plan.md`, `docs/TASKS.md`, and the latest handoff in `docs/AGENT_MESSAGES.md`.


## DEC-032 — Identity-independent image object keys

- Date: 2027-01-02
- Status: Accepted; implementation merged into Solo at 33109d7f5b319a8ac5ef46f2b077c0a04aa267da and post-merge validated; production migration and legacy Storage rewrite remain unapplied and approval-gated.
- Decision: Storage object names must never contain a contributor's Auth UUID, account ID, email, handle or other identity-derived folder. All new images, whether attributed or anonymous, use random identity-independent keys in the form images/<random-uuid>.<allowed-extension>.
- Access control: ownership is enforced through Storage owner_id for new uploads and a private author-ownership helper for service-role-migrated objects whose owner_id may be null. The helper is executable only by anon/authenticated roles that invoke the Storage policies. The Edge Function verifies new-upload ownership through a separate public-schema boolean RPC executable only by service_role, avoiding dependence on exposing the Storage schema through PostgREST. Public reads remain limited to paths present in the published projection; moderators and the owning contributor retain their intended private access.
- Migration contract: copy the object to a random key first, update the base mnemonic row, verify the published projection, and only then delete the old object. Default to dry-run; production apply requires a verified backup, upload pause and explicit owner approval. Do not expose identifiers in migration logs.
- Privacy invariant: anonymous recovery remains identity-detached. Never reintroduce account ID, email, name or browser grant into recovery-token records. Do not solve image ownership by putting contributor IDs back into object paths.
- Rationale: public image paths must not enable correlation of anonymous contributions with Auth accounts, including if a contributor later changes attribution.
- Implementation: migration 20270102121618_privacy_anon_image_storage_owner_paths.sql; script scripts/migrate-image-paths-to-identity-independent.mjs; runbook docs/anonymous-image-path-migration-runbook.md.

## DEC-033 — No persistent browser cache of cloud content

- Date: 2027-01-02
- Status: Accepted; source implementation merged into Solo at 33109d7f5b319a8ac5ef46f2b077c0a04aa267da and post-merge validated; production release and owner same-browser acceptance remain pending.
- Decision: Cloud-sourced mnemonics, anonymous contributor identity details, reports, audit records, moderation reasons and moderator-only state must not be persisted or hydrated through the legacy IndexedDB/localStorage application cache.
- Required behavior: cloud startup clears legacy cloud cache before loading server content and fails closed if cleanup fails. Sign-out and account deletion clear in-memory and persistent cloud state; cleanup failures must be surfaced rather than silently reported as success. Cloud mode must not offer local demo backup/export/import/reset controls.
- Separation: separately designed user preferences/bookmarks may remain in their own storage area when disclosed; they must not contain cached cloud post content or moderator details.
- Rationale: shared-browser sign-out must not leave the previous member's or moderator's data available to the next user.
- Implementation: storage-utils.js clearAll(); cloud-mode persistence/auth handlers in the main HTML; tests in tests/privacy-solo-integration.test.mjs.

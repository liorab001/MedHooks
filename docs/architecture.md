# MedHooks production architecture

## Product boundary

MedHooks is a non-commercial, ad-free community library for small, focused
medical memory hooks. It is intended to be hosted by a student organization,
under an organization-controlled subdomain or subpath, and to reuse that
organization's identity provider.

The existing HTML file remains a visual/interaction prototype. It is not a
production application: its state is browser memory, its role switcher is
simulated, and its moderation actions do not contact a server.

## Recommended implementation

Use a same-origin web application with these boundaries:

1. **Web application:** Next.js App Router + TypeScript. Keep the existing
   prototype's visual language and interaction patterns; rebuild components
   incrementally rather than copying the monolithic HTML script into production.
2. **Identity:** Auth.js with the organization's OpenID Connect (OIDC) provider.
   Treat the OIDC issuer + subject as the stable external identity. Do not use
   an email address as the identity key, and do not let browser-submitted role
   values grant moderator privileges.
3. **Database:** PostgreSQL. All writes and authorization checks happen on the
   server. The SQL model in database-schema.sql is a starting migration, not
   an applied database.
4. **Images:** Object storage behind an upload service. Store only an object
   key and verified metadata in PostgreSQL. Do not put Base64 image data in
   post records.
5. **Notifications:** A mail adapter for moderator and reporter notifications.
   Queue delivery and record delivery status; never write "notified" to the
   audit log merely because a request was queued.
6. **Hosting:** Container or managed Node hosting behind the organization's
   reverse proxy. Prefer an organization-controlled subdomain. For subpath
   hosting, configure the framework base path and reverse-proxy behavior at
   build/deployment time and test callback URLs and static assets under that
   path.

These are recommended defaults. The organization has not yet supplied its
OIDC discovery URL, client credentials, moderator group/claim mapping, hosting
target, object-storage provider, or email provider; therefore no live SSO,
storage, email, or deployment integration is configured in this repository.

## Identity and authorization

- First login resolves (issuer, subject) to one local user record.
- User-facing name and email are profile attributes, not authorization keys.
- Roles are assigned from a server-controlled organization group/claim mapping
  or a moderator allowlist maintained by the organization.
- Public browsing and public notice submission do not require login.
- Creating, editing, voting, and other account actions require an authenticated
  user as defined by product policy.
- Moderator endpoints require a moderator/admin role checked server-side on
  every request.
- A suspended account cannot create posts even if it manually calls an API.
- Never ship a demo role selector or trust client-side role state in production.

## Core entities

See database-schema.sql for the initial relational model:

- users: organization-linked identity, role, suspension state
- mnemonics: atomic post content, author, publication status, content license
- tags + mnemonic_tags: canonical tag pool and post associations
- votes: unique user/post vote
- reports: public notice submission and review state
- strikes: attributable repeat-infringer records
- moderation_actions: append-only audit events
- moderator_notices: attributable student notices with delivery status
- uploaded_assets: verified upload metadata
- public_user_profile_stats: published mnemonic and received-upvote aggregates

The tag normalizer is shared with the static prototype and regression tests.
Production writes must call it on the server, create/resolve the canonical tag
inside a transaction, and rely on a unique database constraint for race-safe
deduplication. Levenshtein matches are suggestions only: never silently merge a
near match or discard a user's explicitly confirmed new tag.

## Suggested API surface

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | /api/mnemonics | Public | Search, pagination, canonical tag filters |
| GET | /api/tags | Public | Canonical tags and live published-post counts |
| POST | /api/mnemonics | Signed-in student | Validate and submit one atomic mnemonic |
| GET | /api/mnemonics/:id | Public | Read one published mnemonic |
| GET | /api/users/:id/profile | Public | Read contributor profile, published post count, post list, and received-upvote totals |
| POST | /api/mnemonics/:id/votes | Signed-in student | Create/remove the user's unique vote |
| POST | /api/reports | Public | Submit a report/notice without login |
| GET | /api/moderation/reports | Moderator | List pending reports |
| POST | /api/moderation/reports/:id/decision | Moderator | Dismiss, remove, or remove + strike |
| PUT | /api/moderation/mnemonics/:id/tags | Moderator | Replace tags after review and record before/after state |
| POST | /api/moderation/users/:id/notices | Moderator | Send a tag-change notice or conduct warning |
| POST | /api/moderation/users/:id/posting-block | Moderator | Block or restore posting access |
| GET | /api/moderation/strikes | Moderator | Review copyright strikes, conduct warnings, and posting blocks |
| GET | /api/moderation/audit | Moderator | Read moderation audit events |

Use server-side schema validation, bounded pagination, parameterized SQL,
request-size limits, CSRF protections for cookie-authenticated mutations, and
rate limiting on public report submission and authenticated write endpoints.

## Transaction rules

- A post and its tag associations are created in one transaction.
- Tag lookup/creation is protected by a unique canonical_key constraint.
- Votes use a composite primary key (user_id, mnemonic_id) so double votes
  cannot be created by concurrent requests.
- A report decision, post status change, optional strike, and audit event are
  written atomically.
- Profile aggregates count published mnemonics and sum votes on published
  posts; pending-review and removed posts are excluded from public profiles.
- Automated language detection is a conservative pre-publication review aid.
  Candidate posts enter pending status and stay out of public browse/profile
  results until a moderator approves them or removes them. Detection itself
  does not establish a policy violation or issue a strike.
- A moderator tag correction replaces the tag associations and writes the
  old/new tag lists to the audit record in the same transaction.
- Tag-change notices and conduct warnings are separate from copyright strikes.
  A conduct warning does not increment the copyright three-strike counter.
- Posting blocks are account-level server-side controls with a reason,
  moderator attribution, and an explicit restoration path.
- Suspension is derived from active copyright strikes or an explicit
  suspension/block record; the policy and any appeal/reversal path must be
  configurable by the operator.
- Student and reporter notifications are queued side effects with their own
  status, retry count, and delivery timestamp. Never claim a notice was sent
  until the email provider confirms delivery.

## Contributor profiles

Public contributor profiles show the published mnemonic count, total upvotes
received across published posts, and a list of the contributor's published
mnemonics with each post's upvote count. Pending-review and removed content is
not included in public profile totals. The signed-in contributor may see a
separate count of their own pending-review submissions. The recommended
public profile endpoint is GET /api/users/:id/profile and can use the
public_user_profile_stats view.

## Inappropriate language review

The submission flow may run a conservative exact-token language screen over
the title, hook, and explanation. When it flags terms, the contributor can
edit the wording or submit the mnemonic for moderator review. A flagged
submission remains pending and is not visible in Browse or public profiles
until a moderator approves it. The detector is a heuristic, not a complete
profanity/slur classifier: it must not automatically reject content, issue
strikes, or replace human context review. The report form also accepts
inappropriate/offensive-content reports for posts already published.

## Search

The browse UI supports prefix autocomplete from words used in tags and mnemonic
content. Its content-search toggle is enabled by default and lets a user limit
the query to tags when desired. Suggestions complete the final word being
typed, show the number of matching posts, and can be selected by keyboard or
pointer.

For the production service, start with PostgreSQL full-text search over title,
hook, and explanation, plus canonical tag filtering. Add trigram indexes only
if measured query behavior requires them. Always filter out removed/unpublished
content from public queries. Keep tag suggestion separate from the post query
so fuzzy correction never silently changes a user's search.

## Launch choices still required

Before production implementation/deployment, the organization must provide:

- OIDC issuer/discovery URL and client registration (callback URLs included)
- Moderator group/claim or named moderator allowlist
- Production hostname or subpath and reverse-proxy details
- PostgreSQL hosting and backup/restore owner
- Object-storage provider, retention, and public/private asset policy
- Transactional email provider and role-based contact addresses
- Data controller/operator identity, privacy notice, retention schedule, and
  incident contact
- Whether posts publish immediately or enter a pre-publication review queue

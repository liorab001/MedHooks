# Security, reporting, and production operations

This document is an implementation checklist, not a legal opinion or a claim
that the prototype complies with any law.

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
copyright infringement from medical accuracy, spam, harassment, and other
community issues.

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

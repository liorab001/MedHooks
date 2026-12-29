# MedHooks

**MedHooks** is an open-source, non-commercial, zero-ads library for medical
students to share and discover atomic medical mnemonics: one focused memory
hook per post.

The intended home is a medical student organization's website. The production
service is designed to reuse the organization's sign-in system and give
designated volunteer moderators a shared report queue and audit trail.

## Current repository status

This repository currently contains a browser-based product prototype plus
foundational tests and production architecture notes. It is **not yet a
production multi-user service**:

- The prototype stores posts, votes, reports, and strikes in in-memory
  JavaScript state.
- Its role selector is a demonstration control, not SSO or authorization.
- The report and moderation flows do not send email or persist server records.
- There is no live database, production authentication, object storage, or
  deployment configuration in this repository yet.

Do not deploy the prototype as a public contribution service or treat its
client-side moderation controls as security boundaries.

## Run the prototype

The prototype uses Tailwind's CDN and Google Fonts. From the repository root,
run:

    python -m http.server 8000

Open:
http://localhost:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html

## Run regression tests

Requires Node.js 20 or newer. Run:

    npm test

The canonical tag normalizer in tag-normalization.js and search helpers in
search-utils.js are shared by the browser prototype and Node tests. The suite
also syntax-checks the prototype's inline script and protects the tag
moderation, conduct-warning, and posting-block workflows. Add regression cases
whenever normalization or moderation rules change, especially for medical
terms and acronyms that naturally end in "s".

## Key files

| Path | Purpose |
|---|---|
| MedHooks - Community Mnemonics Hub Prototype.html | Current visual and interaction prototype |
| tag-normalization.js | Shared canonical tag normalization |
| search-utils.js | Prefix autocomplete and optional content-search helpers |
| content-policy.js | Conservative inappropriate-language screening helper |
| profile-utils.js | Contributor post and upvote aggregation |
| tests/ | Search, profile, content-policy, and moderation regression tests |
| docs/database-schema.sql | Proposed initial PostgreSQL schema; not applied |
| docs/architecture.md | Recommended application, SSO, data, and API architecture |
| docs/security-and-operations.md | Reporting, moderation, upload, privacy, and operations checklist |
| CONTENT-LICENSE.md | Separation of software and contributed-content licensing |
| LICENSE | MIT license for the application code |

## Product principles

- Calm, fast, readable, mobile-friendly browsing.
- One mnemonic hook per post, with a short explanation.
- A canonical shared tag pool with conservative singular/plural normalization
  and typo suggestions that never silently merge tags.
- Prefix autocomplete from words in tags and mnemonic content, plus an enabled-
  by-default option to search titles, hooks, and explanations instead of tags only.
- Public report submission without requiring a login, including reasons
  for irrelevant tags and inappropriate/offensive content.
- Contributor profiles with published-post overviews and received-upvote totals.
- Broad but relevant tagging to improve mnemonic discoverability, with
  moderator tag correction, contributor notices, conduct warnings, and
  account-level posting blocks in the production design.
- Conservative language screening that sends flagged submissions to human
  review rather than silently rejecting or publishing them.
- Account-linked contributions and server-enforced moderator roles in
  production.
- Minimal collection of personal data and no ads or commercial tracking.

## Licensing

- Application source code: MIT; see LICENSE.
- Community mnemonic content and original diagrams: intended to be shared
  under CC BY-SA 4.0, subject to the contributor's rights and the full license
  terms; see CONTENT-LICENSE.md.

Full license: https://creativecommons.org/licenses/by-sa/4.0/

## Production implementation

Read docs/architecture.md and docs/security-and-operations.md before starting
the backend. The organization must still provide its OIDC provider details,
moderator group/allowlist, hosting destination, database and storage providers,
email provider, role-based contact addresses, and approved privacy and
retention policy.

The target architecture deliberately keeps identity, moderation, and data
integrity on the server. A browser role selector or locally stored state must
never be used as proof of identity or authorization.

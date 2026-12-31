# MedHooks

**A student-run, open-source library of medical mnemonics.** Share one focused memory hook at a time, discover useful hooks by topic or text, and learn together — without ads or commercial tracking.

MedHooks is designed for medical students and the student communities that support them. The goal is a calm, searchable home for memorable explanations and mnemonics: useful enough to revisit, simple enough to contribute to, and transparent about who created and reviewed its content.

> **Project status:** MedHooks is publicly accessible at [liorab001.github.io/MedHooks](https://liorab001.github.io/MedHooks/) and currently served from the `Solo` branch via GitHub Pages. It is an **early public beta** with live Google authentication and Supabase-backed community features, but some operational safeguards and workflows are still being completed. New mnemonic submissions remain pending until a human moderator publishes them.

---

## What MedHooks is

A mnemonic should make one idea easier to remember. MedHooks organizes contributions as small, focused posts rather than long-form notes or textbook chapters.

The project is guided by a few principles:

- **Student-led and non-commercial:** no advertisements, paid placements, or commercial tracking.
- **Focused contributions:** one memorable hook, supported by a concise explanation.
- **Discoverable knowledge:** shared canonical tags and search across mnemonic content.
- **Community accountability:** public reporting, contextual human moderation, and transparent review records in the production design.
- **Respect for contributors:** profile pages summarize published contributions and the upvotes they receive.
- **Responsible study support:** mnemonics are memory aids, not substitutes for authoritative sources or clinical judgment.

## Features in the public beta

The existing HTML prototype demonstrates the main community experience:

| Area | What it demonstrates |
|---|---|
| Browse | Explore mnemonic cards and filter content using tags or text search. |
| Search | Prefix suggestions are drawn from tags and mnemonic text; multi-word content search looks across titles, hooks, and explanations. |
| Tags | A shared tag pool, conservative singular/plural normalization, and typo suggestions. Similar tags are suggested rather than silently merged. |
| Contributor profiles | View a contributor's published-post count, total received upvotes, and each published post with its own upvote count. |
| Contributions | Submit a focused mnemonic with a title, hook, explanation, tags, optional image, and optional anonymous posting (with clear notice that moderators still see the uploader). |
| Shared community data | Browse published mnemonics from Supabase; signed-in members can submit new mnemonics (held for review), upload images, and vote. |
| Local preferences | Bookmarks, study preferences, and backup/reset tools remain browser-local; they are not shared between devices yet. |
| Reporting | Submit community reports to the shared Supabase report queue. Reporter details are visible only to authorized moderators. |
| Moderator review | Supabase roles control access to pending submissions and reports; publish/hide/remove decisions and report resolutions are written to the moderation audit table. |
| Language review | The existing conservative first-pass language check is retained. All cloud submissions remain pending until a human moderator publishes them. |

**Important:** the cloud features are live from the `Solo` branch. The `main` branch remains unchanged. Google OAuth has been configured and successfully tested on the public GitHub Pages site. The project owner's account has been promoted to admin. The public website is already accessible; the remaining items below are operational hardening, not prerequisites for first publication.

## Current status and limitations

The repository contains:

- A standalone HTML/CSS/JavaScript product prototype.
- Small shared JavaScript helpers for tag normalization, search, contributor-profile aggregation, and language screening.
- Node.js regression tests and a GitHub Actions test workflow.
- Initial documentation for a future database, authentication, API, security, and operations model.
- Supabase backend foundation: PostgreSQL migration, row-level security, Google OAuth helper, private image storage bucket, and a Supabase Edge Function for free OpenAI Moderation API screening.
- A standalone Google OAuth test page at `backend/auth-demo.html` and setup instructions in `docs/backend-setup.md`.

The Supabase project has been created and its migrations have been applied. The cloud adapter is connected in `Solo`, including Data API grants and RLS:

- Anonymous visitors can browse published mnemonics and submit community reports.
- Signed-in members can submit mnemonics (always pending review), upload private images, vote once per post, and edit their own pending submissions.
- Moderators can review pending posts and reports; decisions are audited.
- Profiles expose display names/handles only; role state, reports, and moderation records are protected by RLS.
- Google OAuth is configured and working on the live site; the project owner's account has the `admin` role. The app currently exposes Google sign-in only. The Supabase Email provider setting still needs to be checked in the dashboard if email/password and email OTP sign-in are to be disabled at the backend.
- The AI moderation Edge Function is not deployed; it requires a server-side `OPENAI_API_KEY`. It must remain a review aid, not an automatic ban/publishing authority.
- Email notices, strike/warning workflows, rate limiting, and complete profile/save/bookmark synchronization remain future work.

The `Solo` branch is the currently deployed public site; the original `main` branch remains unchanged. Treat the live site as an early public beta, not as a fully hardened production service. The database enforces identity, authorization, persistence, and audit records through Supabase and row-level security, but operational controls such as report rate limiting, email notices, and the AI review aid are not yet complete.

## Run locally

The prototype is a standalone HTML file. Python 3 can serve the repository directory:

```bash
python -m http.server 8000
```

Then open:

[http://localhost:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html](http://localhost:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html)

The prototype loads Tailwind CSS from its CDN and uses Google Fonts, so those resources require an internet connection.

## Run the tests

Requires **Node.js 20 or newer**. No application build step or package installation is currently required.

```bash
npm test
```

The test suite uses Node's built-in test runner. It covers shared tag and search helpers, profile aggregation, language-screening behavior, moderation-related regressions, and syntax/behavior checks for the prototype.

When changing normalization, search, profiles, or moderation rules, add regression tests for the behavior being changed. Be especially careful with medical terms and acronyms that may resemble ordinary suffixes or flagged language.

## Content and community standards

MedHooks is intended for educational memory aids, not for replacing textbooks, lectures, clinical guidelines, or professional judgment. Contributors should make the underlying medical idea clear and avoid presenting a mnemonic as a complete explanation where important nuance is missing.

A memorable hook may use informal or mildly profane wording. That alone does not make it inappropriate. Content that is gratuitously offensive, discriminatory, threatening, targeted, sexually explicit, or unrelated to the educational purpose may be reported and reviewed.

The prototype's language detector is deliberately limited: it checks a small set of English terms and can miss slurs, spelling variations, coded language, and other languages. It can also flag wording whose context is acceptable. **A flag is a request for human review, not a finding of misconduct.** It does not automatically issue a strike or decide that content violates policy.

Reports about medical accuracy should distinguish a harmless simplification used to aid recall from a materially misleading or unsafe claim. Reporters should include the post link or identifier and enough context for a moderator to assess the concern.

## Licensing

The project separates application code from community contributions:

- **Application source code:** [MIT License](./LICENSE).
- **Mnemonic text, explanations, and original diagrams:** intended to be contributed under [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/), subject to the contributor's rights and the full license terms.

See [CONTENT-LICENSE.md](./CONTENT-LICENSE.md) for the project-level explanation. Do not contribute textbook scans, paid illustrations, copied question-bank material, or anything you do not have permission to share. The future production submission flow must record explicit acceptance of the applicable content license.

## Repository guide

| Path | Purpose |
|---|---|
| `MedHooks - Community Mnemonics Hub Prototype.html` | Current visual and interaction prototype |
| `tag-normalization.js` | Shared canonical tag normalization |
| `search-utils.js` | Prefix suggestions and content-search helpers |
| `profile-utils.js` | Published-post and received-upvote aggregation |
| `content-policy.js` | Conservative inappropriate-language screening helper |
| `storage-utils.js` | Browser-local IndexedDB persistence for mnemonics, media, and moderation state |
| `tests/` | Regression tests |
| `docs/database-schema.sql` | Proposed PostgreSQL schema; not yet applied |
| `docs/architecture.md` | Recommended application, identity, data, and API architecture |
| `docs/security-and-operations.md` | Reporting, moderation, upload, privacy, and operations guidance |
| `docs/backend-setup.md` | Supabase project, Google OAuth, migration, Edge Function, and launch setup |
| `backend/supabase-client.js` | Browser Supabase client and Google sign-in/sign-out helper |
| `backend/auth-demo.html` | Standalone Google OAuth connection/session test page |
| `supabase/migrations/` | Initial shared PostgreSQL schema, RLS, profile trigger, and private image bucket |
| `supabase/functions/ai-moderate/` | Free OpenAI Moderation API screening Edge Function |
| `CONTENT-LICENSE.md` | Community contribution licensing |
| `LICENSE` | MIT license for application code |

## Production direction

The proposed production design is documented in [docs/architecture.md](./docs/architecture.md), with operational and security considerations in [docs/security-and-operations.md](./docs/security-and-operations.md).

For an independent first launch, the new implementation foundation uses **Supabase PostgreSQL/Auth/Storage** with **Google OAuth** and a Supabase Edge Function calling OpenAI's free Moderation API. If AIMS/ScienceAbroad later offers hosting or SSO, the authentication adapter and deployment can be adjusted; the shared data model remains portable. See [backend setup](./docs/backend-setup.md).

Identity, permissions, votes, publication state, reports, and moderation decisions must be enforced on the server. In particular:

- Public profile totals must include only published contributions.
- Language screening must remain a review aid, with flagged posts held for human approval.
- Moderator privileges must come from server-controlled organization permissions, never a browser role selector.
- Reports, decisions, post status changes, and audit events must be recorded consistently.
- Reporter or contributor notices must not be described as sent until delivery is confirmed.

A production launch still depends on decisions and credentials from the adopting student organization, including its identity provider, moderator authorization model, hosting destination, database and storage providers, email service, privacy notice, and retention policy.

## Contributing

MedHooks is intended to grow through student contributions. Before contributing code or content:

1. Check the existing prototype and documentation so changes fit the project's current scope.
2. Keep mnemonic contributions focused, understandable, and appropriately sourced.
3. Respect the separate software and community-content licenses described above.
4. Add or update regression tests when changing shared helpers or moderation behavior.
5. Be explicit in pull requests about what is implemented in the prototype and what still requires production infrastructure.

For substantial product or backend work, start with the architecture and security documents rather than treating the prototype's in-browser behavior as a production implementation.

---

**MedHooks is a study aid built by and for the medical student community.** The aim is to make good memory hooks easier to share, find, and improve — openly and responsibly.

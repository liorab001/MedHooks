

| PROFILE-RLS-001 | M-02 | P1 | Done | Fix contributor profile not showing own published posts. Root cause was the mnemonics SELECT RLS policy allowing own pending rows but not own published rows. Migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql` applied; verified the owner can read both anonymous and attributed published posts while an unrelated authenticated UUID sees zero rows. |


| AUTH-RETENTION-CHOICE-001 | M-04 | P1 | Done | Restore explicit contributor choice in account deletion. Checkbox defaults to deleting all published posts; unchecking retains eligible posts anonymously. Adapter passes an explicit boolean; delete-account v13 requires it and only selects/creates recovery codes for retained posts. UI/email outcomes distinguish the choice. No destructive test was run. |


| AUTH-DELETE-HOTFIX-002 | M-04 | P1 | Done | Fix PL/pgSQL special CURRENT_ROLE keyword shadowing local role variable in prepare_medhooks_account_deletion. Production migration applied; test account verified active with both published posts intact. User must retry manually after refresh; no destructive retry performed. |

| EMAIL-DELIVERY-001 | M-04 | P1 | Mitigation deployed | Resend returned HTTP 403 for farewell email. Aligned fallback sender to verified/restricted root domain medhooks.app; delete-account v14 logs bounded provider error body for future diagnosis. Confirm MODERATION_FROM_EMAIL secret and run a controlled future send to validate. |

| EMAIL-LIFECYCLE-002 | M-04 | P1 | Implemented; provider test pending | Welcome email for new Google registrations with server-side idempotency; branded HTML farewell email; sender fallback uses verified medhooks.app; readable 4-4-4 recovery code and in-app copy modal. Validate Resend acceptance with a user-controlled test address before declaring email delivery complete. |

| REPORT-UX-RECOVERY-001 | M-04 | P2 | Done | Hide anonymous-post recovery code until reason is Contributor request to remove a post; clear it when switching away. Rework report modal scrolling to keep scrollbar within rounded panel. |

| REPORT-UX-TARGET-001 | M-04 | P2 | Done | Lock Post URL/ID when report modal is launched from a selected post; retain manual entry only for the general report entry point. |

| PROFILE-AUTH-001 | M-04 | P1 | Done | Stop cloud-mode signed-out visitors falling back to demo author @lior; require sign-in for My Profile, preserve public contributor profiles, clear stale own-profile state on sign-out. |

| RECOVERY-LINKAGE-001 | M-04 | P1 | Fixed; regression test pending | Persist verified `recoveryTokenId` into `reports.recovery_token_id` on contributor removal requests. Repair the initial test report only after independently validating the code hash and exact post mapping. |

| REPORT-PRIVACY-RETENTION-001 | M-04 | P1 | Implemented; provider send test pending | On resolution, queue minimal outcome email then erase reporter name/email/user ID/free-text explanation from report. Erase outbox recipient immediately after provider acceptance/permanent failure, max 7 days for stuck queue; 12-month cap on unresolved reporter contact; 24-month case/audit retention. No implicit reporter user ID stored by intake. |

| REPORT-MODERATION-UX-001 | M-04 | P1 | Implemented; targeted regression passed; full suite has unrelated failures | Show linked post context, open exact post, expose hide/remove separately from report disposition. Verified production report FK resolves to the published SITS mnemonic; moderator RLS policies exist; new regression test passes. Full CI: 120/127 pass, 7 unrelated existing assertions fail. Live browser verification remains outstanding. |


| PRIVACY-ARCH-001 | M-04 | P0 | Contract documented; static negative regression coverage added; live schema/grants/RLS metadata reviewed; transactional PostgreSQL integration added to isolated restore drill; Tests #698 137/137 and health #341 passed; restore-drill #21 pending | Canonical contract: `docs/privacy-architecture.md`; governing decision: DEC-022. Preserve identity-detached recovery (one-way code hash, opaque token ID, exact authorized post IDs only); prohibit account identifiers and indirect joins. Report contact remains case-scoped and temporary. Any change requires a new decision, explicit owner approval, privacy review, and negative regression coverage. Static source-level assertions now cover schema identity minimization, transient creation-time ownership validation, code-plus-exact-post verification, report identity separation, resolution erasure, retention limits, and service-only grants. These do not execute SQL against PostgreSQL; a disposable-database integration test of grants/RLS and recovery/report lifecycle remains open. |
| MODERATION-SEPARATION-001 | M-04 | P1 | Implemented; missing-join fallback added; live browser acceptance pending | Keep report disposition separate from post moderation. Report cards now hydrate the linked post by `mnemonic_id` when the nested PostgREST relation is absent, restoring Open/Hide/Remove controls. Report dismissal/resolution/duplicate must not change post visibility. |
| MODERATION-LIVE-ACCEPTANCE-001 | M-04 | P1 | Pending | Verify deployed Pages build in moderator browser: open exact linked post, confirm hide/remove controls and independent report disposition. Use a disposable test report/post; do not alter the owner's actual pending report. |
| OPS-RESTORE-001 | M-05 | P1 | Done | Complete an isolated restore drill from an encrypted backup; verify restored schema/data, RLS, anonymous access denial, sanitized public projection, and private Storage. Latest repeat passed in GitHub Actions run `53011622850`. Auth users/OAuth identities are not included and require a separate identity-reconciliation plan. |
| ORG-ARCH-001 | M-03 | P2 | Design note completed and security/privacy constraints added; awaiting owner review | `docs/org-architecture-design.md` now covers global/org-only/org-shared visibility, membership verification, delegated moderation, OIDC/account linking, RLS/Storage boundaries, 30-day exit export, zero-cost constraint, privacy exclusions, and open account-deletion policy. No schema or UI implementation. |

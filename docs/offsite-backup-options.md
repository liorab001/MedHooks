# MedHooks off-site backup options

_Last reviewed: 2026-12-31._

## Current protection

The backup workflow exports PostgreSQL roles/schema/data and private Storage objects, encrypts the archive using AES-256-CBC/PBKDF2 (200,000 iterations), writes an HMAC-SHA256 integrity sidecar, verifies the archive, and uploads ciphertext as a GitHub Actions artifact.

- Per-archive hard cap: 50 MiB.
- Artifact retention: 28 days.
- GitHub Free Actions artifact storage allowance: 500 MB.
- Latest observed encrypted artifact: approximately 20.9 KB.
- The repository is public. Repository readers can download artifact ciphertext; only the unique passphrase prevents decryption. The passphrase is not stored in Git or as an artifact.
- Four weekly runs at the 50 MiB cap use at most about 200 MiB before ZIP overhead, leaving short-term headroom within the GitHub Free allowance.

This is an encrypted short-term copy outside Supabase, but it is not a fully private long-term destination. See GitHub's [workflow artifact retention/access documentation](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts) and [Actions billing limits](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

## Candidate: private Cloudflare R2 bucket

R2 is the best-fit candidate for a separate private object store, because its S3-compatible API can be used from the existing GitHub Actions backup job. Its Free tier includes 10 GB-month Standard storage, 1 million Class A operations/month, 10 million Class B operations/month, and no egress fees. Usage above the free allowance is billable; R2 is not a hard-stop service once the free quota is exceeded. Current details: [R2 pricing](https://developers.cloudflare.com/r2/pricing/).

Proposed safeguards if the owner elects to proceed:

1. Create a private Standard bucket dedicated to MedHooks; do not enable public access or custom domains.
2. Restrict its R2 API token to object read/write on that bucket only. Store credentials as GitHub Actions secrets, never in the repository.
3. Upload only the already-encrypted archive and its HMAC sidecar. Never upload plaintext SQL, image files, or passphrases.
4. Enforce a 3 GiB hard cap for the MedHooks backup prefix in the uploader. Refuse to upload rather than crossing that cap.
5. Apply an object lifecycle rule to expire objects after 400 days. Cloudflare documents lifecycle expiry and S3 API support in [R2 object lifecycles](https://developers.cloudflare.com/r2/buckets/object-lifecycles/).
6. A 50 MiB maximum weekly encrypted archive over 400 days is at most roughly 2.9 GiB, within the proposed 3 GiB bucket cap and below the 10 GB-month R2 Free storage allocation.
7. Monitor the bucket's object count/bytes and Cloudflare's account-wide R2 usage. Disable R2 upload if the account's other R2 usage approaches 7 GB; no paid overage should be intentionally incurred.

## Why this is not activated yet

Cloudflare R2 usage beyond the Free allowance is billable, and connected tools cannot read the owner's account-wide R2 usage or payment configuration. We have not created a bucket, enabled R2, created API tokens, added billing details, or committed credentials. The account owner must verify the account has at least 3 GiB of unused Free R2 storage (preferably more headroom), and explicitly approve using R2 before it is configured.

## Owner setup, if approved

1. In Cloudflare Dashboard → R2, confirm the account-wide usage is below 7 GB, then create a private Standard bucket named medhooks-backups.
2. Configure lifecycle expiry for prefix medhooks/backups/ at 400 days.
3. Create an R2 token scoped to object read/write on this bucket only; note the Account ID, Access Key ID and Secret Access Key.
4. The engineering agent can then add the uploader and a default-off GitHub Actions variable gate. The R2 upload remains disabled until the owner sets R2_BACKUP_ENABLED=true.
5. Do not send access credentials in chat. Add them directly to GitHub Actions repository secrets.

The R2 integration is a proposed design only. No bucket, token, uploader, or R2 upload workflow has been created or activated.
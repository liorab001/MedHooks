

### Contributor profile visibility fix
The profile's owner-only query reads published rows from `public.mnemonics`. The RLS policy now permits an authenticated contributor to read their own `pending_review` and `published` rows, including anonymous contributions; public browse reads remain masked through the sanitized public view. Unrelated authenticated users still cannot read another contributor's base-table rows. Migration: `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`.

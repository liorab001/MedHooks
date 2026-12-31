

| PROFILE-RLS-001 | M-02 | P1 | Done | Fix contributor profile not showing own published posts. Root cause was the mnemonics SELECT RLS policy allowing own pending rows but not own published rows. Migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql` applied; verified the owner can read both anonymous and attributed published posts while an unrelated authenticated UUID sees zero rows. |

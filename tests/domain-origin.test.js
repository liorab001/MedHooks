import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const paths = [
  '../supabase/functions/submit-mnemonic/index.ts',
  '../supabase/functions/submit-report/index.ts',
  '../supabase/functions/delete-mnemonic/index.ts',
  '../supabase/functions/ai-moderate/index.ts',
  '../supabase/functions/mnemonic-patrol/index.ts',
];

test('all Supabase Edge Functions allow both custom-domain hosts while retaining existing origins', () => {
  for (const path of paths) {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /https:\/\/medhooks\.app/, path + ' should allow the apex custom domain');
    assert.match(source, /https:\/\/www\.medhooks\.app/, path + ' should allow the www custom domain');
    assert.match(source, /https:\/\/medhooks\.netlify\.app/, path + ' should preserve the live Netlify origin');
    assert.match(source, /https:\/\/liorab001\.github\.io/, path + ' should preserve the legacy GitHub Pages origin');
  }
});

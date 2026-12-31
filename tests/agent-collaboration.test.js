import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('repository has an explicit multi-agent collaboration protocol', () => {
  const agents = read('../AGENTS.md');
  const readme = read('../README.md');
  const journal = read('../docs/AGENT_LOG.md');
  const mailbox = read('../docs/AGENT_MESSAGES.md');

  assert.match(agents, /Read the latest entries in/);
  assert.match(agents, /Append a journal entry/);
  assert.match(agents, /Use .*AGENT_MESSAGES\.md/);
  assert.match(agents, /Treat applied migrations as immutable history/);
  assert.match(readme, /persistent coordination layer/);
  assert.match(journal, /Append-only record/);
  assert.match(mailbox, /Append-only message thread/);
});

test('roadmap and task board retain stable mission and task IDs', () => {
  const roadmap = read('../docs/ROADMAP.md');
  const tasks = read('../docs/TASKS.md');
  const state = read('../docs/PROJECT_STATE.md');
  const decisions = read('../docs/DECISIONS.md');

  assert.match(roadmap, /M-03 — Organizations/);
  assert.match(roadmap, /M-02 — Internationalization/);
  assert.match(tasks, /OPS-RESTORE-001/);
  assert.match(tasks, /ORG-ARCH-001/);
  assert.match(state, /nyfmtjewncporixcowcf/);
  assert.match(decisions, /DEC-005 — Repository files are the inter-agent coordination layer/);
});

test('README identifies Solo as the source branch and discloses backup restore limits', () => {
  const readme = read('../README.md');
  assert.match(readme, /Source\/default branch \| `Solo`/);
  assert.match(readme, /restore drill (?:still pending|is being corrected|passed)/);
  assert.doesNotMatch(readme, /main branch remains unchanged/i);
});

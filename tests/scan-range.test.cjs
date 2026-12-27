const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const checker = path.join(__dirname, '../scripts/check-scan-range.sh');
const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-range-fixture-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  function git(...args) {
    const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd, env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  }
  const commit = name => {
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '--allow-empty', '-m', name);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-b', 'main');
  const initial = commit('synthetic root');
  const main = commit('synthetic main');
  function run(base, head) {
    return spawnSync('bash', [checker, base, head], { cwd, env, encoding: 'utf8' });
  }
  return { git, commit, run, initial, main };
}

test('valid push range and checkout are accepted', t => {
  const f = fixture(t);
  const r = f.run(f.initial, f.main);
  assert.equal(r.status, 0, r.stderr);
});

test('divergent PR base and head with shared history are accepted', t => {
  const f = fixture(t);
  f.git('checkout', '-b', 'fixture-pr', f.initial);
  const head = f.commit('synthetic PR commit');
  assert.equal(f.run(f.main, head).status, 0);
});

test('zero, malformed, missing, same and wrong-checkout ranges fail closed', t => {
  const f = fixture(t);
  for (const [base, head] of [
    ['0'.repeat(40), f.main],
    ['not-a-sha', f.main],
    ['f'.repeat(40), f.main],
    [f.main, f.main],
    [f.main, f.initial],
  ]) {
    const r = f.run(base, head);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /Invalid scan range/);
  }
});

test('a range containing no new commit fails closed even when checkout matches', t => {
  const f = fixture(t);
  f.git('checkout', '--detach', f.initial);
  const r = f.run(f.main, f.initial);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no commits in scan range/);
});

const test = require('node:test');
const assert = require('node:assert');
const { countPatchLines, isGenerated, orderFiles, riskReasons } = require('../out/review/files.js');

const file = (path, insertions, deletions = 0, status = 'modified') => ({ path, status, insertions, deletions });

const files = [
  file('src/app.ts', 40, 10),
  file('package-lock.json', 900, 300),
  file('src/auth/session.ts', 5, 1),
  file('README.md', 2),
  file('config/deploy.yml', 3),
  file('src/utils/format.ts', 60, 0)
];

test('countPatchLines counts added and removed lines, not file headers', () => {
  const patch = ['diff --git a/x b/x', '--- a/x', '+++ b/x', '@@ -1,2 +1,2 @@', ' same', '-old', '+new', '+extra'].join('\n');
  assert.deepStrictEqual(countPatchLines(patch), { insertions: 2, deletions: 1 });
  assert.deepStrictEqual(countPatchLines(''), { insertions: 0, deletions: 0 });
});

test('isGenerated spots lock files, minified files, snapshots and build output', () => {
  for (const path of ['package-lock.json', 'web/yarn.lock', 'a.min.js', '__snapshots__/x.snap', 'dist/index.js']) {
    assert.ok(isGenerated(path), path);
  }
  for (const path of ['src/app.ts', 'package.json', 'docs/build-guide.md']) {
    assert.ok(!isGenerated(path), path);
  }
});

test('riskReasons gives path-based hints without obvious false positives', () => {
  assert.deepStrictEqual(riskReasons('config/deploy.yml'), ['config or build']);
  assert.deepStrictEqual(riskReasons('src/auth/session.ts'), ['auth or access control']);
  assert.deepStrictEqual(riskReasons('db/migrations/001_users.sql'), ['data or queries']);
  assert.deepStrictEqual(riskReasons('src/api_key.ts'), ['secrets or crypto']);
  assert.deepStrictEqual(riskReasons('src/jobs/cleanup.ts'), ['concurrency']);
  for (const path of ['src/monkey.ts', 'src/keyboard.ts', 'src/block.ts', 'src/authors.ts', 'src/controller.ts', 'package-lock.json']) {
    assert.deepStrictEqual(riskReasons(path), [], path);
  }
});

test('size order puts the biggest change first and generated files last', () => {
  assert.deepStrictEqual(
    orderFiles(files, 'size', 1).map((f) => f.path),
    ['src/utils/format.ts', 'src/app.ts', 'src/auth/session.ts', 'config/deploy.yml', 'README.md', 'package-lock.json']
  );
});

test('risk order puts flagged files first, then falls back to size', () => {
  const ordered = orderFiles(files, 'risk', 1).map((f) => f.path);
  assert.deepStrictEqual(ordered.slice(0, 2), ['src/auth/session.ts', 'config/deploy.yml']);
  assert.strictEqual(ordered[2], 'src/utils/format.ts');
  assert.strictEqual(ordered.at(-1), 'package-lock.json');
});

test('path order is alphabetical', () => {
  assert.deepStrictEqual(
    orderFiles(files, 'path', 1).map((f) => f.path),
    [...files.map((f) => f.path)].sort((a, b) => a.localeCompare(b))
  );
});

test('shuffle is stable for a seed, differs across seeds, and keeps every file', () => {
  const a = orderFiles(files, 'shuffle', 42).map((f) => f.path);
  assert.deepStrictEqual(orderFiles([...files].reverse(), 'shuffle', 42).map((f) => f.path), a);
  assert.deepStrictEqual([...a].sort(), files.map((f) => f.path).sort());
  const others = [1, 2, 3, 4, 5].map((seed) => orderFiles(files, 'shuffle', seed).map((f) => f.path).join());
  assert.ok(others.some((order) => order !== a.join()));
});

test('ordering never changes the input array', () => {
  const copy = files.map((f) => f.path);
  orderFiles(files, 'size', 1);
  orderFiles(files, 'shuffle', 7);
  assert.deepStrictEqual(files.map((f) => f.path), copy);
});

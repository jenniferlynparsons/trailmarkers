// Run with `npm test`. Uses Node's built-in test runner against the compiled output.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseChecklist, stripInline } = require('../out/checklist/parse.js');

test('the default checklist parses into five sections with unique ids', () => {
  const file = path.join(__dirname, '..', 'resources', 'default-checklist.md');
  const sections = parseChecklist(fs.readFileSync(file, 'utf8'));

  assert.deepStrictEqual(
    sections.map((s) => s.title),
    ['Before you read the diff', 'Read in a deliberate order', 'What to look for', 'Writing comments', 'Finishing']
  );
  assert.deepStrictEqual(sections[0].items[0], {
    id: 'before-you-read-the-diff/set-the-bar',
    label: 'Set the bar',
    detail: "Approve once the change clearly improves overall code health, even if it isn't perfect."
  });

  const ids = sections.flatMap((s) => s.items.map((i) => i.id));
  assert.strictEqual(new Set(ids).size, ids.length);
});

test('a fully bold item has a label and no detail', () => {
  const [section] = parseChecklist('## Finishing\n- **Do not approve worse code.**');
  assert.deepStrictEqual(section.items[0], { id: 'finishing/do-not-approve-worse-code', label: 'Do not approve worse code' });
});

test('items before any heading go into a Checklist section', () => {
  const [section] = parseChecklist('- loose item');
  assert.strictEqual(section.title, 'Checklist');
});

test('duplicate labels get unique ids', () => {
  const [section] = parseChecklist('## Dupes\n- [ ] Same\n- [x] Same');
  assert.deepStrictEqual(section.items.map((i) => i.id), ['dupes/same', 'dupes/same-2']);
});

test('indented lines join the item detail, and a paragraph ends the item', () => {
  const [section] = parseChecklist(
    ['## S', '- **Bold:** with `code`', '  more words', '    - nested bullet', 'a paragraph', '  not attached'].join('\r\n')
  );
  assert.strictEqual(section.items[0].detail, 'with code more words nested bullet');
});

test('sections without items are dropped, and deeper headings still start sections', () => {
  const sections = parseChecklist('## Empty\njust text\n### Deeper ###\n* star\n+ plus');
  assert.deepStrictEqual(sections.map((s) => s.title), ['Deeper']);
  assert.strictEqual(sections[0].items.length, 2);
});

test('inline markdown is stripped but snake_case survives', () => {
  assert.strictEqual(stripInline('_italic_, *em*, [link](http://x), snake_case_name'), 'italic, em, link, snake_case_name');
});

test('an empty file gives no sections', () => {
  assert.deepStrictEqual(parseChecklist(''), []);
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Finds every UUID pattern written in the server code and checks that it accepts real UUIDs.
const files = ['app/api', 'lib'].flatMap((dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name)),
);
const patterns = files.flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/\/(\^\[0-9a-f\]\{8\}-[^/\n]*\$)\/i/g)].map((match) => ({ file, pattern: new RegExp(match[1], 'i') })),
);

test('UUID patterns are found in the server code', () => {
  assert.ok(patterns.length > 0);
});

for (const { file, pattern } of patterns) {
  test(`${file} accepts valid UUIDs and refuses incomplete ones`, () => {
    for (let i = 0; i < 100; i += 1) assert.match(randomUUID(), pattern);
    assert.doesNotMatch('', pattern);
    assert.doesNotMatch(randomUUID().slice(0, -1), pattern);
    assert.doesNotMatch(`${randomUUID()}0`, pattern);
  });
}

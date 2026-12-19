import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fromLegacy,
  withoutEmptyGroup,
  validDesk,
  safeLink,
} from '../desk-model.js';

test('Pašalinus tuščią grupę nuorodos, plotis ir tvarka išlieka susieti', () => {
  const desk = fromLegacy({
    groups: ['A', 'B', 'C'].map((name, i) => ({
      name,
      items:
        i === 1
          ? []
          : [{ title: name, url: 'https://example.org/' + i, pinned: true }],
    })),
  });
  desk.order = [2, 0, 1];
  desk.wide = [2, 1];
  const next = withoutEmptyGroup(desk, 1);
  assert.ok(validDesk(next));
  assert.deepEqual(next.groups, ['A', 'C']);
  assert.deepEqual(next.order, [1, 0]);
  assert.deepEqual(next.wide, [1]);
  assert.deepEqual(next.pins, [0, 1]);
  assert.deepEqual(
    next.data.map((x) => next.groups[x.g]),
    ['A', 'C'],
  );
  assert.equal(desk.data[1].g, 2);
  assert.equal(withoutEmptyGroup(desk, 2), null);
  assert.equal(
    withoutEmptyGroup(fromLegacy({ groups: [{ name: 'A', items: [] }] }), 0),
    null,
  );
});
test('Darbo stalas atmeta netinkamus adresus ir pasikartojančius prisegimus', () => {
  const desk = fromLegacy({
    groups: [{ name: 'A', items: [{ url: 'https://example.org' }] }],
  });
  assert.ok(validDesk(desk));
  for (const url of [
    'javascript:alert(1)',
    'https://user@example.org',
    'data:text/plain,abc',
  ])
    assert.equal(safeLink(url), false);
  desk.pins = [0, 0];
  assert.equal(validDesk(desk), false);
});

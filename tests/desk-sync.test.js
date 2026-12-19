import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeLink } from '../desk-sync.js';
import { fromLegacy, validDesk } from '../desk-model.js';

function setup() {
  const base = fromLegacy({
    groups: [
      {
        name: 'Grupė',
        items: [
          { title: 'A', url: 'https://example.org/a' },
          { title: 'B', url: 'https://example.org/b' },
        ],
      },
    ],
  });
  const local = structuredClone(base),
    remote = structuredClone(base);
  local.data[0].tags = 'telefonas';
  return { base, local, remote };
}
test('Skirtingų laukų pakeitimai išsaugo serverio tvarką ir kitus įrašus', () => {
  const { base, local, remote } = setup();
  remote.data[0].name = 'Kompiuteris';
  remote.data[1].name = 'Kita';
  remote.data.reverse();
  remote.pins = [1];
  const { desk, conflicts } = mergeLink(base, local, remote);
  assert.ok(validDesk(desk));
  assert.deepEqual(conflicts, []);
  assert.deepEqual(
    desk.data.map((x) => x.name),
    ['Kita', 'Kompiuteris'],
  );
  assert.equal(desk.data[1].tags, 'telefonas');
  assert.deepEqual(desk.pins, [1]);
  assert.equal(remote.data[1].tags, '');
});
test('Konfliktuoja tik skirtingos to paties lauko reikšmės', () => {
  const { base, local, remote } = setup();
  remote.data[0].tags = 'kompiuteris';
  local.data[0].name = 'Korekcija';
  const result = mergeLink(base, local, remote);
  assert.deepEqual(result.conflicts, ['tags']);
  assert.equal(result.theirs.tags, 'kompiuteris');
  assert.equal(result.mine.tags, 'telefonas');
  assert.equal(result.desk.data[0].name, 'Korekcija');
  remote.data[0].tags = 'telefonas';
  assert.deepEqual(mergeLink(base, local, remote).conflicts, []);
});
test('Ištrintos nuorodos, grupių ir kelių įrašų pakeitimai nesujungiami automatiškai', () => {
  const { base, local, remote } = setup();
  assert.equal(
    mergeLink(base, local, { ...remote, data: remote.data.slice(1) }),
    null,
  );
  assert.equal(mergeLink(base, local, { ...remote, groups: ['Kita'] }), null);
  local.data[1].tags = 'Dar viena';
  assert.equal(mergeLink(base, local, remote), null);
});

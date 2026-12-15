import test from 'node:test';
import assert from 'node:assert/strict';
import {
  workload,
  parseSystems,
  detachSystems,
  systemAddress,
} from '../resources.js';

test('Savaitės apkrova apima septynias dienas ir tik neatliktus darbus', () => {
  const { counts, days } = workload(
    [
      { due: '2026-12-29', done: true },
      { due: '2026-12-29', stage: 'doing' },
      { due: '2026-12-28' },
      { due: '2027-01-04' },
      { due: '2027-01-05' },
    ],
    '2026-12-29',
  );
  assert.deepEqual(counts, { todo: 3, doing: 1, done: 1 });
  assert.deepEqual([...days.values()], [1, 0, 0, 0, 0, 0, 1]);
  assert.equal(days.get('2027-01-04'), 1);
});
test('Importuojant ignoruojamos tuščios eilutės ir atpažįstami esami bei nauji dublikatai', () => {
  const rows = parseSystems(
    'Esama\thttps://example.org\r\n\n Nauja \thttps://example.org/docs\nAntra\thttps://EXAMPLE.org/docs',
    [{ url: new URL('https://example.org/') }],
  );
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.filter((r) => !r.error).map((r) => r.title),
    ['Nauja'],
  );
});
test('Importuojant praleidžiamos netinkamos schemos, prisijungimo duomenys ir netinkami stulpeliai', () => {
  const rows = parseSystems(
    'X\tdata:text/plain,test\nX\thttps://user@example.com\nNėra adreso\n\thttps://example.com\nX\thttps://example.org\tY',
    [],
  );
  assert.equal(rows.length, 5);
  assert.ok(rows.every((row) => row.error));
});

test('Pašalinus sistemą darbai ir instrukcijos lieka be pasenusios nuorodos', () => {
  const workspace = {
    groups: [{ items: [{ id: 'b' }] }],
    tasks: [
      { id: 't', systemId: 'a', done: true },
      { id: 'u', systemId: 'b' },
    ],
    articles: [{ title: 'Gairės', systemId: 'a' }, { title: 'Kita' }],
  };
  detachSystems(workspace, [{ id: 'a' }, { id: 'b' }]);
  assert.deepEqual(workspace.tasks, [
    { id: 't', done: true },
    { id: 'u', systemId: 'b' },
  ]);
  assert.deepEqual(workspace.articles, [
    { title: 'Gairės' },
    { title: 'Kita' },
  ]);
});

test('Sistemos URL sutampa po normalizavimo, o skirtingos skiltys lieka atskiros', () => {
  const known = new Set(['https://example.org/#tasks']);
  assert.equal(
    systemAddress('https://EXAMPLE.org#tasks', known).error,
    'Pasikartojantis adresas',
  );
  assert.equal(systemAddress('https://example.org/#board', known).error, '');
  assert.equal(
    systemAddress('https://user@example.org/', known).error,
    'Netinkamas adresas',
  );
});

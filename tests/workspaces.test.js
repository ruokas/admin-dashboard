import test from 'node:test';
import assert from 'node:assert/strict';
import { listSpaces, nameSpace, spaceUrl } from '../workspaces.js';
import { load, save, storageKey } from '../storage.js';

function fakeStorage() {
  const entries = new Map();
  return {
    get length() {
      return entries.size;
    },
    key: (i) => Array.from(entries.keys())[i],
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
}
const id = '67256cde-b158-41b6-9c91-c50915ce4e73';
test('Pervadinimas nekeičia erdvės identifikatoriaus, pavadinimai nesidubliuoja', () => {
  const storage = fakeStorage();
  nameSpace(storage, id, '  Projektai ');
  assert.throws(() => nameSpace(storage, 'main', 'projektai'));
  assert.throws(() => nameSpace(storage, id, '   '));
  nameSpace(storage, id, 'Posėdžiai');
  assert.equal(listSpaces(storage).get(id), 'Posėdžiai');
  assert.equal(listSpaces(storage).size, 2);
});
test('Pagrindinė erdvė išlaiko senus duomenis, nauja erdvė turi atskirą būseną', () => {
  const original = globalThis.localStorage;
  const storage = fakeStorage();
  try {
    globalThis.localStorage = storage;
    storage.setItem(
      'ed_dashboard_lt_v1',
      JSON.stringify({ groups: [], title: 'Senas' }),
    );
    save({ groups: [], title: 'Naujas', tasks: [{ title: 'Darbas' }] }, id);
    assert.equal(load('main').title, 'Senas');
    assert.equal(load(id).tasks[0].title, 'Darbas');
    assert.equal(storageKey('main'), storageKey());
  } finally {
    globalThis.localStorage = original;
  }
});
test('Erdvės perjungimas išlaiko programos kelią ir kitus URL parametrus', () => {
  const href = 'https://example.org/hub/?a=1#board';
  const next = spaceUrl(href, id);
  assert.equal(new URL(next).searchParams.get('space'), id);
  assert.equal(spaceUrl(next, 'main'), 'https://example.org/hub/?a=1#overview');
});

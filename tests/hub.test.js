import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../hub.js';

test('Sistemų katalogas apima senas nuorodas ir išsaugo ryšį su originaliu įrašu', () => {
  const item = { url: 'https://example.org', title: 'Darbo sistema' };
  const groups = [{ type: 'note', text: 'Pastaba' }, { items: [item] }];
  const links = catalog(groups);
  assert.equal(links.length, 1);
  assert.equal(links[0].url.hostname, 'example.org');
  assert.equal(links[0].item, item);
});

test('Kataloge rodomi tik HTTP ir HTTPS adresai', () => {
  const items = [
    'data:text/plain,abc',
    'file:///tmp',
    'ne adresas',
    'http://example.org',
  ].map((url) => ({ url }));
  assert.deepEqual(
    catalog([{ items }]).map((link) => link.item),
    [items[3]],
  );
});

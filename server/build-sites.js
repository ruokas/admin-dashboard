/* eslint-env node */
import {
  readFileSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  readdirSync,
} from 'node:fs';
const read = (path) => readFileSync(path, 'utf8');
const assets = {
  '/index.html': read('index.html').replace(
    'src="account.js"',
    'src="account.js" data-sites',
  ),
};
for (const dir of ['', 'styles/', 'styles/components/']) {
  for (const file of readdirSync(dir || '.')) {
    if (/^[a-z0-9-]+[.](js|css)$/.test(file))
      assets['/' + dir + file] = read(dir + file);
  }
}
// Produce a single Worker module without bundling Node or the local login server.
const source =
  read('desk-model.js') +
  '\n' +
  read('server/desks.js').replace(/^import .*;/, '') +
  '\n' +
  read('record-validation.js') +
  '\n' +
  read('server/spaces.js')
    .replace(/^import .*;/, '')
    .replace("import { validRecords } from '../record-validation.js';", '') +
  '\n' +
  read('server/sites.js').replace("import { spaces } from './spaces.js';", '') +
  '\nexport default worker(' +
  JSON.stringify(assets) +
  ');\n';
mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/.openai', { recursive: true });
copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json');
writeFileSync('dist/server/index.js', source);

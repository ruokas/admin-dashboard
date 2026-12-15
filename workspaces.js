import { account } from './connection.js';
import { I } from './icons.js';
import { exportJson } from './exporter.js';

const prefix = 'ed_hub_space:';
const primary = 'main';

export function listSpaces(storage) {
  const names = new Map([
    [primary, storage.getItem(prefix + primary) || 'Mano erdvė'],
  ]);
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const id = key.slice(prefix.length);
    const name = storage.getItem(key);
    if (/^[a-f0-9-]{36}$/.test(id) && name) names.set(id, name);
  }
  return names;
}

export function nameSpace(storage, id, input) {
  const name = input.trim().normalize();
  if (!name || name.length > 40)
    throw new Error('Įrašykite pavadinimą iki 40 simbolių.');
  for (const [key, value] of listSpaces(storage)) {
    if (
      key !== id &&
      value.localeCompare(name, 'lt', { sensitivity: 'accent' }) === 0
    )
      throw new Error('Toks pavadinimas jau naudojamas.');
  }
  storage.setItem(prefix + id, name);
}

export function spaceUrl(href, id) {
  const url = new URL(href);
  if (id === primary) url.searchParams.delete('space');
  else url.searchParams.set('space', id);
  url.hash = !url.hash || url.hash === '#routes' ? 'routes' : 'overview';
  return url.href;
}

function names() {
  return account?.names ?? listSpaces(localStorage);
}

export function currentSpace() {
  const id = new URL(location.href).searchParams.get('space') || primary;
  if (!names().has(id)) {
    alert('Ši darbo erdvė nepasiekiama. Atveriama pagrindinė erdvė.');
    location.replace(spaceUrl(location.href, primary));
    return null;
  }
  return id;
}

export function setupSpaces(root, id, read) {
  const button = root.querySelector('#spacePicker');
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'spacesHeading');
  dialog.id = 'spaces';
  dialog.innerHTML = `
    <h2 id="spacesHeading">Darbo erdvės<button aria-label="Uždaryti">${I.close}</button></h2>
    <div id="spaceList"></div>
    <button id="backup">${I.file} Eksportuoti šią erdvę</button>
    <form>
      <label for="spaceName">Nauja darbo erdvė</label>
      <input id="spaceName" placeholder="Erdvės pavadinimas" maxlength="40" required>
      <small role="alert"></small>
      <div><button type="button" hidden>Atšaukti</button><button>Sukurti</button></div>
    </form>
    <small>Duomenys saugomi tik šioje naršyklėje. Priminimai veikia, kol atvertas atitinkamos erdvės skirtukas.</small>`;
  root.append(dialog);
  if (account) {
    dialog.querySelector(':scope > small').textContent = account.sites
      ? 'Duomenys saugomi jūsų „Sites“ paskyroje (D1). Naudokite tik bandomuosius duomenis. Priminimams palikite atvertą skirtuką.'
      : 'Duomenys saugomi vietiniame SQLite serveryje. Priminimams palikite atvertą skirtuką.';
    const logout = document.createElement('button');
    logout.id = 'logout';
    logout.textContent = account.sites
      ? 'Atsijungti nuo „Sites“'
      : 'Atsijungti · ' + account.login;
    logout.onclick = () => {
      if (account.pending())
        return alert(
          'Pakeitimai dar neišsaugoti. Prieš atsijungdami išsaugokite kopiją arba bandykite dar kartą.',
        );
      account.logout();
    };
    dialog.append(logout);
  }
  const form = dialog.querySelector('form');
  const input = form.querySelector('input');
  const cancel = form.querySelector('button');
  const error = form.querySelector('small');
  let editing;
  function reset(rename = false) {
    editing = rename;
    cancel.hidden = !rename;
    input.value = rename ? names().get(id) : '';
    form.querySelector('label').textContent = rename
      ? 'Keisti pavadinimą'
      : 'Nauja darbo erdvė';
    form.querySelector('button:last-child').textContent = rename
      ? 'Išsaugoti'
      : 'Sukurti';
    error.textContent = '';
  }
  function refresh() {
    const list = dialog.querySelector('#spaceList');
    list.replaceChildren();
    for (const [key, name] of names()) {
      const row = document.createElement('div');
      const link = document.createElement('a');
      link.textContent = name;
      link.href = spaceUrl(location.href, key);
      row.append(link);
      if (key === id) {
        button.querySelector('span').textContent = name;
        link.removeAttribute('href');
        link.setAttribute('aria-current', 'true');
        link.insertAdjacentHTML('afterbegin', I.check);
        const rename = document.createElement('button');
        rename.innerHTML = I.pencil;
        rename.setAttribute('aria-label', 'Pervadinti erdvę');
        rename.onclick = () => {
          reset(true);
          input.select();
        };
        row.append(rename);
      }
      list.append(row);
    }
  }
  cancel.onclick = () => reset();
  dialog.querySelector('h2 button').onclick = () => dialog.close();
  dialog.querySelector('#backup').onclick = () => exportJson(read());
  form.onsubmit = async (e) => {
    e.preventDefault();
    const key = editing ? id : crypto.randomUUID();
    try {
      if (account) await account.name(key, input.value);
      else nameSpace(localStorage, key, input.value);
    } catch (err) {
      error.textContent = err.message;
      return;
    }
    dialog.close();
    if (editing) refresh();
    else location.assign(spaceUrl(location.href, key));
  };
  button.onclick = () => {
    reset();
    refresh();
    dialog.showModal();
  };
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith(prefix)) refresh();
  });
  refresh();
}

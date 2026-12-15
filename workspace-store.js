import { account } from './connection.js';
import { storageKey, decodeWorkspace, emptyWorkspace } from './storage.js';

export function browserStore(storage) {
  return {
    read(space) {
      const raw = storage.getItem(storageKey(space));
      return { raw, revision: raw };
    },
    write(space, raw, revision) {
      const key = storageKey(space);
      if (storage.getItem(key) !== revision) throw new Error('conflict');
      storage.setItem(key, raw);
      return raw;
    },
  };
}

// A backend reads {raw, revision} and returns the new revision on a successful
// conditional write. Either operation may be asynchronous.
export async function openWorkspace(
  space,
  backend,
  onStatus,
  onWriting = () => {},
) {
  const record = await backend.read(space);
  let initial;
  try {
    initial =
      record.raw === null ? emptyWorkspace() : decodeWorkspace(record.raw);
  } catch {
    throw Object.assign(new Error('invalid'), { raw: record.raw });
  }
  let revision = record.revision;
  let latest = record.raw;
  let writing = false;
  let dirty = false;

  async function flush() {
    if (writing || !dirty) return;
    writing = true;
    onWriting();
    try {
      while (dirty) {
        const snapshot = latest;
        revision = await backend.write(space, snapshot, revision);
        dirty = latest !== snapshot;
      }
      onStatus(null);
    } catch (error) {
      onStatus(error, latest);
    } finally {
      writing = false;
    }
  }
  return {
    initial,
    commit(data) {
      const raw = JSON.stringify(data);
      if (raw === latest && !dirty) return;
      latest = raw;
      dirty = true;
      return flush();
    },
    retry: flush,
    get pending() {
      return dirty;
    },
  };
}

function download(raw) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([raw], { type: 'application/json' }),
  );
  link.download = 'ED-Hub-kopija.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function connectWorkspace(space) {
  const warning = document.createElement('div');
  warning.id = 'storageWarning';
  warning.setAttribute('role', 'alert');
  warning.hidden = true;
  document.body.prepend(warning);
  function action(label, run) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = run;
    warning.append(button);
  }
  function setState(text, state) {
    const label = document.querySelector('#saveState');
    if (!label) return;
    label.dataset.state = state;
    label.querySelector('span').textContent = text;
  }
  function status(error, raw) {
    if (error) setState('Neišsaugota', 'error');
    else setState('Išsaugota', 'saved');
    warning.hidden = !error;
    warning.replaceChildren();
    if (!error) return;
    warning.textContent =
      error.message === 'conflict'
        ? 'Erdvė pakeista kitame skirtuke. Pakeitimai neišsaugoti. Atsisiųskite šio skirtuko kopiją prieš perkraudami.'
        : error.status === 413
          ? 'Erdvė per didelė. Atsisiųskite kopiją ir sumažinkite duomenų kiekį.'
          : error.status === 401
            ? 'Sesija baigėsi. Atsisiųskite kopiją ir prisijunkite iš naujo.'
            : account
              ? 'Nepavyko išsaugoti pakeitimų serveryje. Patikrinkite ryšį ir duomenų dydį.'
              : 'Nepavyko išsaugoti pakeitimų. Patikrinkite laisvą vietą naršyklėje.';
    action('Atsisiųsti kopiją', () => download(raw));
    if (error.message !== 'conflict')
      action('Bandyti dar kartą', () => store.retry());
  }
  let store;
  try {
    store = await openWorkspace(
      space,
      account || browserStore(localStorage),
      status,
      () => setState('Saugoma…', 'pending'),
    );
  } catch (error) {
    document.body.replaceChildren(warning);
    warning.hidden = false;
    warning.textContent =
      'Nepavyko atverti darbo erdvės. Išsaugoti duomenys nepakeisti.';
    if (typeof error.raw === 'string')
      action('Atsisiųsti pradinius duomenis', () => download(error.raw));
    action('Bandyti dar kartą', () => location.reload());
    if (space !== 'main')
      action('Pagrindinė erdvė', () => location.assign(location.pathname));
    throw error;
  }
  if (account) account.pending = () => store.pending;
  window.addEventListener('beforeunload', (event) => {
    if (store.pending) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return store;
}

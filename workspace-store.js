import { historyTracker } from './project-model.js';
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
  let reading = false;
  let transient = false;
  let conflict;
  let uncertain;
  let base = JSON.stringify(initial);

  async function flush() {
    if (writing || !dirty) return;
    writing = true;
    transient = false;
    conflict = null;
    onWriting();
    try {
      while (dirty) {
        const snapshot = latest;
        try {
          revision = await backend.write(space, snapshot, revision);
        } catch (error) {
          if (error.message !== 'conflict') {
            if (retryable(error)) uncertain = snapshot;
            throw error;
          }
          const server = await backend.read(space);
          // A lost response can mean the previous PUT actually succeeded.
          if (server.raw !== snapshot && server.raw !== uncertain) {
            conflict = server;
            error.rename = compareRename(base, latest, server.raw);
            throw error;
          }
          revision = server.revision;
          base = server.raw;
          uncertain = undefined;
          dirty = latest !== server.raw;
          continue;
        }
        uncertain = undefined;
        base = snapshot;
        dirty = latest !== snapshot;
      }
      onStatus(null);
    } catch (error) {
      transient = retryable(error);
      onStatus(error, latest);
    } finally {
      writing = false;
    }
  }

  function adopt(server, apply) {
    const data =
      server.raw === null ? emptyWorkspace() : decodeWorkspace(server.raw);
    apply(data);
    revision = server.revision;
    latest = server.raw;
    base = JSON.stringify(data);
    dirty = transient = false;
    conflict = uncertain = undefined;
    onStatus(null);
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
    // Snapshot the normalized state after the UI has applied its defaults.
    captureInitial() {
      if (!dirty && revision === record.revision)
        base = JSON.stringify(initial);
    },
    async sync(canApply, apply) {
      if (dirty) {
        if (transient) await flush();
        return;
      }
      if (reading || writing || !canApply()) return;
      reading = true;
      const before = revision;
      try {
        if (backend.version && (await backend.version(space)) === before)
          return true;
        const server = await backend.read(space);
        // An editor or a new save may have started while the GET was in flight.
        if (
          before === revision &&
          !dirty &&
          !writing &&
          canApply() &&
          server.revision !== before
        )
          adopt(server, apply);
      } finally {
        reading = false;
      }
    },
    resolve(apply, keepTitle) {
      if (!conflict || writing) return;
      const rename = keepTitle && compareRename(base, latest, conflict.raw);
      if (keepTitle && !rename) return;
      const server = conflict;
      if (!keepTitle) return adopt(server, apply);
      // Reapply only this title on top of the reviewed server revision.
      const data = decodeWorkspace(server.raw);
      const log = historyTracker(data);
      data.tasks.find((task) => task.id === rename.id).title = rename.local;
      log.track(data);
      apply(data);
      revision = server.revision;
      base = server.raw;
      uncertain = undefined;
      return this.commit(data);
    },
    get pending() {
      return dirty;
    },
  };
}

function retryable(error) {
  return (
    error.message !== 'conflict' &&
    (!error.status ||
      error.status >= 500 ||
      error.status === 408 ||
      error.status === 429)
  );
}

// Offer a scoped resolution only when the sole local edit is one task title.
function compareRename(base, latest, remote) {
  const local = JSON.parse(latest);
  const old = JSON.parse(base);
  const server = JSON.parse(remote);
  if (!Array.isArray(local?.tasks) || !Array.isArray(server?.tasks)) return;
  const i = local.tasks.findIndex((t, i) => t?.title !== old.tasks?.[i]?.title);
  const task = local.tasks[i];
  if (
    !task?.id ||
    !old.tasks?.[i] ||
    !task.title ||
    local.tasks.filter((t) => t?.id === task.id).length !== 1
  )
    return;
  const matches = server.tasks.filter((t) => t?.id === task.id);
  if (matches.length !== 1 || !matches[0].title) return;
  const result = { id: task.id, local: task.title, remote: matches[0].title };
  if (
    local.projects &&
    task.history?.length === 1 + (old.tasks[i].history?.length || 0) &&
    task.history[0].text ===
      'Darbas · ' + old.tasks[i].title + ' → ' + task.title &&
    JSON.stringify(task.history.slice(1)) ===
      JSON.stringify(old.tasks[i].history || [])
  ) {
    if (old.tasks[i].history) task.history = old.tasks[i].history;
    else delete task.history;
  }
  task.title = old.tasks[i].title;
  if (JSON.stringify(local) === base) return result;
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
        ? account
          ? 'Kitas įrenginys pakeitė erdvę. Šio lango pakeitimai neišsaugoti.'
          : 'Erdvė pakeista kitame skirtuke. Pakeitimai neišsaugoti. Atsisiųskite šio skirtuko kopiją prieš perkraudami.'
        : error.status === 413
          ? 'Erdvė per didelė. Atsisiųskite kopiją ir sumažinkite duomenų kiekį.'
          : error.status === 401
            ? 'Sesija baigėsi. Atsisiųskite kopiją ir prisijunkite iš naujo.'
            : account
              ? retryable(error)
                ? 'Nepavyko išsaugoti. Palikite langą atvertą. Įrašymą kartosime automatiškai.'
                : 'Nepavyko išsaugoti pakeitimų serveryje. Patikrinkite prisijungimą.'
              : 'Nepavyko išsaugoti pakeitimų. Patikrinkite laisvą vietą naršyklėje.';
    if (account && error.message === 'conflict') {
      if (error.rename) {
        warning.textContent +=
          ' Serveryje „' +
          error.rename.remote +
          '“. Šiame lange „' +
          error.rename.local +
          '“.';
        action('Naudoti mano pavadinimą', () => resolve(true));
      }
      action('Atverti serverio kopiją', () => resolve(false));
    }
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
  let applyRemote;
  let safe;
  function resolve(keepTitle) {
    if (!safe()) {
      alert('Pirmiausia užbaikite redagavimą.');
      return;
    }
    if (
      confirm(
        keepTitle
          ? 'Pakeisti serveryje esantį šio darbo pavadinimą jūsų pavadinimu?'
          : 'Atmesti visus šiame lange neišsaugotus pakeitimus ir atverti serverio kopiją?',
      )
    )
      store.resolve(applyRemote, keepTitle);
  }
  if (account) {
    account.pending = () => store.pending;
    store.watch = (canApply, apply) => {
      store.captureInitial();
      safe = canApply;
      applyRemote = apply;
      let disconnected = false;
      async function sync() {
        if (document.hidden && !store.pending) return;
        try {
          const current = await store.sync(canApply, apply);
          if (
            current &&
            !store.pending &&
            disconnected &&
            canApply() &&
            document.querySelector('#saveState')?.dataset.state === 'offline'
          ) {
            setState('Prisijungta', 'saved');
            disconnected = false;
          }
        } catch {
          if (!store.pending) {
            disconnected = true;
            setState('Nepavyko atnaujinti', 'offline');
          }
        }
      }
      window.addEventListener('online', sync);
      window.addEventListener('focus', sync);
      document.addEventListener('visibilitychange', sync);
      window.setInterval(sync, 10000);
    };
  }
  window.addEventListener('beforeunload', (event) => {
    if (store.pending) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return store;
}

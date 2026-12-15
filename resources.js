import { stageOf, stages, nextDue } from './planner.js';
import { I } from './icons.js';

export function workload(tasks, today) {
  const counts = { todo: 0, doing: 0, done: 0 };
  const days = new Map();
  let day = today;
  for (let i = 0; i < 7; i++) {
    days.set(day, 0);
    day = nextDue(day, 'daily');
  }
  for (const task of tasks) {
    counts[stageOf(task)]++;
    if (!task.done && days.has(task.due))
      days.set(task.due, days.get(task.due) + 1);
  }
  return { counts, days };
}

function node(parent, tag, text) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

export function drawReport(root, tasks, today, openDay) {
  const { counts, days } = workload(tasks, today);
  root.innerHTML = `
    <section><h2>${I.chart} Darbų eiga</h2>
      <div class="completion"></div><div class="splitBar"></div><div class="legend"></div>
      <a href="#kanban">Atverti darbų lentą →</a>
    </section>
    <section><h2>${I.calendar} Artimiausios 7 dienos</h2>
      <small>Aktyvūs darbai pagal terminą</small><div class="weekBars"></div>
    </section>`;
  const total = tasks.length;
  const summary = root.querySelector('.completion');
  node(
    summary,
    'strong',
    total ? Math.round((counts.done / total) * 100) + ' %' : '—',
  );
  node(
    summary,
    'small',
    total
      ? `Atlikta ${counts.done} iš ${total}`
      : 'Šioje erdvėje darbų dar nėra',
  );
  const bar = root.querySelector('.splitBar');
  for (const [key, name] of Object.entries(stages)) {
    const segment = node(bar, 'span');
    segment.className = key;
    segment.style.width = (total ? (100 * counts[key]) / total : 0) + '%';
    const row = node(root.querySelector('.legend'), 'div');
    node(row, 'span').className = key;
    node(row, 'span', name);
    node(row, 'b', counts[key]);
  }
  const max = Math.max(1, ...days.values());
  const formatter = new Intl.DateTimeFormat('lt-LT', {
    weekday: 'short',
    timeZone: 'UTC',
  });
  for (const [day, count] of days) {
    const button = node(root.querySelector('.weekBars'), 'button');
    button.setAttribute('aria-label', day + ' · aktyvių darbų ' + count);
    node(button, 'b', count);
    const track = node(button, 'span');
    node(track, 'span').style.height = (100 * count) / max + '%';
    node(button, 'small', formatter.format(new Date(day + 'T00:00:00Z')));
    node(button, 'span', day.slice(8));
    button.onclick = () => openDay(day);
  }
}

export function parseSystems(input, existing) {
  const known = new Set(existing.map(({ url }) => url.href));
  const rows = [];
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const fields = line.split('\t').map((s) => s.trim());
    const [title, raw] = fields;
    let url;
    try {
      url = new URL(raw);
    } catch {
      /* Return an inline validation error below. */
    }
    let error = '';
    if (fields.length !== 2 || !title || title.length > 100)
      error = 'Patikrinkite abu stulpelius';
    else if (
      !url ||
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password
    )
      error = 'Netinkamas adresas';
    else if (known.has(url.href)) error = 'Pasikartojantis adresas';
    else known.add(url.href);
    rows.push({ title, url: url?.href, error });
  }
  return rows;
}

export function setupImport(root, links, add) {
  const dialog = node(root, 'dialog');
  dialog.className = 'resourceDialog';
  dialog.setAttribute('aria-labelledby', 'batchTitle');
  dialog.innerHTML = `<h2 id="batchTitle">Importuoti sistemas</h2>
  <label>Įklijuokite du stulpelius iš skaičiuoklės
    <small>Pirmas – pavadinimas, antras – adresas. Kopijuokite be antraščių.</small>
    <textarea rows="5" maxlength="60000" placeholder="Dokumentai&#9;https://example.org"></textarea>
  </label><div class="preview"></div><small role="status"></small>
  <footer><button>Atšaukti</button><button>Importuoti</button></footer>`;
  const [cancel, apply] = dialog.querySelectorAll('button');
  const input = dialog.querySelector('textarea');
  let accepted = [];
  input.oninput = () => {
    const rows = parseSystems(input.value, links());
    accepted = rows.filter((row) => !row.error);
    const preview = dialog.querySelector('.preview');
    preview.replaceChildren();
    for (const row of rows) {
      const line = node(preview, 'div');
      node(line, 'b', row.title);
      const note = node(line, 'small', row.error || row.url);
      if (row.error) note.className = 'late';
    }
    dialog.querySelector('[role=status]').textContent =
      `Bus pridėta ${accepted.length}, praleista ${rows.length - accepted.length}`;
    apply.disabled = !accepted.length;
  };
  cancel.onclick = () => dialog.close();
  apply.onclick = () => {
    add(accepted);
    dialog.close();
  };
  root.querySelector('#importSystems').onclick = () => {
    input.value = '';
    input.oninput();
    dialog.showModal();
  };
}

export function setupLibrary(root, read, save, uid) {
  const editor = node(root, 'dialog');
  editor.className = 'resourceDialog';
  editor.setAttribute('aria-labelledby', 'articleHeading');
  editor.innerHTML = `<form>
    <h2 id="articleHeading">Žinių bazės įrašas</h2>
    <label>Pavadinimas<input name="heading" required maxlength="120"></label>
    <label>Turinys<textarea name="body" required rows="7" maxlength="20000"></textarea></label>
    <label>Susieta sistema<select name="system"></select></label>
    <footer><button type="button">Atšaukti</button><button>Išsaugoti</button></footer>
    </form>`;
  const form = editor.querySelector('form');
  const { heading, body, system } = form.elements;
  editor.querySelector('button').onclick = () => editor.close();
  const filter = root.querySelector('#libraryFilter');
  let links = [];
  function edit(entry) {
    heading.value = entry?.title || '';
    body.value = entry?.text || '';
    system.replaceChildren(new Option('Nesusieta', ''));
    for (const { item, url } of links) {
      if (item.id) system.add(new Option(item.title || url.hostname, item.id));
    }
    system.value = entry?.systemId ?? filter.value;
    if (system.selectedIndex < 0) system.selectedIndex = 0;
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!heading.value.trim() || !body.value.trim()) {
        alert('Įrašykite pavadinimą ir turinį.');
        return;
      }
      const data = {
        title: heading.value.trim(),
        text: body.value.trim(),
        systemId: system.value,
      };
      if (entry) Object.assign(entry, data);
      else {
        if (!Array.isArray(read().articles)) read().articles = [];
        read().articles.unshift({ id: uid(), ...data });
      }
      editor.close();
      filter.value = data.systemId;
      save();
    };
    editor.showModal();
  }
  root.querySelector('#addArticle').onclick = () => edit();
  return function drawLibrary(
    catalog,
    matches,
    searching,
    selected = filter.value,
  ) {
    links = catalog;
    filter.hidden = searching || !links.length;
    filter.replaceChildren(new Option('Visos sistemos', ''));
    const byId = new Map();
    for (const link of links) {
      if (!link.item.id) continue;
      byId.set(link.item.id, link);
      filter.add(
        new Option(link.item.title || link.url.hostname, link.item.id),
      );
    }
    filter.value = byId.has(selected) ? selected : '';
    const list = root.querySelector('#articles');
    list.replaceChildren();
    const articles = Array.isArray(read().articles) ? read().articles : [];
    for (const entry of articles) {
      if (!entry || typeof entry.text !== 'string') continue;
      if (!searching && filter.value && entry.systemId !== filter.value)
        continue;
      const link = byId.get(entry.systemId);
      if (!matches([entry.title, entry.text, link?.item.title].join(' ')))
        continue;
      const detail = node(list, 'details');
      const summary = node(detail, 'summary', entry.title);
      if (link) node(summary, 'small', link.item.title || link.url.hostname);
      node(detail, 'div', entry.text).className = 'articleText';
      const footer = node(detail, 'footer');
      if (link) {
        const a = node(footer, 'a', 'Atverti sistemą');
        a.insertAdjacentHTML('beforeend', I.arrowUpRight);
        a.href = link.url.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      node(footer, 'button', 'Redaguoti').onclick = () => edit(entry);
      node(footer, 'button', 'Pašalinti').onclick = () => {
        if (!confirm('Pašalinti įrašą „' + entry.title + '“?')) return;
        read().articles = articles.filter((a) => a !== entry);
        save();
      };
    }
    if (!list.children.length)
      node(
        list,
        'p',
        searching || filter.value
          ? 'Įrašų nerasta.'
          : 'Čia galite išsaugoti instrukcijas, procedūras ir atsakymus į dažnus klausimus.',
      );
  };
}

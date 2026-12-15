import { stageOf, stages, nextDue } from './planner.js';
import { states } from './project-model.js';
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
    const key = stageOf(task);
    counts[key] = (counts[key] ?? 0) + 1;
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

    </section>
    <section><h2>${I.calendar} Artimiausios 7 dienos</h2>
      <small class="late">Vėluoja · ${tasks.filter((t) => !t.done && t.due < today).length}</small><div class="weekBars"></div>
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
  for (const [key, name] of Object.entries(
    counts.blocked || counts.idea ? states : stages,
  )) {
    const segment = node(bar, 'span');
    segment.className = key;
    segment.style.width =
      (total ? (100 * (counts[key] || 0)) / total : 0) + '%';
    const row = node(root.querySelector('.legend'), 'div');
    node(row, 'span').className = key;
    node(row, 'span', name);
    node(row, 'b', counts[key] || 0);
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
    node(
      button,
      'small',
      formatter.format(new Date(day + 'T00:00:00Z')) + ' ' + day.slice(8),
    );
    if (day === today) {
      button.setAttribute('aria-current', 'date');
      node(button, 'small', 'Šiandien');
    }
    button.onclick = () => openDay(day);
  }
}

// Removing a shortcut must leave its tasks and articles available without a stale link.
export function detachSystems(workspace, removed) {
  const ids = new Set(removed.map((item) => item.id).filter(Boolean));
  for (const group of workspace.groups) {
    for (const item of group.items || []) ids.delete(item.id);
  }
  for (const entry of [
    ...(workspace.tasks || []),
    ...(workspace.articles || []),
    ...(workspace.projects || []),
  ]) {
    if (ids.has(entry?.systemId)) delete entry.systemId;
  }
}

export function systemAddress(raw, known) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { error: 'Netinkamas adresas' };
  }
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    return { error: 'Netinkamas adresas' };
  return {
    url: url.href,
    error: known.has(url.href) ? 'Pasikartojantis adresas' : '',
  };
}

export function parseSystems(input, existing) {
  const known = new Set(existing.map(({ url }) => url.href));
  const rows = [];
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const fields = line.split('\t').map((s) => s.trim());
    const [title, raw] = fields;
    const row = { title, ...systemAddress(raw, known) };
    if (fields.length !== 2 || !title || title.length > 100)
      row.error = 'Patikrinkite abu stulpelius';
    if (!row.error) known.add(row.url);
    rows.push(row);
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
  let current;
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
      if (entry) {
        Object.assign(entry, data);
        current = entry;
      } else {
        if (!Array.isArray(read().articles)) read().articles = [];
        current = { id: uid(), ...data };
        read().articles.unshift(current);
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
    reading = false,
    requested,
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
    const index = reading ? node(list, 'div') : null;
    if (index) index.className = 'articleIndex';
    const reader = reading ? node(list, 'article') : null;
    let first, chosen;
    if (requested) current = requested;
    for (const entry of articles) {
      if (!entry || typeof entry.text !== 'string') continue;
      if (!searching && filter.value && entry.systemId !== filter.value)
        continue;
      const link = byId.get(entry.systemId);
      if (!matches([entry.title, entry.text, link?.item.title].join(' ')))
        continue;
      if (reading) {
        const button = node(index, 'button', entry.title);
        if (index.children.length % 2 === 0) button.dataset.color = 'violet';
        if (link) node(button, 'small', link.item.title || link.url.hostname);
        button.onclick = () => {
          current = entry;
          index
            .querySelector('[aria-pressed]')
            ?.removeAttribute('aria-pressed');
          button.setAttribute('aria-pressed', 'true');
          reader.replaceChildren();
          node(reader, 'h2', entry.title);
          content(reader, entry, link);
        };
        first ??= button;
        if (entry === current) chosen = button;
      } else {
        const detail = node(list, 'details');
        const summary = node(detail, 'summary', entry.title);
        if (link) node(summary, 'small', link.item.title || link.url.hostname);
        content(detail, entry, link);
      }
    }
    if (reading) {
      if (first) (chosen || first).click();
      else list.replaceChildren();
    }
    function content(detail, entry, link) {
      const body = node(detail, 'div');
      body.className = 'articleText';
      for (const [i, line] of entry.text.split('\n').entries()) {
        if (i) body.append('\n');
        const prefix = line.match(/^\d+[.)]\s+/)?.[0] || '';
        if (prefix) node(body, 'b', prefix);
        body.append(line.slice(prefix.length));
      }
      const footer = node(detail, 'footer');
      if (link) {
        const a = node(
          footer,
          'a',
          'Atverti ' + (link.item.title || link.url.hostname),
        );
        a.insertAdjacentHTML('beforeend', I.arrowUpRight);
        a.href = link.url.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      node(footer, 'button', 'Redaguoti').onclick = () => edit(entry);
      node(footer, 'button', 'Pašalinti').onclick = () => {
        if (!confirm('Pašalinti įrašą „' + entry.title + '“?')) return;
        read().articles = articles.filter((a) => a !== entry);
        for (const p of read().projects || [])
          if (p.articleId === entry.id) delete p.articleId;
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

export function systemShortcut(parent, link) {
  if (!link) return;
  const a = node(parent, 'a', link.item.title || link.url.hostname);
  a.className = 'systemChip';
  a.href = link.url.href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

export function setupDirectory(root) {
  const map = root.querySelector('#systemMap');
  const panel = map.querySelector('#connections');
  const canvas = map.querySelector('canvas');
  let active;
  function paint() {
    if (!active || !canvas.clientWidth) return;
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 4096 / box.height);
    canvas.width = box.width * scale;
    canvas.height = box.height * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const midpoint = (el) => {
      const b = el.getBoundingClientRect();
      return b.top + b.height / 2 - box.top;
    };
    const start = midpoint(active);
    const w = box.width;
    ctx.strokeStyle = getComputedStyle(root).getPropertyValue('--teal').trim();
    ctx.lineWidth = 5;
    const branches = panel.querySelectorAll('section');
    const target = (section) =>
      midpoint(section.querySelector('button,p') || section);
    const fork = (target(branches[0]) + target(branches[1])) / 2;
    for (const branch of branches) {
      const end = target(branch);
      ctx.beginPath();
      ctx.moveTo(0, start);

      const tip = Math.max(0, w - 32);
      ctx.lineTo(tip * 0.26, start);
      ctx.quadraticCurveTo(tip * 0.32, start, tip * 0.36, (start + fork) / 2);
      ctx.lineTo(tip * 0.48, fork);
      ctx.lineTo(tip * 0.78, end * 0.9 + fork * 0.1);
      ctx.quadraticCurveTo(tip * 0.82, end, tip * 0.88, end);
      ctx.lineTo(w - 28, end);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w - 15, end, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const observer = new ResizeObserver(paint);
  observer.observe(map);
  observer.observe(panel);
  function clear() {
    active = null;
    panel.replaceChildren();
    canvas.hidden = panel.hidden = true;
  }
  function show(row, link, tasks, articles, edit, open, today) {
    clear();
    active = row;
    const id = link.item.id;
    const related = (entry) => id && entry?.systemId === id;
    const jobs = tasks
      .filter(related)
      .sort(
        (a, b) =>
          Number(!!a.done) - Number(!!b.done) || a.due.localeCompare(b.due),
      );
    const notes = Array.isArray(articles) ? articles.filter(related) : [];
    panel.hidden = canvas.hidden = false;
    const launch = systemShortcut(panel, link);
    launch.textContent = 'Atverti ' + launch.textContent;
    function branch(name, entries, onClick) {
      const section = node(panel, 'section');
      node(section, 'small', name);
      if (!entries.length) node(section, 'p', 'Susietų įrašų nėra');
      const more =
        entries.length > 1 ? document.createElement('details') : null;
      if (more) {
        const summary = node(more, 'summary');
        const update = () => {
          summary.textContent = more.open
            ? 'Rodyti mažiau'
            : 'Rodyti daugiau · ' + (entries.length - 1);
        };
        more.ontoggle = update;
        update();
      }
      for (const [i, entry] of entries.entries()) {
        const button = node(i ? more : section, 'button', entry.title);
        button.onclick = () => onClick(entry);
        if (entry.due) {
          const late = !entry.done && entry.due < today;
          const status = node(
            button,
            'small',
            entry.done ? 'Atlikta' : (late ? 'Vėluoja · ' : '') + entry.due,
          );
          if (late) status.className = 'late';
        }
      }
      if (more) section.append(more);
    }
    branch('Susieti darbai', jobs, edit);
    branch('Žinių bazė', notes, (entry) => open(id, entry));
    requestAnimationFrame(paint);
  }
  return { show, clear };
}

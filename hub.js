import { setupProjects } from './projects.js';
import { href, states } from './project-model.js';
import { setupRoutes } from './routes.js';
import { account } from './connection.js';
import { setupOverview } from './overview.js';
import {
  drawReport,
  setupImport,
  systemAddress,
  setupLibrary,
  setupDirectory,
  systemShortcut,
} from './resources.js';
import { periods, transition, stageOf, nextDue } from './planner.js';
import { renderMonth, renderLanes, downloadCalendar } from './planner-ui.js';
import { setupSpaces } from './workspaces.js';
import { I } from './icons.js';
import { getActiveTheme } from './theme-utils.js';

export const brandControls = `<a class="brand" href="#routes"><svg width="36" height="40" viewBox="0 0 36 40" aria-hidden="true">
      <path fill="#007776" d="M0 26 18 14 36 26 18 38Z"/>
      <path fill="#40ada6" opacity=".85" d="M0 19 18 7 36 19 18 31Z"/>
      <path fill="#91dcd3" opacity=".85" d="M0 12 18 0 36 12 18 24Z"/></svg>ED Hub</a>
    <button id="spacePicker" aria-haspopup="dialog" title="Darbo erdvės">${I.folder}<span></span>${I.arrowDown}</button>`;
export const searchIcon = `<svg class="icon" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>`;

const views = new Map([
  ['portfelis', ['Projektų portfelis', I.folder]],
  ['kanban', ['Darbų lenta', I.table]],
  ['calendar', ['Kalendorius', I.calendar]],
  ['vadovas', ['Vadovo apžvalga', I.chart]],
  ['routes', ['Maršrutai', I.map]],
  ['overview', ['Apžvalga', I.home]],
  ['tasks', ['Darbai', I.clipboard]],
  ['systems', ['Sistemos', I.globe]],
  ['library', ['Žinių bazė', I.book]],
  ['analytics', ['Analitika', I.chart]],
  ['board', ['Skydelis', I.table]],
]);

function localDay(date = new Date()) {
  return new Date(date - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function catalog(groups) {
  return groups.flatMap((group) =>
    (group.items || []).flatMap((item) => {
      try {
        const url = new URL(item.url);
        if (!['https:', 'http:'].includes(url.protocol)) return [];
        return [{ item, group, url }];
      } catch {
        return [];
      }
    }),
  );
}

export function startHub({ space, read, commit, showBoard, toggleTheme, uid }) {
  const root = document.querySelector('#hub');
  const repeatOptions = Object.entries(periods)
    .map(([v, name]) => `<option value="${v}">${name}</option>`)
    .join('');
  root.innerHTML = `
  <dialog id="sectionsMenu" aria-label="Meniu"><h2>Meniu</h2>
  <a href="#portfelis">${I.folder}Projektų portfelis</a><a href="#vadovas">${I.chart}Vadovo apžvalga</a><a href="#overview">${I.home}Apžvalga</a><a href="#board">${I.table}Skydelis</a>
  <a href="#calendar">${I.calendar}Kalendorius</a><a href="#kanban">${I.clipboard}Lenta</a>
  <a href="#routes">Maršrutai</a><a href="#tasks">Darbai</a><a href="#systems">Sistemos</a><a href="#library">Žinių bazė</a><a href="#analytics">Analitika</a><form method="dialog"><button>Uždaryti</button></form></dialog>
  <div class="workspace">
    <div class="bar">
      ${brandControls}
      <div id="saveState" role="status"><strong></strong><span>Atverta</span></div>
      <label>${searchIcon}
        <input type="search" aria-label="Ieškoti darbų, sistemų ir žinių" placeholder="Ieškoti darbų, sistemų ir žinių…"><kbd>Ctrl K</kbd></label>
      <button id="alerts" aria-haspopup="dialog"><svg class="icon" viewBox="0 0 24 24"><path d="M5 10a7 7 0 0 1 14 0c0 5 2 6 2 7H3c0-1 2-2 2-7M10 20q2 3 4 0"/></svg><b></b></button>
      <button id="moreViews" aria-label="Meniu" aria-haspopup="dialog">${I.more}</button>
      <button id="mode" aria-label="Keisti temą"></button>
    </div>
    <main>
      <div class="overviewHeading"><h1></h1><button id="planTask" class="primary" hidden>${I.plus} Naujas darbas</button>
      <a href="#kanban" id="openLanes" hidden>${I.arrowUpRight} Atverti darbų lentą</a>
      <button id="customize" aria-haspopup="dialog">${I.pencil} Pritaikyti</button></div><div class="today">${I.calendar}<time></time></div>
      <div class="stats"></div>
      <div id="report" class="panels" hidden></div>
      <div class="panels" id="contentPanels">
        <section id="day">
          <h2>${I.clipboard}<span>Dienos darbai</span><a href="#tasks">Visi darbai →</a></h2>
          <div id="plannerTools">
            <div><a href="#tasks">Sąrašas</a><a href="#kanban">Lenta</a><a href="#calendar">Kalendorius</a></div>
            <div><button id="quick" aria-expanded="false" aria-controls="newTask" aria-label="Greitas įvedimas" title="Greitas įvedimas">${I.plus}<span>Greitas įvedimas</span></button><button id="ics" aria-label="Eksportuoti .ics" title="Eksportuoti visus aktyvius darbus kaip visos dienos įvykius">${I.calendar}<span>Eksportuoti </span>.ics</button></div>
          </div>
          <div id="planner"></div>
          <div id="statusFilters" hidden></div><div id="agenda"><h3 hidden></h3><div id="tasksList"></div></div>
          <form id="newTask">
            <input required maxlength="160" aria-label="Naujas darbas" placeholder="Įrašykite naują darbą…">
            <input type="date" required aria-label="Terminas">
            <select aria-label="Kartojimas" name="period">${repeatOptions}</select>
            <button aria-label="Pridėti darbą">${I.plus}</button>
          </form>
          <small id="plannerMessage" role="status"></small>
        </section>
        <section id="directory">
          <h2>${I.globe} Sistemos <a href="#systems">Visos sistemos →</a></h2>
          <button id="importSystems">${I.table} Importuoti iš skaičiuoklės</button>
          <div id="systemMap"><div id="linksList"></div><div id="connections" hidden></div></div>
          <button id="addSystem">${I.plus} Pridėti sistemą</button>
        </section>
        <section id="library">
          <h2>${I.book} Žinių bazė</h2>
          <select aria-label="Filtruoti pagal sistemą" id="libraryFilter"></select>
          <div id="articles"></div>
          <button id="addArticle">${I.plus} Naujas įrašas</button>
        </section>
      </div>
    </main>
  </div>
  <dialog aria-labelledby="newTitle">
    <form id="newSystem">
      <h2 id="newTitle">Nauja sistema</h2>
      <label>Pavadinimas<input name="title" maxlength="100" required></label>
      <label>Adresas<input name="url" type="url" placeholder="https://" required></label>
      <div><button type="button">Atšaukti</button><button>Išsaugoti</button></div>
    </form>
  </dialog>
  <dialog id="taskEditor" aria-labelledby="editTaskHeading">
    <form>
      <h2 id="editTaskHeading">Redaguoti darbą</h2>
      <label>Pavadinimas<input name="taskName" maxlength="160" required pattern=".*\\S.*"></label>
      <label>Terminas<input name="due" type="date" required></label>
      <label>Kartojimas<select name="period">${repeatOptions}</select></label>
      <label>Sistema<select name="system"></select></label>
      <label id="projectSelect">Projektas<select name="project"></select></label><a class="projectLink" id="openTask">Atverti darbo kortelę →</a>
      <small id="repeatHelp"></small>
      <div><button type="button">Atšaukti</button><button>Išsaugoti</button></div>
    </form>
  </dialog>
  <nav aria-label="Pagrindinės skiltys">${['portfelis', 'tasks', 'kanban', 'calendar', 'vadovas'].map((key) => '<a href="#' + key + '">' + views.get(key)[1] + views.get(key)[0] + '</a>').join('')}</nav>`;
  const $ = (sel) => root.querySelector(sel);
  const search = $('input[type=search]');
  const boardSearch = document.querySelector('.page-header .search');
  const menu = $('#sectionsMenu');
  $('#moreViews').onclick = () => menu.showModal();
  menu.querySelectorAll('a').forEach((a) => (a.onclick = () => menu.close()));
  $('#planTask').onclick = () => editTask();
  const quick = $('#quick');
  const quickForm = $('#newTask');
  quick.onclick = () => {
    quickForm.hidden = !quickForm.hidden;
    quick.setAttribute('aria-expanded', String(!quickForm.hidden));
    if (!quickForm.hidden) quickForm.querySelector('input').focus();
  };
  const map = setupDirectory(root);
  let selectedItem;
  let requestedEntry;
  const date = $('input[type=date]');
  const dialog = $('#newSystem').closest('dialog');
  const editor = $('#taskEditor');
  const editForm = editor.querySelector('form');
  editor.querySelector('button').onclick = () => editor.close();
  function editTask(existing) {
    const task = existing || {
      id: uid(),
      title: '',
      due: layout === 'calendar' ? selected : localDay(),
      period: 'none',
      done: false,
    };
    $('#editTaskHeading').textContent = existing
      ? 'Redaguoti darbą'
      : 'Naujas darbas';
    const project = editForm.elements.project;
    project.replaceChildren(new Option('Be projekto', ''));
    for (const p of read().projects || [])
      project.add(new Option(p.title, p.id));
    project.value = task.projectId || '';
    $('#projectSelect').hidden = !read().projects?.length;
    const link = $('#openTask');
    link.hidden = !existing?.id || !read().projects;
    link.href = href('darbas', task.id);
    link.onclick = () => editor.close();
    const system = editForm.elements.system;
    system.replaceChildren(new Option('Be sistemos', ''));
    // Assign missing legacy IDs only when the user confirms the link.
    const options = new Map();
    for (const { item, url } of catalog(read().groups)) {
      const id = item.id || uid();
      options.set(String(id), item);
      system.add(new Option(item.title || url.hostname, id));
    }
    system.value = task.systemId || '';
    if (system.selectedIndex < 0) system.selectedIndex = 0;
    const { taskName, due, period } = editForm.elements;
    taskName.value = task.title;
    due.value = task.due;
    period.value = task.period || 'none';
    period.disabled = !!task.nextId || !!task.done;
    $('#repeatHelp').textContent = task.nextId
      ? 'Kitas darbas jau sukurtas. Kartojimą keiskite būsimame darbe.'
      : task.done
        ? 'Norėdami nustatyti kartojimą, grąžinkite darbą į aktyvius.'
        : 'Pažymėjus darbą atliktu, sukuriamas kitas kartojamos užduoties terminas.';
    editForm.onsubmit = (event) => {
      event.preventDefault();
      if (!taskName.value.trim()) return;
      task.title = taskName.value.trim();
      if (project.value) task.projectId = project.value;
      else delete task.projectId;
      if (system.value) {
        const selectedSystem = options.get(system.value);
        if (!selectedSystem.id) selectedSystem.id = system.value;
        task.systemId = selectedSystem.id;
      } else delete task.systemId;
      if (!existing) {
        if (!Array.isArray(read().tasks)) read().tasks = [];
        read().tasks.push(task);
      }
      if (task.due !== due.value || task.period !== period.value)
        delete task.anchor;
      task.due = due.value;
      if (!period.disabled) task.period = period.value;
      if (layout === 'calendar') selectDay(task.due);
      editor.close();
      if (view === 'overview' && task.due > localDay()) location.hash = 'tasks';
      save(task);
    };
    editor.showModal();
  }
  $('#saveState strong').textContent = account?.sites
    ? 'Sites · D1'
    : account
      ? 'SQLite · ' + account.login
      : 'Naršyklė';
  setupSpaces(root, space, read);
  const drawLibrary = setupLibrary(
    root,
    read,
    () => {
      search.value = '';
      if (view !== 'library') location.hash = 'library';
      save();
    },
    uid,
  );
  $('#libraryFilter').onchange = draw;
  setupImport(root, () => catalog(read().groups), addSystems);
  date.value = localDay();
  let view;
  let requestedSystem;
  let layout = 'tasks',
    statusFilter = '';
  let selected = localDay();
  function selectDay(day) {
    selected = day;
    date.value = day;
    if (location.hash === '#calendar')
      history.replaceState({ ...history.state, edDay: day }, '');
  }
  const updateOverview = setupOverview(root, read, save, (day) => {
    selectDay(day);
    if (location.hash === '#calendar') route();
    else location.hash = 'calendar';
  });
  function move(task, status) {
    const next = transition(read().tasks, task, status, uid);
    save();
    if (next)
      $('#plannerMessage').textContent =
        'Kitas darbas suplanuotas ' + next.due + '.';
  }
  $('#ics').onclick = () => downloadCalendar(read().tasks || [], space);
  function element(tag, parent, text) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  }
  function action(row, icon, title, run) {
    const button = element('button', row);
    button.innerHTML = icon;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.onclick = run;
    return button;
  }
  const routes = setupRoutes({
    hub: root,
    read,
    save,
    uid,
    day: localDay,
    edit: editTask,
    toggleTheme,
    searchIcon,
    showSystem: (item) => {
      selectedItem = item;
      location.hash = 'systems';
    },
    calendar: () => {
      selectDay(localDay());
      location.hash = 'calendar';
    },
    library: (entry) => {
      requestedSystem = '';
      requestedEntry = entry;
    },
  });
  const portfolio = setupProjects({
    hub: root,
    read,
    commit,
    uid,
    catalog,
    toggleTheme,
    localDay,
    openSystem: (item) => {
      selectedItem = item;
      location.hash = 'systems';
    },
    openArticle: (entry) => {
      requestedEntry = entry;
      requestedSystem = '';
      location.hash = 'library';
    },
  });
  function boardSummary() {
    const summary = document.getElementById('boardSummary');
    summary.replaceChildren();
    const active = (read().tasks || [])
      .filter((t) => t?.id && !t.done && typeof t.due === 'string')
      .sort((a, b) => a.due.localeCompare(b.due));
    const docs = (read().articles || []).filter((a) => a?.title);
    for (const [heading, items] of [
      ['Artėja terminai', active],
      ['Sprendimai', active.filter((t) => stageOf(t) === 'blocked')],
      ['Dokumentai', docs],
    ]) {
      if (!items.length) continue;
      const section = element('section', summary);
      element('h2', section, heading);
      for (const item of items.slice(0, 3)) {
        const a = element('a', section, item.title);
        if (items === docs) {
          a.href = '#library';
          a.onclick = () => {
            requestedEntry = item;
            requestedSystem = '';
          };
        } else {
          a.href = href('darbas', item.id);
          const due = element('small', a, item.due);
          due.classList.toggle(
            'late',
            item.due < localDay() || stageOf(item) === 'blocked',
          );
        }
      }
    }
  }
  function save(target) {
    commit();
    if (view === 'board') updateOverview(read().tasks || [], localDay(), false);
    else draw(target);
  }
  function draw(target) {
    if (view === 'projects') return portfolio.render();
    const today = localDay();
    $('#plannerMessage').textContent = '';
    const query = search.value.trim().toLocaleLowerCase('lt');
    const matches = (text) =>
      String(text ?? '')
        .toLocaleLowerCase('lt')
        .includes(query);
    const all = Array.isArray(read().tasks)
      ? read().tasks.filter(
          (t) => t && typeof t.title === 'string' && typeof t.due === 'string',
        )
      : [];
    if (view === 'routes') {
      updateOverview(all, today, false);
      routes.update(all, catalog(read().groups), target?.due ? target : null);
      return;
    }
    const section = query ? 'search' : view === 'tasks' ? layout : view;
    const allLinks = catalog(read().groups);
    const systemById = new Map(
      allLinks
        .filter((link) => link.item.id)
        .map((link) => [link.item.id, link]),
    );
    const prioritizeOpen = section === 'tasks';
    const tasks = all
      .filter((t) =>
        query
          ? matches(t.title) ||
            matches(systemById.get(t.systemId)?.item.title) ||
            matches(read().projects?.find((p) => p.id === t.projectId)?.title)
          : view === 'tasks' || t.due === today || (!t.done && t.due < today),
      )
      .sort(
        (a, b) =>
          (prioritizeOpen ? Number(!!a.done) - Number(!!b.done) : 0) ||
          a.due.localeCompare(b.due),
      );
    root.dataset.section = section;
    $('#planTask').hidden = !!query || view !== 'tasks';
    $('#openLanes').hidden = section !== 'analytics';
    const articleButton = $('#addArticle');
    if (section === 'library') $('.overviewHeading').append(articleButton);
    else $('#library').append(articleButton);
    const links = allLinks
      .filter(({ group, item }) =>
        matches([group.name, item.title, item.note, item.url].join(' ')),
      )
      .sort((a, b) => Number(!!b.item.pinned) - Number(!!a.item.pinned));
    $('h1').textContent = query
      ? 'Paieškos rezultatai'
      : views.get(view === 'tasks' ? layout : view)[0];
    $('time').textContent = new Date().toLocaleDateString('lt-LT', {
      dateStyle: 'full',
    });
    const stats = $('.stats');
    stats.replaceChildren();
    stats.hidden = !!query || view === 'library' || view === 'systems';
    const reporting = view === 'analytics' && !query;
    $('#report').hidden = !reporting;
    $('#contentPanels').hidden = reporting;
    if (reporting) {
      drawReport(
        $('#report'),
        all,
        today,
        (day) => {
          selectDay(day);
          location.hash = 'calendar';
        },
        read().projects,
      );
    }
    $('#library').hidden = !query && view !== 'library';
    $('#day').hidden = !query && !['tasks', 'overview'].includes(view);
    $('#directory').hidden = !query && !['systems', 'overview'].includes(view);
    updateOverview(all, today, view === 'overview' && !query);
    if (!$('#library').hidden) {
      drawLibrary(
        allLinks,
        matches,
        !!query,
        requestedSystem,
        section === 'library',
        requestedEntry,
      );
      requestedEntry = undefined;
      requestedSystem = undefined;
    }
    $('#importSystems').hidden = view !== 'systems' || !!query;
    const open = all.filter((t) => !t.done);
    for (const [name, count, icon] of [
      ['Aktyvūs darbai', open.length, I.clipboard],
      ['Šiandien', open.filter((t) => t.due === today).length, I.calendar],
      ['Vėluoja', open.filter((t) => t.due < today).length, I.alert],
    ]) {
      const metric = element('div', stats);
      element('i', metric).innerHTML = icon;
      const label = element('span', metric, name);
      element('strong', label, count);
    }
    $('#day h2 span').textContent =
      query || view === 'tasks' ? 'Darbai' : 'Dienos darbai';
    $('#day h2 a').hidden = view === 'tasks' && !query;
    $('#directory h2 a').hidden = view === 'systems' && !query;
    const planning = view === 'tasks' && !query;
    $('#plannerTools').hidden = !planning;
    quickForm.hidden =
      planning && quick.getAttribute('aria-expanded') !== 'true';
    if (planning) $('#plannerTools').after(quickForm);
    else $('#agenda').after(quickForm);
    if ((planning && layout !== 'tasks') || reporting) stats.hidden = true;
    $('#ics').disabled = !open.length;
    for (const a of root.querySelectorAll('#plannerTools a')) {
      if (a.hash === '#' + layout) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    const planner = $('#planner');
    const lanes = planning && layout === 'kanban';
    const month = planning && layout === 'calendar';
    planner.replaceChildren();
    planner.className = lanes ? 'lanes' : '';
    planner.hidden = !lanes && !month;
    if (lanes)
      renderLanes(
        planner,
        tasks,
        today,
        move,
        editTask,
        systemById,
        read().projects,
      );
    if (month)
      renderMonth(planner, tasks, selected, today, (day) => {
        selectDay(day);
        draw();
      });
    const filters = $('#statusFilters');
    filters.hidden = section !== 'tasks';
    filters.replaceChildren();
    if (!filters.hidden) {
      for (const [key, name] of Object.entries({ '': 'Visi', ...states })) {
        const n = key
          ? tasks.filter((t) => stageOf(t) === key).length
          : tasks.length;
        if (!n && key && key !== statusFilter) continue;
        const button = element('button', filters, name + ' · ' + n);
        button.setAttribute('aria-pressed', String(key === statusFilter));
        button.onclick = () => {
          statusFilter = key;
          draw();
          filters
            .querySelector('[aria-pressed=true]')
            ?.focus({ preventScroll: true });
        };
      }
    }
    const visible = month
      ? tasks.filter((t) => t.due === selected)
      : !filters.hidden && statusFilter
        ? tasks.filter((t) => stageOf(t) === statusFilter)
        : tasks;
    const heading = $('#agenda h3');
    heading.hidden = !month;
    if (month) {
      const day = new Date(selected + 'T00:00:00Z');
      heading.textContent = day.toLocaleDateString('lt-LT', {
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      });
      element(
        'small',
        heading,
        day.toLocaleDateString('lt-LT', { weekday: 'long', timeZone: 'UTC' }) +
          ' · Darbų ' +
          visible.length +
          ' · Nebaigta ' +
          visible.filter((t) => !t.done).length,
      );
    }
    const list = $('#tasksList');
    list.hidden = lanes;
    list.replaceChildren();
    if (!visible.length)
      element(
        'p',
        list,
        query
          ? 'Darbų nerasta.'
          : view === 'tasks'
            ? month
              ? 'Šią dieną darbų nėra.'
              : statusFilter
                ? 'Šios būsenos darbų nėra.'
                : 'Darbų dar nėra.'
            : 'Šiandien suplanuotų darbų nėra.',
      );
    let normal = 0;
    for (const task of lanes ? [] : visible) {
      const row = element('div', list);
      const label = element('label', row);
      const box = element('input', label);
      box.type = 'checkbox';
      box.checked = !!task.done;
      box.onchange = () => {
        move(task, box.checked ? 'done' : 'todo');
      };
      const title = element(task.done ? 's' : 'span', label, task.title);
      const overdue = !task.done && task.due < today;
      const due = element(
        'small',
        row,
        overdue
          ? 'Vėluoja · ' + task.due
          : task.due === today
            ? 'Šiandien'
            : task.due,
      );
      if (month) due.textContent = overdue ? 'Vėluoja' : '';
      else if (section === 'tasks' && task.due !== today) {
        const deadline = new Date(task.due + 'T00:00:00Z');
        if (Number.isFinite(deadline.getTime())) {
          due.textContent = deadline.toLocaleDateString('lt-LT', {
            year:
              task.due.slice(0, 4) !== today.slice(0, 4)
                ? 'numeric'
                : undefined,
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC',
          });
          if (overdue) element('span', due, 'Vėluoja');
        }
      }
      if (['blocked', 'idea'].includes(stageOf(task)))
        due.prepend(states[stageOf(task)] + ' · ');
      if (stageOf(task) === 'doing')
        due.prepend(due.textContent ? 'Vykdoma · ' : 'Vykdoma');
      if (periods[task.period] && task.period !== 'none' && !task.nextId)
        due.append((due.textContent ? ' · ' : '') + periods[task.period]);
      const project = read().projects?.find((p) => p.id === task.projectId);
      if (project && !month) {
        const a = element('a', due, ' · ' + project.title);
        a.href = href('darbas', task.id);
        a.className = 'projectLink';
      }
      due.hidden = !due.textContent;
      if (overdue) due.className = 'late';
      if (month && !due.hidden) title.append(due);
      if (planning) {
        row.classList.toggle('overdue', overdue);
        if (!overdue && normal++ % 2) row.dataset.color = 'violet';
        systemShortcut(row, systemById.get(task.systemId));
      }
      action(row, I.pencil, 'Redaguoti darbą ' + task.title, () =>
        editTask(task),
      );
      action(row, I.trash, 'Pašalinti darbą ' + task.title, () => {
        if (confirm('Pašalinti darbą „' + task.title + '“?')) {
          read().tasks = all.filter((t) => t !== task);
          save();
        }
      });
    }
    const directory = $('#linksList');
    const browsing = section === 'systems' && links.length > 0;
    map.clear();
    if (!links.some((link) => link.item === selectedItem))
      selectedItem = links[0]?.item;
    function openArticle(id, entry) {
      requestedSystem = id;
      requestedEntry = entry;
      location.hash = 'library';
    }
    directory.replaceChildren();
    if (!links.length)
      element(
        'p',
        directory,
        query
          ? 'Sistemų nerasta.'
          : 'Pridėkite pirmą nuorodą arba importuokite skydelį.',
      );
    const related = new Set(
      Array.isArray(read().articles)
        ? read().articles.map((a) => a?.systemId)
        : [],
    );
    for (const { item, url } of links.slice(
      0,
      view === 'overview' && !query ? 5 : links.length,
    )) {
      const row = element('div', directory);
      const link = element('a', row);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      element('i', link).innerHTML = I.arrowUpRight;
      const name = element('span', link, item.title || url.hostname);
      element('small', name, url.hostname);
      if (browsing) {
        const select = element('button', row, item.title || url.hostname);
        select.className = 'systemName';
        select.setAttribute('aria-pressed', String(selectedItem === item));
        select.onclick = () => {
          selectedItem = item;
          for (const btn of directory.querySelectorAll('.systemName'))
            btn.setAttribute('aria-pressed', String(btn === select));
          map.show(
            { item, url },
            all,
            read().articles,
            editTask,
            openArticle,
            today,
            read().projects,
          );
        };
        link.replaceChildren();
        link.innerHTML = I.arrowUpRight;
        link.title = 'Atverti · ' + (item.title || url.hostname);
        link.setAttribute('aria-label', link.title);
        row.prepend(select);
        if (item === selectedItem)
          map.show(
            { item, url },
            all,
            read().articles,
            editTask,
            openArticle,
            today,
            read().projects,
          );
      }
      if (!browsing && item.id && related.has(item.id)) {
        action(
          row,
          I.book,
          'Žinių bazė · ' + (item.title || url.hostname),
          () => {
            requestedSystem = item.id;
            if (view === 'library') route();
            else location.hash = 'library';
          },
        );
      }
      const pin = action(
        row,
        I.star,
        (item.pinned ? 'Atsegti ' : 'Prisegti ') + (item.title || url.hostname),
        () => {
          item.pinned = !item.pinned;
          save();
        },
      );
      pin.setAttribute('aria-pressed', String(!!item.pinned));
    }
  }
  $('#newTask').onsubmit = (e) => {
    e.preventDefault();
    const input = $('#newTask input');
    if (!input.value.trim()) return;
    if (!Array.isArray(read().tasks)) read().tasks = [];
    read().tasks.push({
      id: uid(),
      title: input.value.trim(),
      due: date.value,
      period: e.target.elements.period.value,
      done: false,
    });
    input.value = search.value = '';
    if (
      (date.value > localDay() && view === 'overview') ||
      !['tasks', 'overview'].includes(view)
    )
      location.hash = 'tasks';
    e.target.elements.period.value = 'none';
    if (layout === 'calendar') selectDay(date.value);
    else date.value = localDay();
    save();
    input.focus();
  };
  $('#addSystem').onclick = () => dialog.showModal();
  $('#newSystem button').onclick = () => dialog.close();
  $('#newSystem').oninput = (e) => e.target.setCustomValidity('');
  $('#newSystem').onsubmit = (e) => {
    e.preventDefault();
    const { title, url } = e.target.elements;
    if (!title.value.trim()) {
      title.setCustomValidity('Įrašykite pavadinimą.');
      title.reportValidity();
      return;
    }
    const known = new Set(catalog(read().groups).map((link) => link.url.href));
    const row = systemAddress(url.value, known);
    if (row.error) {
      url.setCustomValidity(row.error);
      url.reportValidity();
      return;
    }
    addSystems([{ title: title.value.trim(), url: row.url }]);
    e.target.reset();
    dialog.close();
  };
  function addSystems(items) {
    let group = read().groups.find(
      (g) => g.hubSystems && Array.isArray(g.items),
    );
    if (!group) {
      group = {
        id: uid(),
        name: 'Sistemos',
        hubSystems: true,
        items: [],
        width: 360,
        height: 360,
        wSize: 'md',
        hSize: 'md',
        color: '#007776',
      };
      read().groups.push(group);
    }
    group.items.unshift(
      ...items.map(({ title, url }) => ({
        type: 'link',
        id: uid(),
        title,
        url,
        note: '',
        icon: '',
      })),
    );
    selectedItem = group.items[0];
    search.value = '';
    if (view !== 'systems') location.hash = 'systems';
    save();
  }
  function syncThemeIcon() {
    $('#mode').innerHTML = getActiveTheme() === 'light' ? I.moon : I.sun;
  }
  $('#mode').onclick = () => {
    toggleTheme();
    syncThemeIcon();
    if (view !== 'board') draw();
  };
  function route() {
    const hash = location.hash.slice(1);
    statusFilter = '';
    layout = ['kanban', 'calendar'].includes(hash) ? hash : 'tasks';
    view = layout !== 'tasks' ? 'tasks' : views.has(hash) ? hash : 'routes';
    if (/^(portfelis|vadovas|projektas|darbas)(\/|$)/.test(hash))
      view = 'projects';
    quick.setAttribute('aria-expanded', 'false');
    if (layout === 'calendar') {
      const day = history.state?.edDay;
      selectDay(
        typeof day === 'string' && nextDue(day, 'daily') ? day : selected,
      );
    } else date.value = localDay();
    const board = view === 'board';
    syncThemeIcon();
    if (view !== 'projects') portfolio.activate(false);
    routes.activate(view === 'routes');
    if (view === 'projects') portfolio.activate(true);
    document.body.classList.toggle('board-mode', board);
    menu.close();
    if (board) {
      root.dataset.section = 'board';
      if (boardSearch) $('#alerts').before(boardSearch);
    } else if (boardSearch)
      document.querySelector('.primary-actions').prepend(boardSearch);
    document.body.classList.toggle('hub-active', !board);
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
    search.value = '';
    for (const a of root.querySelectorAll('nav a')) {
      if (a.hash === '#' + (view === 'tasks' ? layout : view))
        a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    if (board) {
      updateOverview(
        (read().tasks || []).filter((t) => t && typeof t.due === 'string'),
        localDay(),
        false,
      );
      showBoard();
      boardSummary();
      return;
    }
    draw();
  }
  let lastDay = localDay();
  function checkDate() {
    const today = localDay();
    if (today === lastDay) return;
    if (date.value === lastDay && layout !== 'calendar') date.value = today;
    lastDay = today;
    if (view !== 'board') draw();
  }
  window.setInterval(checkDate, 60000);
  document.addEventListener('visibilitychange', checkDate);
  search.oninput = draw;
  // Same-hash links do not fire hashchange. Let them exit global search too.
  root.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (
      link &&
      link.hash === location.hash &&
      search.value &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      route();
    }
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('keydown', (e) => {
    if (
      view === 'routes' ||
      view === 'board' ||
      root.hidden ||
      $('dialog[open]')
    )
      return;
    if (
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
      (e.key === '/' && e.target.tagName !== 'INPUT')
    ) {
      e.preventDefault();
      search.focus();
      search.select();
    }
  });
  route();
  return () => {
    if (selectedItem?.id)
      selectedItem = catalog(read().groups).find(
        (link) => link.item.id === selectedItem.id,
      )?.item;
    if (view !== 'board') draw();
    else boardSummary();
  };
}

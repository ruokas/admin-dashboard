import { I } from '../../icons.js';
import { catalog, brandControls, searchIcon } from '../../hub.js';
import { emptyWorkspace, storageKey } from '../../storage.js';
import { currentSpace, setupSpaces } from '../../workspaces.js';
import { connectWorkspace } from '../../workspace-store.js';
import { transition } from '../../planner.js';

const $ = (s) => document.querySelector(s);
const uid = () => crypto.randomUUID();
const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const space = currentSpace();
const url = new URL(location.href);
const classic = url.searchParams.has('classic');
url.hash = '';
url.searchParams.delete('classic');
const home = url.href;
function sample() {
  const data = emptyWorkspace();
  const items = ['OPTAS', 'ESIS', 'Moodle'].map((title) => ({
    id: uid(),
    title,
    url: 'https://demo.invalid/' + title,
    type: 'link',
  }));
  data.groups.push({ name: 'Sistemos', hubSystems: true, id: uid(), items });
  data.tasks = [
    'Patvirtinti grafiką',
    'Parengti suvestinę',
    'Atnaujinti atmintinę',
  ].map((title, i) => ({
    id: uid(),
    title,
    due: day(i ? 0 : -1),
    systemId: items[i].id,
    done: false,
    period: 'none',
  }));
  return data;
}
if (space === 'main' && localStorage.getItem(storageKey(space)) === null)
  localStorage.setItem(storageKey(space), JSON.stringify(sample()));
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
function demo(title) {
  const panel = document.createElement('dialog');
  panel.className = 'demoSystem';
  panel.innerHTML =
    '<h2></h2><p>Bandomasis sistemos atvėrimas. Prie tikros sistemos neprisijungta.</p><form method="dialog"><button>Grįžti į ED Hub</button></form>';
  panel.querySelector('h2').textContent = title;
  document.body.append(panel);
  panel.onclose = () => panel.remove();
  panel.showModal();
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a?.hostname === 'demo.invalid') {
    e.preventDefault();
    demo(a.pathname.slice(1));
  }
});
if (classic) {
  await import('../../app.js');
  const back = document.createElement('a');
  back.href = home;
  back.className = 'backRoutes';
  back.innerHTML = I.map + ' Maršrutai';
  $('#hub nav').prepend(back);
} else if (space) {
  const store = await connectWorkspace(space);
  await showRoutes(store);
}
async function showRoutes(store) {
  const state = store.initial;
  state.tasks ??= [];
  const links = catalog(state.groups);
  const systems = new Map(
    links.map(({ item, url }) => [
      item.id,
      { title: item.title || url.hostname, url },
    ]),
  );
  const save = async () => {
    await store.commit(state);
    $('#saved').textContent = store.pending ? 'Neišsaugota' : 'Išsaugota';
  };

  $('#hub').hidden = true;
  document.body.classList.add('hub-active');
  const root = document.createElement('div');
  root.id = 'routes';
  document.body.append(root);
  root.innerHTML = `
 <canvas id="grid" aria-hidden="true"></canvas>
 <div class="mast"><label class="find"><input type="search" aria-label="Ieškoti darbų, sistemų ir žinių" placeholder="Ieškoti darbų, sistemų ir žinių…"><kbd>Ctrl K</kbd></label><button id="menu" aria-label="Meniu" aria-haspopup="dialog">${I.more}</button></div>
 <div class="intro"><h1>Darbų maršrutai</h1><time></time></div>
 <div id="map"><canvas aria-hidden="true"></canvas><button id="today" title="Atverti kalendorių">Šiandien</button><div id="rows"></div></div>
 <div id="pages" hidden><button id="prev">Ankstesni</button><span></span><button id="next">Kiti</button></div><div class="tools"><a data-view="tasks">${I.clipboard}Visi darbai</a><button class="primary" id="create">${I.plus}Naujas darbas</button><a data-view="library">${I.book}Žinių bazė</a><a data-view="systems">${I.globe}Sistemos</a></div>
 <dialog id="choices"><h2>Meniu</h2><a data-view="overview">Dabartinė apžvalga</a><a data-view="calendar">Kalendorius</a><a data-view="kanban">Lenta</a><a data-view="analytics">Analitika</a><a data-view="board">Skydelis</a><button id="theme">Keisti temą</button><p>Bandomoji versija. Pakeitimai lieka šioje naršyklėje.</p><form method="dialog"><button>Uždaryti</button></form></dialog>
 <dialog id="edit"><form><h2></h2><label>Pavadinimas<input name="title" maxlength="160" required pattern=".*\\S.*"></label><label>Terminas<input name="due" type="date" required></label><label>Sistema<select name="system"><option value="">Be sistemos</option></select></label><div><button type="button">Atšaukti</button><button class="primary">Išsaugoti</button></div></form></dialog>
 <div id="notice" role="status" hidden></div>`;
  $('.mast').insertAdjacentHTML(
    'afterbegin',
    brandControls +
      '<span id="saved" title="Prototipas · šioje naršyklėje">Išsaugota</span>',
  );
  $('.mast .brand').href = home;
  setupSpaces(root, space, () => state);
  $('.find').insertAdjacentHTML('afterbegin', searchIcon);
  const to = (view) => {
    const dest = new URL(home);
    dest.searchParams.set('classic', '1');
    dest.hash = view;
    return dest.href;
  };
  for (const a of root.querySelectorAll('[data-view]'))
    a.href = to(a.dataset.view);
  $('#today').onclick = () => location.assign(to('calendar'));
  $('#menu').onclick = () => $('#choices').showModal();
  function theme(light) {
    root.classList.toggle('light', light);
    $('#theme').textContent = light ? 'Tamsi tema' : 'Šviesi tema';
    localStorage.setItem('routesLight', String(light));
  }
  theme(localStorage.getItem('routesLight') === 'true');
  $('#theme').onclick = () => {
    theme(!root.classList.contains('light'));
    $('#choices').close();
    refresh();
  };
  const form = $('#edit form');
  for (const [id, s] of systems)
    form.elements.system.add(new Option(s.title, id));
  $('#edit button').onclick = () => $('#edit').close();
  function edit(task) {
    $('#edit h2').textContent = task ? 'Redaguoti darbą' : 'Naujas darbas';
    form.elements.title.value = task?.title || '';
    form.elements.due.value = task?.due || day();
    form.elements.system.value = systems.has(task?.systemId)
      ? task.systemId
      : '';
    form.onsubmit = async (e) => {
      e.preventDefault();
      const title = form.elements.title.value.trim();
      if (!title) return;
      const target = task || { id: uid(), period: 'none', done: false };
      if (!task) state.tasks.push(target);
      if (target.due !== form.elements.due.value) delete target.anchor;
      Object.assign(target, {
        title,
        due: form.elements.due.value,
        systemId: form.elements.system.value,
      });
      $('#edit').close();
      search.value = '';
      draw(target);
      await save();
      if (target.due > day())
        notice('Darbas suplanuotas ' + target.due, 'Visi darbai', () =>
          location.assign(to('tasks')),
        );
    };
    $('#edit').showModal();
  }
  $('#create').onclick = () => edit();
  let timeout;
  function notice(text, label, action) {
    const el = $('#notice');
    el.hidden = false;
    el.textContent = text;
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.onclick = () => {
      el.hidden = true;
      action();
    };
    el.append(btn);
    clearTimeout(timeout);
    timeout = setTimeout(() => (el.hidden = true), 7000);
  }
  const search = $('.find input');
  let page = 0;
  search.oninput = () => {
    page = 0;
    draw();
  };
  $('#prev').onclick = () => {
    page--;
    draw();
  };
  $('#next').onclick = () => {
    page++;
    draw();
  };
  window.addEventListener('keydown', (e) => {
    if ($('dialog[open]')) return;
    if (
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
      (e.key === '/' && e.target !== search)
    ) {
      e.preventDefault();
      search.focus();
      search.select();
    }
  });
  const rows = $('#rows');
  function draw(target) {
    const today = day();
    const date = new Date().toLocaleDateString('lt-LT', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    $('#routes time').textContent = date[0].toUpperCase() + date.slice(1);
    const q = search.value.trim().toLocaleLowerCase('lt');
    const match = (t) =>
      String(t || '')
        .toLocaleLowerCase('lt')
        .includes(q);
    const tasks = state.tasks
      .filter((t) =>
        q
          ? match(t.title) || match(systems.get(t.systemId)?.title)
          : !t.done && t.due <= today,
      )
      .sort((a, b) => a.due.localeCompare(b.due));
    $('#today').hidden = !!q || !tasks.length;
    $('#map').classList.toggle('results', !!q);
    rows.replaceChildren();
    const size = 3;
    if (target && tasks.includes(target))
      page = Math.floor(tasks.indexOf(target) / size);
    page = Math.max(0, Math.min(page, Math.ceil(tasks.length / size) - 1));
    $('#pages').hidden = !!q || tasks.length <= size;
    $('#prev').disabled = page === 0;
    $('#next').disabled = (page + 1) * size >= tasks.length;
    $('#pages span').textContent =
      page * size +
      1 +
      '–' +
      Math.min((page + 1) * size, tasks.length) +
      ' iš ' +
      tasks.length;
    let ordinary = 0;
    for (const task of q
      ? tasks
      : tasks.slice(page * size, (page + 1) * size)) {
      const s = systems.get(task.systemId);
      const row = document.createElement('div');
      row.className = 'routeRow';
      row.dataset.tone =
        task.due < today && !task.done
          ? 'late'
          : ordinary++ % 2 === 0
            ? 'blue'
            : 'violet';
      const title = document.createElement('button');
      title.className = 'task';
      title.textContent = task.title;
      title.onclick = () => edit(task);
      const late = task.due < today && !task.done;
      if (late || q || task.stage === 'doing') {
        const info = document.createElement('small');
        info.textContent = task.done
          ? 'Atlikta'
          : late
            ? 'Vėluoja · ' + task.due.slice(5).replace('-', '.')
            : task.stage === 'doing'
              ? 'Vykdoma'
              : task.due;
        title.append(info);
      }
      const stop = document.createElement('input');
      stop.type = 'checkbox';
      stop.className = 'station';
      stop.checked = !!task.done;
      stop.title = task.done ? 'Grąžinti į aktyvius' : 'Pažymėti atliktu';
      stop.setAttribute(
        'aria-label',
        (task.done ? 'Grąžinti į aktyvius · ' : 'Atlikta · ') + task.title,
      );
      stop.onchange = async () => {
        const old = task.stage || 'todo';
        const next = transition(
          state.tasks,
          task,
          stop.checked ? 'done' : 'todo',
          uid,
        );
        if (next) next.systemId = task.systemId;
        draw();
        await save();
        if (task.done)
          notice('Darbas atliktas', 'Atšaukti', async () => {
            transition(state.tasks, task, old, uid);
            draw();
            await save();
          });
      };
      const end = document.createElement(s ? 'a' : 'button');
      end.className = 'terminal';
      if (s) end.title = s.title;
      end.textContent = s ? 'Atverti ' + s.title : 'Susieti sistemą';
      if (s) {
        end.href = s.url.href;
        end.target = '_blank';
        end.rel = 'noopener noreferrer';
      } else end.onclick = () => edit(task);
      row.append(title, stop, end);
      rows.append(row);
    }
    if (q) {
      for (const [title, view] of [
        ...links
          .filter(({ item }) => match(item.title))
          .map(({ item, url }) => [item.title, url.href]),
        ...(state.articles || [])
          .filter((a) => match(a.title) || match(a.text))
          .map((a) => [a.title, to('library')]),
      ]) {
        const a = document.createElement('a');
        a.textContent = title;
        a.href = view;
        a.className = 'result';
        rows.append(a);
      }
    }
    if (!rows.children.length) {
      const p = document.createElement('p');
      p.textContent = q
        ? 'Nieko nerasta. Pakeiskite paieškos tekstą.'
        : 'Šiandien nebaigtų darbų nėra.';
      rows.append(p);
    }
    paint();
  }
  function surface(canvas) {
    const { width: w, height: h } = canvas.getBoundingClientRect(),
      d = devicePixelRatio;
    canvas.width = w * d;
    canvas.height = h * d;
    const c = canvas.getContext('2d');
    c.scale(d, d);
    return { c, w, h };
  }
  function paint() {
    const { c } = surface($('#map canvas'));
    if ($('#today').hidden) return;
    const rect = $('#map').getBoundingClientRect();
    const center = (el) => {
      const b = el.getBoundingClientRect();
      return [b.x + b.width / 2 - rect.x, b.y + b.height / 2 - rect.y];
    };
    const stations = Array.from(rows.querySelectorAll('.routeRow'));
    const verticalLayout = matchMedia('(max-width: 720px)').matches;
    const middle = stations[Math.floor(stations.length / 2)];
    $('#today').style.top = verticalLayout
      ? 'auto'
      : stations.length % 2
        ? center(middle.querySelector('.station'))[1] + 'px'
        : '50%';
    const [x, y] = center($('#today'));
    const vertical = verticalLayout;
    for (const row of stations.reverse()) {
      const [tx, ty] = center(row.querySelector('.terminal'));
      const [sx] = center(row.querySelector('.station'));
      const sy = ty;
      c.strokeStyle = getComputedStyle(row).getPropertyValue('--track').trim();
      c.lineWidth = vertical ? 5 : Math.min(11, rect.width / 112);
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(x, y);
      if (vertical) {
        c.lineTo(sx, y);
        c.lineTo(sx, sy);
        c.lineTo(tx, ty);
      } else {
        const bend = Math.min(Math.abs(sy - y), rect.width * 0.12);
        const elbow = x + rect.width * 0.065;
        if (bend > 0) {
          c.arcTo(elbow, y, elbow + bend, sy, Math.min(35, bend / 2));
          c.arcTo(elbow + bend, sy, tx, ty, Math.min(35, bend / 2));
        }
        c.lineTo(tx, ty);
      }
      c.stroke();
    }
  }
  function refresh() {
    const { c, w, h } = surface($('#grid'));
    c.fillStyle = root.classList.contains('light') ? '#c2d4dc' : '#364456';
    for (let i = 20; i < w; i += 36)
      for (let j = 17; j < h; j += 36) c.fillRect(i, j, 1.4, 1.4);
    paint();
  }
  const observer = new ResizeObserver(refresh);
  observer.observe(root);
  observer.observe(rows);
  let lastDay = day();
  setInterval(() => {
    if (lastDay !== day()) {
      lastDay = day();
      draw();
    }
  }, 60000);
  draw();
}

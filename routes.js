import { href } from './project-model.js';
import { I } from './icons.js';
import { transition, stageOf } from './planner.js';

export function setupRoutes({
  hub,
  read,
  save,
  uid,
  day,
  edit,
  toggleTheme,
  calendar,
  showSystem,
  library,
  searchIcon,
}) {
  const root = document.createElement('div');
  root.id = 'routes';
  root.hidden = true;
  const $ = (sel) => root.querySelector(sel);
  hub.after(root);
  const picker = hub.querySelector('#spacePicker');
  const saved = hub.querySelector('#saveState');
  const brand = hub.querySelector('.brand').cloneNode(true);
  brand.href = '#routes';
  let systems = new Map(),
    links = [],
    all = [];
  root.innerHTML = `

 <div class="mast"><label class="find"><input type="search" aria-label="Ieškoti darbų, sistemų ir žinių" placeholder="Ieškoti darbų, sistemų ir žinių…"><kbd>Ctrl K</kbd></label><button id="menu" aria-label="Meniu" aria-haspopup="dialog">${I.more}</button></div>
 <div class="intro"><h1>Darbų maršrutai</h1><time></time></div>
 <div class="routeSwitch"><button id="linked">Sąsajos</button><button id="daily">Dienos darbai</button></div><div id="journeys"></div><div id="map"><canvas aria-hidden="true"></canvas><button id="today" title="Atverti kalendorių">Šiandien</button><div id="rows"></div></div>
 <div id="pages" hidden><button id="prev">Ankstesni</button><span></span><button id="next">Kiti</button></div><div class="tools"><a data-view="tasks">${I.clipboard}Visi darbai</a><button class="primary" id="create">${I.plus}Naujas darbas</button><a data-view="library">${I.book}Žinių bazė</a><a data-view="systems">${I.globe}Sistemos</a></div>
 <dialog id="choices"><h2>Meniu</h2><a data-view="portfelis">Projektų portfelis</a><a data-view="vadovas">Vadovo apžvalga</a><a data-view="overview">Apžvalga</a><a data-view="calendar">Kalendorius</a><a data-view="kanban">Lenta</a><a data-view="analytics">Analitika</a><a data-view="board">Skydelis</a><button id="theme">Keisti temą</button><button id="notices">Pranešimai</button><form method="dialog"><button>Uždaryti</button></form></dialog>
<div id="notice" role="status" hidden></div>`;
  $('.find').insertAdjacentHTML('afterbegin', searchIcon);
  $('.mast').prepend(brand);
  const menu = $('#choices');
  for (const a of root.querySelectorAll('[data-view]')) {
    a.href = '#' + a.dataset.view;
    a.onclick = () => menu.close();
  }
  $('#today').onclick = calendar;
  $('#menu').onclick = () => menu.showModal();
  $('#notices').onclick = () => {
    menu.close();
    hub.querySelector('#alerts').click();
  };
  $('#theme').onclick = () => {
    toggleTheme();
    menu.close();
    syncTheme();
    refresh();
  };
  function syncTheme() {
    const light = document.documentElement.classList.contains('theme-light');
    root.classList.toggle('light', light);
    $('#theme').textContent = light ? 'Tamsi tema' : 'Šviesi tema';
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
    if (root.hidden || document.querySelector('dialog[open]')) return;
    if (
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
      (e.key === '/' && e.target !== search)
    ) {
      e.preventDefault();
      search.focus();
      search.select();
    }
  });
  brand.onclick = () => {
    search.value = '';
    page = 0;
    draw();
  };
  const rows = $('#rows');
  let daily = false;
  $('#linked').onclick = () => {
    daily = false;
    draw();
  };
  $('#daily').onclick = () => {
    daily = true;
    draw();
  };
  function journeys() {
    const grid = $('#journeys');
    grid.replaceChildren();
    const add = (parent, tag, text) => {
      const el = document.createElement(tag);
      el.textContent = text;
      parent.append(el);
      return el;
    };
    const headings = [
      'Sistema',
      'Artimiausias darbas',
      'Žinių bazė',
      'Projektas',
    ];
    for (const h of headings) add(grid, 'small', h);
    for (const { item } of links) {
      if (!item.id) continue;
      const related = (x) => x?.systemId === item.id;
      const sys = add(grid, 'button', item.title);
      sys.onclick = () => showSystem(item);
      const t = all
        .filter((t) => related(t) && !t.done)
        .sort((a, b) => a.due.localeCompare(b.due))[0];
      const cell = add(grid, 'div', '');
      if (t) {
        const b = add(cell, 'button', t.title);
        b.onclick = () => edit(t);
        add(b, 'small', t.due).classList.toggle(
          'late',
          t.due < day() || t.stage === 'blocked',
        );
      } else cell.textContent = 'Nėra aktyvių darbų';
      const docs = add(grid, 'div', '');
      for (const article of (read().articles || []).filter(related)) {
        const a = add(docs, 'a', article.title);
        a.href = '#library';
        a.onclick = () => library(article);
      }
      const projects = add(grid, 'div', '');
      for (const p of (read().projects || []).filter(related)) {
        add(projects, 'a', p.title).href = href('projektas', p.id);
      }
      for (const [el, label] of [
        [docs, 'Žinių bazė'],
        [projects, 'Projektas'],
      ]) {
        el.dataset.label = label;
        if (!el.children.length) el.append('—');
      }
    }
    const other = (read().projects || []).filter(
      (p) => !systems.has(p.systemId),
    );
    if (other.length) {
      const foot = add(grid, 'footer', 'Kiti projektai');
      for (const p of other)
        add(foot, 'a', p.title).href = href('projektas', p.id);
    }
  }
  function draw(target) {
    const today = day();
    const date = new Date().toLocaleDateString('lt-LT', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    $('#routes time').textContent = date[0].toUpperCase() + date.slice(1);
    const q = search.value.trim().toLocaleLowerCase('lt');
    if (target) daily = true;
    const available = systems.size > 0;
    const connected = !daily && !q && available;
    $('.routeSwitch').hidden = !!q || !available;
    $('#linked').setAttribute('aria-pressed', String(connected));
    $('#daily').setAttribute('aria-pressed', String(!connected));
    $('#map').hidden = connected;
    $('#journeys').hidden = !connected;
    if (connected) {
      $('#pages').hidden = true;
      $('#today').hidden = true;
      journeys();
      return;
    }
    const match = (t) =>
      String(t || '')
        .toLocaleLowerCase('lt')
        .includes(q);
    const tasks = all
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
      stop.onchange = () => {
        const old = stageOf(task);
        $('#notice').hidden = true;
        transition(read().tasks, task, stop.checked ? 'done' : 'todo', uid);

        save();
        if (task.done)
          notice('Darbas atliktas', 'Atšaukti', () => {
            transition(read().tasks, task, old, uid);
            save();
          });
      };
      const end = document.createElement(s ? 'a' : 'button');
      end.className = 'terminal';
      if (s) end.title = s.title;
      end.textContent = s
        ? 'Atverti ' + (/\s/.test(s.title) ? '„' + s.title + '“' : s.title)
        : links.length
          ? 'Susieti sistemą'
          : 'Pridėti sistemą';
      if (s) {
        end.href = s.url.href;
        end.target = '_blank';
        end.rel = 'noopener noreferrer';
      } else
        end.onclick = () =>
          links.length ? edit(task) : (location.hash = 'systems');
      row.append(title, stop, end);
      rows.append(row);
    }
    if (q) {
      for (const [title, view, article] of [
        ...links
          .filter(({ item }) => match(item.title))
          .map(({ item, url }) => [item.title, url.href]),
        ...(Array.isArray(read().articles) ? read().articles : [])
          .filter((a) => a && (match(a.title) || match(a.text)))
          .map((a) => [a.title, '#library', a]),
      ]) {
        const a = document.createElement('a');
        a.textContent = title;
        a.href = view;
        if (view === '#library') {
          a.onclick = (event) => {
            if (!event.ctrlKey && !event.metaKey && !event.shiftKey)
              library(article);
          };
        } else {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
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
      if (!q) {
        const hint = document.createElement('p');
        hint.textContent = links.length
          ? 'Pasirinkite „Naujas darbas“ ir susiekite jį su sistema.'
          : 'Skiltyje „Sistemos“ pridėkite nuorodą arba sukurkite darbą be sistemos.';
        rows.append(hint);
      }
    }
    paint();
  }
  function surface(canvas) {
    const { width: w, height: h } = canvas.getBoundingClientRect(),
      d = Math.min(
        devicePixelRatio,
        8192 / Math.max(w, h),
        Math.sqrt(8000000 / (w * h)),
      );
    if (!w || !h) return { c: canvas.getContext('2d'), w: 0, h: 0 };
    canvas.width = w * d;
    canvas.height = h * d;
    const c = canvas.getContext('2d');
    c.scale(d, d);
    return { c, w, h };
  }
  function paint() {
    if (root.hidden) return;
    const { c } = surface($('#map canvas'));
    if ($('#today').hidden) return;
    const rect = $('#map').getBoundingClientRect();
    const center = (el) => {
      const b = el.getBoundingClientRect();
      return [b.x + b.width / 2 - rect.x, b.y + b.height / 2 - rect.y];
    };
    const stations = Array.from(rows.querySelectorAll('.routeRow'));
    const vertical = matchMedia('(max-width: 720px)').matches;
    const middle = stations[Math.floor(stations.length / 2)];
    $('#today').style.top = vertical
      ? 'auto'
      : stations.length % 2
        ? center(middle.querySelector('.station'))[1] + 'px'
        : '50%';
    const [x, y] = center($('#today'));

    for (const row of stations.reverse()) {
      const [tx, sy] = center(row.querySelector('.terminal'));
      const [sx] = center(row.querySelector('.station'));

      c.strokeStyle = getComputedStyle(row).getPropertyValue('--track').trim();
      c.lineWidth = vertical ? 5 : Math.min(11, rect.width / 112);
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(x, y);
      if (vertical) {
        c.lineTo(sx, y);
        c.lineTo(sx, sy);
        c.lineTo(tx, sy);
      } else {
        const bend = Math.min(Math.abs(sy - y), rect.width * 0.12);
        const elbow = x + rect.width * 0.065;
        if (bend > 0) {
          c.arcTo(elbow, y, elbow + bend, sy, Math.min(35, bend / 2));
          c.arcTo(elbow + bend, sy, tx, sy, Math.min(35, bend / 2));
        }
        c.lineTo(tx, sy);
      }
      c.stroke();
    }
  }
  function refresh() {
    if (root.hidden) return;
    paint();
  }
  const observer = new ResizeObserver(refresh);
  observer.observe(root);
  observer.observe(rows);

  return {
    activate(active) {
      if (active === !root.hidden) return;
      root.hidden = !active;
      hub.classList.toggle('showRoutes', active);
      search.value = '';
      page = 0;
      $('#notice').hidden = true;
      if (active) {
        brand.after(picker, saved);
        syncTheme();
      } else {
        menu.close();
        hub.querySelector('.brand').after(picker);
        picker.after(saved);
      }
    },
    update(tasks, catalog, target) {
      all = tasks;
      links = catalog;
      systems = new Map(
        links
          .filter(({ item }) => item.id)
          .map(({ item, url }) => [
            item.id,
            { title: item.title || url.hostname, url },
          ]),
      );
      $('#notices').textContent = hub
        .querySelector('#alerts')
        .getAttribute('aria-label');
      if (target) {
        search.value = '';
        if (target.due > day())
          notice(
            'Darbas suplanuotas ' + target.due,
            'Visi darbai',
            () => (location.hash = 'tasks'),
          );
      }
      draw(target);
    },
  };
}

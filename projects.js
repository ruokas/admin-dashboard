import { schedule, drawTimeline } from './timeline.js';
import {
  groups,
  states,
  priorities,
  href,
  initialize,
  removeProject,
} from './project-model.js';
import { stageOf, transition } from './planner.js';
import { addExamples } from './project-examples.js';
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const colors = ['sky', 'iris', 'mint'];
const arrow = '<span class="arrow" aria-hidden="true">↗</span>';
const count = (ts, key) => ts.filter((t) => stageOf(t) === key).length;
const tint = (p) => `style="--c:var(--${colors[p.group] || 'mint'})"`;
const tracks = (ts) =>
  `<div class="tracks">${ts.map((t) => `<i class="${t.done ? 'done' : t.stage === 'blocked' ? 'stop' : ''}"></i>`).join('')}</div>`;
const filters = (key, items, val) =>
  items
    .map(
      (n) =>
        `<button class="filter ${n === val ? 'on' : ''}" data-${key}="${esc(n)}" aria-pressed="${n === val}">${esc(n)}</button>`,
    )
    .join('');
const opt = (value, name, selected) =>
  `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(name)}</option>`;
const select = (key, label, options, selected) =>
  `<label class="field">${label}<select name="${key}">${options.map(([id, n]) => opt(id, n, selected)).join('')}</select></label>`;
const text = (name, label, value = '', limit = 160, req = false) =>
  `<label class="field">${label}<input name="${name}" maxlength="${limit}" value="${esc(value)}" ${req ? 'required pattern=".*\\S.*"' : ''}></label>`;
const memo = (name, label, v) =>
  `<label class="field">${label}<textarea name="${name}" maxlength="3000" rows="3">${esc(v)}</textarea></label>`;
const when = (v) =>
  new Date(v).toLocaleString('lt-LT', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
const go = (type, o, label = o.title) =>
  `<a href="${esc(href(type, o.id))}">${esc(label)}</a>`;
const linkTask = (t) =>
  `<a class="line" href="${esc(href('darbas', t.id))}"><span><strong>${esc(t.title)}</strong><small>${esc(t.role || 'Nepriskirta')} · ${esc(t.due)}</small></span><span class="state ${stageOf(t) === 'blocked' ? 'hot' : t.done ? 'color' : ''}">${states[stageOf(t)]}</span>${arrow}</a>`;
export function setupProjects({
  hub,
  read,
  commit,
  uid,
  catalog,
  toggleTheme,
  openArticle,
  openSystem,
  localDay,
}) {
  const root = document.createElement('div');
  root.id = 'projectHub';
  root.hidden = true;
  hub.after(root);
  const $ = (s) => root.querySelector(s),
    saved = hub.querySelector('#saveState'),
    picker = hub.querySelector('#spacePicker');
  root.innerHTML = `<header><div class="tools flex"><button aria-label="Keisti temą" id="projectTheme">☼</button><button id="inkMenu">Meniu</button></div></header><dialog id="inkSections" aria-label="Meniu"></dialog>
<main id="projectView" tabindex="-1"></main><footer><span class="small"></span><div class="flex wrap"><a href="#routes">Maršrutai</a><a href="#tasks">Darbai</a><a href="#kanban">Lenta</a><a href="#library">Žinių bazė</a></div></footer>
<dialog aria-labelledby="projectHeading"></dialog><div role="status" id="projectMessage"></div>`;
  $('header').prepend(
    hub.querySelector('.brand').cloneNode(true),
    hub.querySelector('nav').cloneNode(true),
  );
  const view = $('main'),
    dialog = $('dialog:not(#inkSections)');
  const sections = $('#inkSections');
  sections.innerHTML = hub.querySelector('#sectionsMenu').innerHTML;
  $('#inkMenu').onclick = () => sections.showModal();
  sections.onclick = (e) => {
    if (e.target.closest('a')) sections.close();
  };
  const compact = matchMedia('(max-width:580px)');
  let start,
    timeline = true;
  compact.onchange = () => {
    if ($('.map') && timeline) list();
  };
  let filter = 'Visi',
    query = '',
    chosen,
    tab = 'Darbai',
    mode = 'blocked',
    lastHash = '',
    timer;
  const projects = () => read().projects || [],
    tasks = () => read().tasks || [],
    of = (p) => tasks().filter((t) => t.projectId === p.id),
    project = (t) => projects().find((p) => p.id === t.projectId);
  const systems = () => catalog(read().groups).filter((l) => l.item.id),
    system = (id) => systems().find((l) => l.item.id === id)?.item;
  const sysSelect = (id) =>
    select(
      'systemId',
      'Sistema',
      [
        ['', 'Be sistemos'],
        ...systems().map(({ item }) => [item.id, item.title]),
      ],
      id,
    );
  const articles = () => read().articles || [];
  function notify(s) {
    $('#projectMessage').textContent = s;
    clearTimeout(timer);
    timer = setTimeout(() => ($('#projectMessage').textContent = ''), 2400);
  }
  const demo = () => /^DEMO( |$)/i.test(picker.textContent.trim());
  function portfolio() {
    view.innerHTML = `<div class="k">${esc(picker.textContent)} · ${new Date().toLocaleDateString('lt-LT', { month: 'long', day: 'numeric' })}</div><div class="flex between"><h1>${timeline ? 'Darbų terminai' : 'Projektų portfelis'}</h1><button class="primary" data-action="create">＋ Naujas projektas</button></div>
<p id="inkTotals"></p>
<div class="flex wrap between bar"><div class="flex wrap">${filters('filter', ['Visi', 'Su kliūtimis', 'Be kliūčių'], filter)}</div><button data-action="layout">${timeline ? 'Projektų sąrašas' : 'Laiko juosta'}</button><div class="search"><input type="search" aria-label="Projektų paieška" placeholder="Projektas arba sistema" value="${esc(query)}"></div></div><div class="map"></div>`;
    $('.search input').oninput = (e) => {
      query = e.target.value;
      list();
    };
    list();
  }
  function list() {
    const visible = projects().filter((p) => {
      const n = count(of(p), 'blocked');
      return (
        !(
          (filter === 'Su kliūtimis' && !n) ||
          (filter === 'Be kliūčių' && n)
        ) &&
        [p.title, system(p.systemId)?.title, p.source, groups[p.group]]
          .join(' ')
          .toLocaleLowerCase('lt')
          .includes(query.trim().toLocaleLowerCase('lt'))
      );
    });
    const ts = visible.flatMap(of);
    $('#inkTotals').innerHTML =
      `Projektų ${visible.length} &nbsp; · &nbsp; Atlikta ${count(ts, 'done')} iš ${ts.length} darbų &nbsp; · &nbsp; <span class="hot">Kliūčių ${count(ts, 'blocked')}</span>`;
    if (timeline && visible.length) {
      const today = localDay();
      drawTimeline(
        $('.map'),
        schedule(visible, ts, today, start, compact.matches ? 5 : 10),
        (day) => {
          start = day;
          list();
        },
        today,
      );
      return;
    }
    $('.map').innerHTML =
      groups
        .map((group, g) =>
          visible
            .filter((p) => p.group === g)
            .map((p) => {
              const ts = of(p),
                n = count(ts, 'blocked'),
                sys = system(p.systemId)?.title || p.source || '';
              return `<a class="project" data-group="${g}" ${tint(p)} href="${esc(href('projektas', p.id))}"><span class="route">${group}</span><span class="name"><strong>${esc(p.title)}</strong><small>${esc(p.source || sys)}</small></span><span class="progress">${tracks(ts)}<small>Atlikta ${count(ts, 'done')} iš ${ts.length}</small></span><span class="state ${n ? 'hot' : 'color'}">${n ? 'Kliūčių ' + n : !ts.length ? 'Be darbų' : count(ts, 'done') === ts.length ? 'Atlikta' : 'Be kliūčių'}</span>${arrow}</a>`;
            })
            .join(''),
        )
        .join('') ||
      (projects().length
        ? '<p class="space">Projektų nerasta. Pakeiskite filtrą arba paieškos tekstą.</p>'
        : `<div class="panel space"><h2>Pradėkite nuo projekto</h2><p>Sukurkite projektą ir priskirkite jam esamus arba naujus darbus.</p>${demo() && !read().projectExamples ? '<button class="color" data-action="seed">Pridėti 6 DEMO projektus ir 22 darbus</button>' : ''}</div>`);
    draw();
  }
  function draw() {
    if (root.hidden || timeline) return;
    let map = $('.map');
    if (!map) return;
    map.querySelector('svg')?.remove();
    let paths = '',
      small = innerWidth <= 760;
    groups.forEach((g, k) => {
      let links = [...map.querySelectorAll('[data-group="' + k + '"]')];
      if (!links.length) return;
      links.forEach(
        (a, i) =>
          (a.querySelector('.route').style.visibility = i
            ? 'hidden'
            : 'visible'),
      );
      let x = small ? 12 : links[0].querySelector('.name').offsetLeft - 24,
        y = links.map((a) =>
          small
            ? a.querySelector('.name').offsetTop + 17
            : a.offsetTop + a.offsetHeight / 2,
        ),
        c = 'var(--' + colors[k] + ')';
      let mid = (y[0] + y.at(-1)) / 2,
        l = links[0].querySelector('.route');
      l.style.transform = 'translateY(' + (mid - y[0]) + 'px)';
      paths +=
        '<g stroke="' +
        c +
        '" stroke-width="3" fill="none" stroke-linecap="round"><path d="M' +
        x +
        ' ' +
        y[0] +
        ' V' +
        y.at(-1) +
        '"/>';
      if (!small)
        paths +=
          '<path d="M' + (l.offsetWidth + 12) + ' ' + mid + ' H' + x + '"/>';
      paths +=
        y
          .map(
            (v) =>
              '<circle cx="' + x + '" cy="' + v + '" r="7" fill="var(--bg)"/>',
          )
          .join('') + '</g>';
    });
    map.insertAdjacentHTML(
      'beforeend',
      '<svg aria-hidden="true" width="100%" height="100%">' + paths + '</svg>',
    );
  }
  function form(p) {
    dialog.innerHTML = `<form><h2 id="projectHeading">${p ? 'Redaguoti projektą' : 'Naujas projektas'}</h2>${text('title', 'Pavadinimas', p?.title, 120, true)}${select(
      'group',
      'Sritis',
      groups.map((n, i) => [i, n]),
      p?.group,
    )}${memo('goal', 'Tikslas', p?.goal)}${sysSelect(p?.systemId)}${select(
      'articleId',
      'Žinių bazė',
      [
        ['', 'Be instrukcijos'],
        ...articles()
          .filter((a) => a.id)
          .map((a) => [a.id, a.title]),
      ],
      p?.articleId,
    )}
<div class="flex between"><button type="button" data-cancel>Atšaukti</button><button class="primary">Išsaugoti</button></div></form>`;
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.title = f.title.trim();
      if (!f.title) return;
      f.group = Number(f.group);
      const data = read();
      initialize(data, uid);
      const item = p || { id: uid() };
      Object.assign(item, f);
      if (!p) data.projects.push(item);
      dialog.close();
      commit();
      filter = 'Visi';
      query = '';
      if (p) render();
      else location.hash = href('projektas', item.id);
    };
    dialog.showModal();
  }
  function materials(p) {
    const sys = system(p.systemId),
      a = articles().find((x) => x.id && x.id === p.articleId);
    return `${sys ? `<button class="line" data-action="system"><span>${esc(sys.title)}<small>Sistemos</small></span>${arrow}</button>` : ''}${a ? `<button class="line" data-action="article"><span>${esc(a.title)}<small>Žinių bazė</small></span>${arrow}</button>` : ''}`;
  }
  function detail(p) {
    const ts = of(p),
      stops = ts.filter((t) => stageOf(t) === 'blocked'),
      next =
        stops[0] ||
        ts.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due))[0],
      done = count(ts, 'done');
    view.innerHTML = `<div ${tint(p)}><div class="flex crumb"><a href="#portfelis">← Portfelis</a> / ${groups[p.group]} <button data-action="edit">Redaguoti</button></div>
<h1>${esc(p.title)}</h1><p>${esc(p.goal)}</p><div class="split"><div class="stack"><div class="flex wrap">${filters('tab', ['Darbai', 'Kliūtys', 'Medžiaga'], tab)}</div>
<div class="bar">${tab === 'Medžiaga' ? `<h2>${esc(p.document || 'Susiję įrašai')}</h2>${materials(p) || '<p>Redaguodami projektą pasirinkite sistemą arba instrukciją.</p>'}` : (tab === 'Kliūtys' ? stops : ts).map(linkTask).join('') || '<p>Šiame sąraše darbų nėra.</p>'}</div>
<div class="flex wrap"><button class="primary" data-action="task">＋ Naujas darbas</button><button data-action="assign">Priskirti esamą</button></div></div>
<aside class="panel detail"><div class="k">Projekto eiga</div><h2 class="color">${ts.length ? Math.round((done * 100) / ts.length) : 0} %</h2>${tracks(ts)}<small>Atlikta ${done} iš ${ts.length}</small><div class="k space">Artimiausias veiksmas</div>${next ? linkTask(next) : ts.length ? 'Visi darbai atlikti' : 'Pridėkite darbą'}${tab === 'Medžiaga' ? '' : materials(p)}</aside></div>
<button data-action="remove" class="space small">Pašalinti projektą</button></div>`;
  }
  function assign(p) {
    const available = tasks().filter((t) => !project(t));
    dialog.innerHTML = `<form><h2 id="projectHeading">Priskirti esamą darbą</h2>${
      available.length
        ? select(
            'task',
            'Nepriskirti darbai',
            available.map((t, i) => [i, t.title]),
          )
        : '<p>Nepriskirtų darbų nėra.</p>'
    }<div class="flex between"><button type="button">Atšaukti</button>${available.length ? '<button class="primary">Priskirti</button>' : ''}</div></form>`;
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const t = available[Number(e.target.elements.task.value)];
      if (!t) return;
      t.projectId = p.id;
      t.id ||= uid();
      dialog.close();
      commit();
      tab = 'Darbai';
      render();
    };
    dialog.showModal();
  }
  function card(t) {
    const p = project(t);
    view.innerHTML = `<div class="flex crumb"><a href="#portfelis">Portfelis</a> / ${p ? go('projektas', p) : '<a href="#tasks">Darbai</a>'} / <a href="#vadovas">Vadovo apžvalga</a></div>
<div class="k">Darbas · ${esc(t.id.slice(0, 8))}</div><h1>${esc(t.title)}</h1><div class="split task"><section>${t.question ? '<h2>' + esc(t.question) + '</h2>' : ''}<p>${esc(t.description)}</p><h2 class="space">Kontrolinis sąrašas</h2><div id="checks"></div>
<form id="addCheck" class="flex"><input aria-label="Naujas punktas" maxlength="160" placeholder="Naujas punktas" required><button class="color">Pridėti</button></form>
<h2 class="space">Aptarimas</h2><form id="comment"><textarea placeholder="Komentaras arba sprendimas" required maxlength="1200" aria-label="Komentaras"></textarea><button class="color">Pridėti komentarą ↗</button></form><div id="comments"></div>
<h2 class="space">Pakeitimų istorija</h2><div id="history"></div></section>
<form class="panel" id="edit">${select('stage', 'Būsena', Object.entries(states), stageOf(t))}${text('role', 'Atsakomybė', t.role, 80)}${select(
      'priority',
      'Prioritetas',
      priorities.map((n) => [n, n]),
      t.priority || 'Įprastas',
    )}<label class="field">Terminas<input required type="date" name="due" value="${esc(t.due)}"></label>
${select('projectId', 'Projektas', [['', 'Be projekto'], ...projects().map((o) => [o.id, o.title])], t.projectId)}${sysSelect(t.systemId)}
<details class="wide"><summary>Pavadinimas ir aprašymas</summary>${text('title', 'Pavadinimas', t.title, 160, true)}${memo('description', 'Aprašymas', t.description)}</details>
<button class="primary wide space">Išsaugoti pakeitimus</button></form></div>`;
    function logs() {
      for (const [id, entries] of [
        ['comments', t.comments],
        ['history', t.history],
      ])
        $('#' + id).innerHTML =
          (entries || [])
            .map(
              (v) =>
                `<div class="line log"><span>${esc(v.text)}<small>${esc(when(v.at))}</small></span></div>`,
            )
            .join('') || '<small>Įrašų dar nėra.</small>';
    }
    function checks() {
      $('#checks').innerHTML = (t.checks || [])
        .map(
          (v, j) =>
            `<div class="flex between"><label class="check"><input type="checkbox" data-index="${j}" ${v.done ? 'checked' : ''}>${esc(v.text)}</label><button aria-label="Pašalinti punktą ${j + 1}" data-drop="${j}">×</button></div>`,
        )
        .join('');
    }
    const save = () => {
      commit();
      logs();
    };
    logs();
    checks();
    $('#checks').onchange = (e) => {
      t.checks[e.target.dataset.index].done = e.target.checked;
      save();
    };
    $('#checks').onclick = (e) => {
      if (e.target.dataset.drop === undefined) return;
      t.checks.splice(+e.target.dataset.drop, 1);
      save();
      checks();
    };
    function add(form, fn) {
      $(form).onsubmit = (e) => {
        e.preventDefault();
        const el = e.target.elements[0];
        if (!el.value.trim()) return;
        fn(el.value.trim());
        el.value = '';
        delete e.target.dataset.dirty;
        save();
      };
    }
    add('#addCheck', (v) => {
      (t.checks ??= []).push({ text: v, done: false });
      checks();
    });
    add('#comment', (v) => {
      (t.comments ??= []).unshift({ text: v, at: new Date().toISOString() });
    });
    $('#edit').onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)),
        stage = f.stage;
      delete f.stage;
      if (!f.title.trim()) return;
      f.title = f.title.trim();
      if (t.due !== f.due) delete t.anchor;
      for (const key of ['role', 'description', 'priority'])
        if (!t[key] && f[key] === (key === 'priority' ? 'Įprastas' : ''))
          delete f[key];
      Object.assign(t, f);
      if (!t.projectId) delete t.projectId;
      if (!t.systemId) delete t.systemId;
      transition(tasks(), t, stage, uid);
      save();
      delete e.target.dataset.dirty;
      $('h1').textContent = t.title;
      $('.task section p').textContent = t.description;
      $('.crumb').innerHTML =
        `<a href="#portfelis">Portfelis</a> / ${project(t) ? go('projektas', project(t)) : '<a href="#tasks">Darbai</a>'} / <a href="#vadovas">Vadovo apžvalga</a>`;
      notify('Pakeitimai pritaikyti');
    };
  }
  function leader() {
    const all = tasks().filter((t) => project(t)),
      ts = all.filter((t) => stageOf(t) === mode),
      t = ts.find((t) => t.id === chosen) || ts[0];
    view.innerHTML = `<div class="k">${new Date().toLocaleDateString('lt-LT', { weekday: 'long', month: 'long', day: 'numeric' })}</div><div class="flex between"><h1>Vadovo apžvalga</h1><a class="pill" href="#portfelis">Visi projektai ${arrow}</a></div>
 <div class="stat">${['blocked', 'doing', 'done', 'todo', 'idea'].map((s) => `<button data-mode="${s}" class="filter ${s === mode ? 'on' : ''}"><b class="${s === 'blocked' ? 'hot' : 'color'}">${count(all, s)}</b>${states[s]}</button>`).join('')}</div>
 <div class="split decision"><section><div class="k">${mode === 'blocked' ? 'Reikia sprendimo' : 'Projektų darbai'}</div>${ts.map((v) => `<button data-pick="${esc(v.id)}" class="choice ${t === v ? 'active' : ''}"><small>${esc(project(v).title)}</small><div class="flex between"><h2>${esc(v.title)}</h2><span class="arrow">→</span></div><small>${esc(v.role || 'Nepriskirta')} · ${esc(v.due)} · ${esc(v.priority || 'Įprastas')}</small></button>`).join('')}</section>
 ${t ? `<aside id="focus" class="panel detail"><div class="k color">${esc(system(t.systemId)?.title || project(t).title)}</div><h2>${esc(mode === 'blocked' && t.question ? t.question : t.title)}</h2><p>${esc(t.description || project(t).goal)}</p><a class="primary" href="${esc(href('darbas', t.id))}">Atverti darbą ${arrow}</a><div class="space small">Projektas</div>${go('projektas', project(t))}</aside>` : '<p>Šios būsenos projektų darbų nėra.</p>'}</div>`;
  }
  function newTask(p) {
    dialog.innerHTML = `<form><h2 id="projectHeading">Naujas darbas</h2>${text('title', 'Pavadinimas', '', 160, true)}<label class="field">Terminas<input name="due" required type="date" value="${localDay()}"></label>${sysSelect(p.systemId)}<div class="flex between"><button type="button">Atšaukti</button><button class="primary">Sukurti</button></div></form>`;
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      if (!f.title.trim()) return;
      const t = {
        ...f,
        title: f.title.trim(),
        id: uid(),
        projectId: p.id,
        stage: 'todo',
        period: 'none',
        done: false,
      };
      (read().tasks ??= []).push(t);
      dialog.close();
      commit();
      location.hash = href('darbas', t.id);
    };
    dialog.showModal();
  }
  let current;
  function render() {
    const [type, key] = location.hash.slice(1).split('/');
    let id;
    try {
      id = decodeURIComponent(key || '');
    } catch {
      id = '';
    }
    const p = projects().find((x) => x.id === id),
      t = tasks().find((x) => x.id === id);
    current = p;
    if (lastHash !== location.hash) {
      tab = 'Darbai';
      lastHash = location.hash;
    }
    root
      .querySelectorAll('nav a')
      .forEach((a) =>
        a.classList.toggle(
          'on',
          a.hash === (type === 'vadovas' ? '#vadovas' : '#portfelis'),
        ),
      );
    $('footer span').textContent = picker.textContent;
    $('#projectTheme').textContent =
      document.documentElement.classList.contains('theme-light') ? '☾' : '☼';
    if (type === 'vadovas') leader();
    else if (type === 'projektas' && p) detail(p);
    else if (type === 'darbas' && t) card(t);
    else portfolio();
  }
  function leave(e) {
    if (!root.hidden && view.querySelector('[data-dirty]')) {
      if (e.type === 'beforeunload') {
        e.preventDefault();
        e.returnValue = true;
      } else if (
        e.target.closest('a[href]') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !confirm('Išeiti neišsaugojus įvestų pakeitimų?')
      )
        e.preventDefault();
    }
  }
  root.addEventListener('click', leave);
  window.addEventListener('beforeunload', leave);
  view.oninput = (e) => {
    if (e.target.form) {
      if (e.target.form.id !== 'edit' && !e.target.value)
        delete e.target.form.dataset.dirty;
      else e.target.form.dataset.dirty = 'true';
    }
  };
  view.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset,
      p = current;
    if (d.action === 'layout') timeline = !timeline;
    else if (d.filter) filter = d.filter;
    else if (d.tab) tab = d.tab;
    else if (d.mode) mode = d.mode;
    else if (d.pick) chosen = d.pick;
    else if (d.action === 'create') return form();
    else if (d.action === 'edit') return form(p);
    else if (d.action === 'task') return newTask(p);
    else if (d.action === 'assign') return assign(p);
    else if (d.action === 'system') return openSystem(system(p.systemId));
    else if (d.action === 'article')
      return openArticle(articles().find((a) => a.id === p.articleId));
    else if (
      d.action === 'seed' &&
      demo() &&
      addExamples(read(), systems(), uid)
    ) {
      commit();
      filter = 'Visi';
      query = '';
    } else if (
      d.action === 'remove' &&
      confirm(
        'Pašalinti projektą „' + p.title + '“? Visi darbai liks darbų sąraše.',
      )
    ) {
      removeProject(read(), p.id);
      commit();
      location.hash = 'portfelis';
      return;
    } else return;
    render();
    if (d.pick && innerWidth <= 760)
      $('#focus').scrollIntoView({ block: 'center' });
  };
  $('#projectTheme').onclick = () => {
    toggleTheme();
    $('#projectTheme').textContent =
      document.documentElement.classList.contains('theme-light') ? '☾' : '☼';
  };
  window.addEventListener('resize', draw);
  return {
    render,
    activate(active) {
      if (active) {
        $('.tools').prepend(saved);
      } else if (!root.hidden) {
        sections.close();
        dialog.close();
        picker.after(saved);
        view.replaceChildren();
      }
      root.hidden = !active;
      hub.hidden = active;
    },
  };
}

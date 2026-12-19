import { I } from './icons.js';
import { mergeLink } from './desk-sync.js';
import { types, safeLink, validDesk, withoutEmptyGroup } from './desk-model.js';
I.search =
  '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';

const icons = [
  'globe',
  'table',
  'table',
  'folder',
  'file',
  'file',
  'folder',
  'puzzle',
  'chat',
  'video',
];
export async function startDesk({ spaces, call, sites }) {
  const $ = (s) => document.querySelector(s),
    join = (a) => a.join(''),
    esc = (s) =>
      String(s)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;'),
    fold = (s) =>
      s
        .toLocaleLowerCase('lt')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''),
    num = (i) => String(i + 1).padStart(2, '0');

  let data,
    groups,
    order,
    pins,
    wide,
    closed = new Set(),
    edit = false,
    q = '',
    choice = 'home',
    sel = -1,
    light = localStorage.getItem('ed3-light') === '1';
  let revision = -1,
    busy = false,
    dirty = false,
    reading = false;
  const d = $('dialog'),
    status = $('#status'),
    space = $('#space');
  for (const x of spaces) space.add(new Option(x.name, x.id));
  const selected =
    sessionStorage.getItem('ed3-space') || localStorage.getItem('ed3-space');
  space.value = spaces.find((x) => x.id === selected)?.id || spaces[0].id;
  sessionStorage.setItem('ed3-space', space.value);
  const deskPath = 'desks/' + space.value;
  const snapshot = () => ({ data, groups, order, pins, wide: [...wide] });
  let base,
    conflict,
    retryTimer,
    failures = 0,
    generation = 0;
  const channel =
    typeof BroadcastChannel === 'function'
      ? new BroadcastChannel('ed-hub-sync')
      : null;
  function applyDesk(desk) {
    ({ data, groups, order, pins } = desk);
    wide = new Set(desk.wide);
    if (!order.includes(choice) && typeof choice === 'number') choice = 'home';
    sel = -1;
    const focus = document.activeElement?.type === 'search';
    frame();
    if (focus) $('.search input').focus();
  }
  function message(msg) {
    status.textContent = msg;
  }
  async function refresh(force = false) {
    if (reading || busy || dirty || d.open) return;
    reading = true;
    const previous = generation;
    try {
      const result = await call(deskPath);
      if (previous !== generation || busy || dirty || d.open) return;
      if (force || result.revision !== revision) {
        if (!validDesk(result.desk)) throw new Error();
        revision = result.revision;
        applyDesk(result.desk);
        base = structuredClone(snapshot());
      }
      $('#retry').hidden = true;
      message(sites ? 'D1 · Prisijungta' : 'SQLite · Prisijungta');
    } catch {
      if (previous !== generation || dirty || busy) return;
      message('Nepavyko atnaujinti. Patikrinkite ryšį.');
      $('#retry').hidden = false;
    } finally {
      reading = false;
    }
  }
  function showConflict() {
    if (!conflict || d.open) return;
    const { merge, latest } = conflict;
    const labels = {
      name: 'Pavadinimas',
      url: 'Adresas',
      tags: 'Paieškos žodžiai',
      t: 'Tipas',
    };
    const value = (x, f) => esc(f === 't' ? types[x[f]] : x[f] || '—');
    modal(
      '<h2>Nuoroda pakeista abiejuose įrenginiuose</h2><p>' +
        esc(merge.mine.name) +
        '</p>' +
        merge.conflicts
          .map(
            (f) =>
              '<h3>' +
              labels[f] +
              '</h3><div class="versions"><small>Serveryje</small><div>' +
              value(merge.theirs, f) +
              '</div><small>Šiame įrenginyje</small><div>' +
              value(merge.mine, f) +
              '</div></div>',
          )
          .join('') +
        '<p>Kiti pakeitimai bus išsaugoti. Pasirinkite, kurią rodomų laukų versiją palikti.</p><div class=spread><button id=remote>Serverio</button><button id=local class=primary>Šio įrenginio</button></div>',
    );
    function choose(local) {
      if (!local) {
        const link = merge.desk.data.find((x) => x.id === merge.mine.id);
        for (const f of merge.conflicts) link[f] = merge.theirs[f];
      }
      d.close();
      conflict = null;
      revision = latest.revision;
      base = structuredClone(latest.desk);
      applyDesk(merge.desk);
      if (JSON.stringify(merge.desk) === JSON.stringify(latest.desk)) {
        dirty = false;
        space.disabled = $('#desk').inert = false;
        $('#compare').hidden = $('#reload').hidden = true;
        message('Įkelta serverio versija');
        refresh();
      } else save();
    }
    $('#remote').onclick = () => choose(false);
    $('#local').onclick = () => choose(true);
  }
  $('#compare').onclick = showConflict;
  async function persist(desk) {
    try {
      return await call(deskPath, 'PUT', { revision, desk });
    } catch (error) {
      if (error.status !== 409) throw error;
      const latest = await call(deskPath);
      if (!validDesk(latest.desk)) throw error;
      if (JSON.stringify(latest.desk) === JSON.stringify(desk)) return latest;
      const merge = mergeLink(base, desk, latest.desk);
      if (!merge) throw error;
      if (merge.conflicts.length) {
        conflict = { latest, merge };
        throw error;
      }
      revision = latest.revision;
      base = structuredClone(latest.desk);
      applyDesk(merge.desk);
      if (JSON.stringify(merge.desk) === JSON.stringify(latest.desk))
        return latest;
      return call(deskPath, 'PUT', { revision, desk: merge.desk });
    }
  }
  async function save() {
    if (busy || conflict || d.open) return;
    clearTimeout(retryTimer);
    generation++;
    dirty = true;
    busy = true;
    $('#compare').hidden = $('#reload').hidden = $('#retry').hidden = true;
    space.disabled = true;
    $('#desk').inert = true;
    message('Saugoma…');
    try {
      const r = await persist(snapshot());
      revision = r.revision;
      base = structuredClone(snapshot());
      failures = 0;
      dirty = false;
      channel?.postMessage(deskPath);
      message('Išsaugota');
      $('#retry').hidden = true;
    } catch (e) {
      message(
        e.status === 409
          ? 'Kitas įrenginys pakeitė duomenis. Pakeitimai neišsaugoti.'
          : 'Neišsaugota. Patikrinkite ryšį ir bandykite dar kartą.',
      );
      $('#retry').hidden = e.status === 409;
      if (conflict) {
        $('#compare').hidden = false;
        showConflict();
      } else if (!e.status || e.status >= 500) {
        message(
          'Neišsaugota. Automatiškai bandysime dar kartą. Neužverkite šio lango.',
        );
        retryTimer = setTimeout(
          () => {
            if (dirty) save();
          },
          Math.min(30000, 4000 * 2 ** failures++),
        );
      }
    } finally {
      busy = false;
      space.disabled = dirty;
      $('#reload').hidden = !dirty;
      $('#desk').inert = !!conflict;
    }
  }
  $('#reload').onclick = () =>
    ask(
      'Atmesti neišsaugotus pakeitimus ir įkelti serverio versiją?',
      'Įkelti',
      () => {
        dirty = false;
        location.reload();
      },
    );
  $('#retry').onclick = () => (dirty ? save() : refresh(true));
  window.onbeforeunload = (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  space.onchange = () => {
    sessionStorage.setItem('ed3-space', space.value);
    localStorage.setItem('ed3-space', space.value);
    location.reload();
  };
  const item = (i) => data.find((x) => x.id === i),
    pin = (i) => pins.includes(i),
    type = (x) =>
      '<span class=type title="' +
      types[x.t] +
      '">' +
      I[icons[x.t]] +
      '</span>',
    button = (a, html, cls = '', label = '', extra = '') =>
      '<button type=button data-a="' +
      a +
      '" class="' +
      cls +
      '" ' +
      (label
        ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"'
        : '') +
      ' ' +
      extra +
      '>' +
      html +
      '</button>',
    pressed = (b) => 'aria-pressed="' + b + '"',
    star = (x) =>
      button(
        'pin:' + x.id,
        I.star,
        'ico ' + (pin(x.id) ? 'pinned' : ''),
        (pin(x.id) ? 'Atsegti · ' : 'Prisegti · ') + x.name,
      ),
    arrows = (prefix, i, idx, len) =>
      button(
        prefix + 'Up:' + i,
        I.arrowUp,
        'ico',
        'Pakelti',
        idx <= 0 ? 'disabled' : '',
      ) +
      button(
        prefix + 'Down:' + i,
        I.arrowDown,
        'ico',
        'Nuleisti',
        idx >= len - 1 ? 'disabled' : '',
      );
  const search = () =>
    '<div class=search>' +
    I.search +
    '<input autocomplete=off type=search aria-label="Ieškoti nuorodų" placeholder="Ieškoti nuorodų…" value="' +
    esc(q) +
    '"><kbd>Ctrl K</kbd>' +
    button('clear', I.close, 'ico', 'Išvalyti paiešką', q ? '' : 'hidden') +
    button(
      'filters',
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>',
      'ico',
      'Filtrai',
      'aria-controls="filters" aria-expanded="false"',
    ) +
    '</div>';

  function showFilters(open) {
    $('#filters').hidden = !open;
    $('[data-a=filters]').setAttribute('aria-expanded', String(open));
  }

  function frame() {
    document.body.className = (light ? 'light ' : '') + (edit ? 'edit' : '');
    $('.demo').hidden = !/^DEMO\b/i.test(space.selectedOptions[0].textContent);
    $('#preferences').innerHTML =
      (!sites ? button('logout', I.user, 'ico', 'Atsijungti') : '') +
      button(
        'theme',
        light ? I.moon : I.sun,
        'ico',
        light ? 'Tamsi tema' : 'Šviesi tema',
      );
    $('#actions').innerHTML = button(
      'edit',
      edit ? I.check + 'Baigti' : I.pencil + 'Tvarkyti',
      edit ? 'primary' : '',
    );
    $('#controls').innerHTML = edit
      ? '<div class="spread toolsEdit">' +
        button('new', I.plus + 'Pridėti nuorodą', 'primary') +
        button('addGroup', I.plus + 'Grupė') +
        '</div>'
      : '<div class="spread top"><div><div class=tag>' +
        countLabel(data.length, 'nuoroda', 'nuorodos', 'nuorodų') +
        ' &nbsp; / &nbsp; ' +
        countLabel(groups.length, 'grupė', 'grupės', 'grupių') +
        '</div><h1>Darbo stalas</h1></div>' +
        search() +
        '</div><div id="filters" class=filters hidden></div>';
    if (!edit) {
      showFilters(searching());
      $('.search input').onfocus = () => showFilters(true);
    }
    render();
  }
  function countLabel(n, one, few, many) {
    const form = new Intl.PluralRules('lt').select(n);
    return n + ' ' + (form === 'one' ? one : form === 'few' ? few : many);
  }
  function row(x, arr, idx, editing = false) {
    let label = esc(x.name),
      p = editing ? 'change' : 'open';
    return (
      '<div class=row>' +
      button(
        p + ':' + x.id,
        type(x) +
          '<span class=grow>' +
          label +
          (!editing && searching()
            ? '<small class=groupLabel>' + esc(groups[x.g]) + '</small>'
            : '') +
          '</span><small>' +
          types[x.t] +
          '</small>' +
          (editing ? I.pencil : I.arrowUpRight),
        'open ' + (!editing && sel === idx ? 'selected' : ''),
        x.name + ' · ' + types[x.t],
      ) +
      star(x) +
      (editing ? arrows('link', x.id, idx, arr.length) : '') +
      '</div>'
    );
  }
  function group(g, i) {
    let a = data.filter((x) => x.g === g),
      folded = closed.has(g) && !edit;
    let head = button(
      'fold:' + g,
      '<span class=num>' +
        num(i) +
        '</span><h2>' +
        esc(groups[g]) +
        '</h2><span class=num>' +
        a.length +
        '</span>' +
        (edit ? '' : folded ? I.arrowDown : I.arrowUp),
      '',
      '',
      'aria-expanded="' + !folded + '" ' + (edit ? 'disabled' : ''),
    );
    return (
      '<section class="box ' +
      (wide.has(g) ? 'wide' : '') +
      '"><div class=heading>' +
      head +
      (edit
        ? button('rename:' + g, I.pencil, 'ico', 'Keisti grupę') +
          arrows('group', g, i, order.length) +
          button(
            'wide:' + g,
            I.table,
            'ico',
            'Dvigubas plotis',
            pressed(wide.has(g)),
          )
        : '') +
      '</div>' +
      (folded
        ? ''
        : '<div class=rows>' +
          join(a.map((x, j) => row(x, a, j, edit))) +
          (a.length ? '' : '<p>Grupė tuščia</p>') +
          '</div>') +
      '</section>'
    );
  }
  const wave =
    '<svg class=art viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden=true>' +
    join(
      [...Array(22).keys()].map(
        (i) =>
          '<path d="M-15 ' +
          (30 + 4 * i) +
          ' C 95 ' +
          (-70 + i * 11) +
          ' 165 ' +
          (230 - i * 7) +
          ' 262 ' +
          (92 + i * 3) +
          ' S 415 ' +
          (24 + i * 8) +
          ' 445 ' +
          (40 + 4 * i) +
          '"/>',
      ),
    ) +
    '</svg>';

  function searching() {
    return choice !== 'home' || q.trim();
  }
  function results() {
    let a =
      choice === 'pins'
        ? pins.map(item)
        : typeof choice === 'number'
          ? data.filter((x) => x.g === choice)
          : order.flatMap((g) => data.filter((x) => x.g === g));
    if (q.trim())
      return a
        .filter((x) =>
          fold(q.trim())
            .split(/\s+/)
            .every((word) =>
              fold(
                [x.name, x.tags, types[x.t], groups[x.g], x.url].join(' '),
              ).includes(word),
            ),
        )
        .sort((a, b) => Number(pin(b.id)) - Number(pin(a.id)));

    return searching() ? a : pins.map(item);
  }
  function render() {
    let out = $('#content'),
      a = results();
    if (edit) {
      out.innerHTML =
        '<div class="editPins"><h2>Greitoji prieiga</h2>' +
        join(
          pins.map(
            (id, j) =>
              '<div class=row><span class=grow>' +
              esc(item(id).name) +
              '</span>' +
              arrows('pin', id, j, pins.length) +
              star(item(id)) +
              '</div>',
          ),
        ) +
        '</div><div class=desk>' +
        join(order.map(group)) +
        '</div>';
      return;
    }
    $('[data-a=clear]').hidden = !q;
    const options = [
      ['home', 'Stalas'],
      ['pins', 'Prisegta'],
      ['all', 'Visos'],
      ...order.map((g) => [g, groups[g]]),
    ];
    $('.filters').innerHTML = join(
      options.map(([k, n]) =>
        button('set:' + k, esc(n), '', '', pressed(choice === k)),
      ),
    );
    const filter = document.createElement('select');
    filter.setAttribute('aria-label', 'Filtruoti pagal grupę');
    filter.add(new Option('Grupė', 'home'));
    for (const g of order) filter.add(new Option(groups[g], g));
    filter.value = typeof choice === 'number' ? choice : 'home';
    filter.onchange = () => {
      choice = filter.value === 'home' ? 'home' : Number(filter.value);
      sel = -1;
      render();
    };
    $('.filters').append(filter);
    const title = options.find(([k]) => k === choice)[1];
    if (searching()) {
      out.innerHTML =
        '<div class="results command"><div class="spread resultHead"><span class=tag>' +
        (q.trim() ? 'Rasta' : esc(title)) +
        ' · ' +
        a.length +
        '</span><span class=hotkey><kbd>↑ ↓</kbd> Rinktis <kbd>Enter</kbd> Atverti</span></div>' +
        (a.length
          ? join(a.map((x, j) => row(x, a, j)))
          : '<div class=empty><h2>' +
            (q.trim() ? 'Nieko nerasta' : 'Čia dar nėra nuorodų') +
            '</h2><p>' +
            (q.trim()
              ? 'Pabandyk kitą pavadinimą, grupę arba failo tipą.'
              : 'Pasirink kitą grupę arba pridėk naują nuorodą.') +
            '</p>' +
            button('all', 'Rodyti visas nuorodas', 'primary') +
            '</div>') +
        '</div>';
      return;
    }

    if (!data.length) {
      out.innerHTML =
        '<section class=empty><h2>Pridėkite pirmąją nuorodą</h2><p>Čia galite laikyti sistemų, „Google Sheets“ ir „OneDrive“ nuorodas.</p>' +
        button('new', I.plus + 'Pridėti nuorodą', 'primary') +
        '</section>';
      return;
    }
    out.innerHTML =
      '<div class="desk tiles">' +
      join(
        a.map((x, j) =>
          button(
            'open:' + x.id,
            (j === 0 ? wave : '') +
              '<span class=spread>' +
              type(x) +
              I.arrowUpRight +
              '</span><span><b>' +
              esc(x.name) +
              '</b><small>' +
              types[x.t] +
              '</small></span>',
            'tile',
          ),
        ),
      ) +
      '</div><div class=desk>' +
      join(order.map(group)) +
      '</div>';
  }
  function modal(html) {
    d.innerHTML =
      '<div class=spread><span class=tag>ED Hub / Nuorodos</span>' +
      button('close', I.close, 'ico', 'Uždaryti') +
      '</div>' +
      html;
    d.setAttribute('aria-label', d.querySelector('h2').textContent);
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }
  function ask(title, action, accept) {
    modal(
      '<h2>' +
        esc(title) +
        '</h2><div class=spread>' +
        button('close', 'Atšaukti') +
        '<button class=primary>' +
        action +
        '</button></div>',
    );
    d.querySelector('.primary').onclick = () => {
      d.close();
      accept();
    };
  }
  function finishEdit() {
    d.close();
    sel = -1;
    q = '';
    choice = 'home';
    frame();
    save();
  }
  function editGroup(index) {
    const adding = index === undefined;
    const removable =
      !adding && groups.length > 1 && !data.some((x) => x.g === index);
    modal(
      '<h2>' +
        (adding ? 'Nauja grupė' : 'Keisti grupę') +
        '</h2><form><label>Grupės pavadinimas<input maxlength=100 required value="' +
        esc(groups[index] || '') +
        '"></label><small role=alert></small><div class=spread>' +
        (removable
          ? button('removeGroup:' + index, I.trash + 'Pašalinti')
          : button('close', 'Atšaukti')) +
        '<button class=primary>Išsaugoti</button></div></form>',
    );
    const input = d.querySelector('input');
    input.focus();
    d.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (
        !name ||
        groups.some((g, i) => i !== index && fold(g) === fold(name))
      ) {
        d.querySelector('[role=alert]').textContent = name
          ? 'Grupė tokiu pavadinimu jau yra.'
          : 'Įveskite grupės pavadinimą.';
        input.focus();
        return;
      }
      if (adding) order.push(groups.push(name) - 1);
      else groups[index] = name;
      finishEdit();
    };
  }
  // An old offline edit must not target a replacement for a deleted link.
  function newLinkId() {
    const parts = new Uint32Array(2);
    let id;
    do {
      crypto.getRandomValues(parts);
      id = (parts[0] & 0x1fffff) * 2 ** 32 + parts[1];
    } while (item(id));
    return id;
  }
  function change(x) {
    const opt = (arr, v) =>
      join(
        arr.map(
          (name, i) =>
            '<option value="' +
            i +
            '" ' +
            (v === i ? 'selected' : '') +
            '>' +
            esc(name) +
            '</option>',
        ),
      );
    modal(
      '<h2>' +
        (x ? 'Keisti nuorodą' : 'Nauja nuoroda') +
        '</h2><form><label>Pavadinimas<input name=name required maxlength=200 value="' +
        esc(x?.name || '') +
        '"></label><label>Adresas<input type=url required maxlength=8192 name=url placeholder="https://" value="' +
        esc(x?.url || '') +
        '"></label><label>Grupė<select name=g>' +
        join(
          order.map(
            (g) =>
              '<option value="' +
              g +
              '" ' +
              (g === x?.g ? 'selected' : '') +
              '>' +
              esc(groups[g]) +
              '</option>',
          ),
        ) +
        '</select></label><label>Tipas<select name=t>' +
        opt(types, x?.t) +
        '</select></label><label>Paieškos žodžiai<input name=tags maxlength=1000 value="' +
        esc(x?.tags || '') +
        '"></label><div class=spread>' +
        (x
          ? button('delete:' + x.id, I.trash + 'Pašalinti')
          : button('close', 'Atšaukti')) +
        '<button class=primary>Išsaugoti</button></div></form>',
    );
    const title = $('form input[name=name]');
    title.oninput = () => title.setCustomValidity('');
    title.focus();
    const url = $('form input[name=url]');
    url.oninput = () => url.setCustomValidity('');
    $('form').onsubmit = (e) => {
      e.preventDefault();
      let z = Object.fromEntries(new FormData(e.target));
      z.name = z.name.trim();
      if (!z.name) {
        title.setCustomValidity('Įveskite nuorodos pavadinimą.');
        return title.reportValidity();
      }
      if (!safeLink(z.url)) {
        url.setCustomValidity(
          'Įveskite HTTP arba HTTPS adresą be prisijungimo duomenų.',
        );
        return url.reportValidity();
      }
      z.t = +z.t;
      z.g = +z.g;
      if (x && x.g === z.g) Object.assign(x, z);
      else {
        const id = x?.id ?? newLinkId();
        if (x) data.splice(data.indexOf(x), 1);
        const last = data.findLastIndex((y) => y.g === z.g);
        data.splice(last < 0 ? data.length : last + 1, 0, { ...x, ...z, id });
        if (!x && pins.length < 6) pins.push(id);
      }
      closed.delete(z.g);
      finishEdit();
    };
  }
  function swap(a, i, dir) {
    let j = i + dir;
    if (i >= 0 && j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]];
  }
  document.addEventListener('click', (e) => {
    let b = e.target.closest('[data-a]');
    if (!b) return;
    let [a, r] = b.dataset.a.split(':'),
      n = Number(r),
      x = item(n),
      dir = a.endsWith('Up') ? -1 : 1;
    if (a === 'logout') {
      if (!dirty) call('logout', 'POST', {}).then(() => location.reload());
      return;
    }
    if (a === 'close') return d.close();
    if (a === 'filters') return showFilters($('#filters').hidden);
    if (a === 'new' || a === 'change') return change(x);

    if (a === 'open') {
      if (safeLink(x.url)) window.open(x.url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (a === 'delete') {
      return ask('Pašalinti nuorodą „' + x.name + '“?', 'Pašalinti', () => {
        data = data.filter((y) => y !== x);
        pins = pins.filter((id) => id !== n);
        finishEdit();
      });
    }
    if (a === 'addGroup') return editGroup();
    if (a === 'rename') return editGroup(n);
    if (a === 'removeGroup') {
      const next = withoutEmptyGroup(snapshot(), n);
      if (!next) return;
      return ask(
        'Pašalinti tuščią grupę „' + groups[n] + '“?',
        'Pašalinti',
        () => {
          ({ groups, order, data } = next);
          wide = new Set(next.wide);
          closed.clear();
          finishEdit();
        },
      );
    }
    sel = -1;
    if (a === 'theme') {
      light = !light;
      localStorage.setItem('ed3-light', light ? '1' : '0');
    }
    if (a === 'edit') {
      edit = !edit;
      q = '';
      choice = 'home';
    }
    if (a === 'set' || a === 'all') {
      choice = a === 'all' ? 'all' : Number.isInteger(n) ? n : r;
      if (choice === 'home' || a === 'all') q = '';
    }
    if (a === 'clear') q = '';
    if (a === 'fold' || a === 'wide') {
      let s = a === 'fold' ? closed : wide;
      s.has(n) ? s.delete(n) : s.add(n);
    }
    if (a === 'pin') {
      if (d.open) d.close();
      pin(n) ? pins.splice(pins.indexOf(n), 1) : pins.push(n);
    }
    if (a.startsWith('pin') && a !== 'pin') swap(pins, pins.indexOf(n), dir);
    if (a.startsWith('group')) swap(order, order.indexOf(n), dir);
    if (a.startsWith('link')) {
      let arr = data.filter((y) => y.g === x.g),
        y = arr[arr.indexOf(x) + dir];
      if (y) {
        let i = data.indexOf(x),
          j = data.indexOf(y);
        [data[i], data[j]] = [y, x];
      }
    }
    frame();

    if (['pin', 'wide'].includes(a) || /Up$|Down$/.test(a)) save();
    if (a === 'edit') scrollTo(0, 0);
    if (a === 'clear') $('.search input').focus();
  });
  document.addEventListener('input', (e) => {
    if (e.target.type === 'search') {
      q = e.target.value;
      showFilters(true);
      sel = -1;
      render();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (d.open || edit || revision < 0 || busy) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      $('input').select();
      return;
    }
    if (e.key === 'Escape') {
      q = '';
      choice = 'home';
      sel = -1;
      frame();
      return;
    }
    if (!searching() || e.target.closest('button,select')) return;
    let a = results();
    if (!a.length) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      $('[data-a="open:' + a[Math.max(sel, 0)].id + '"]').click();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel =
        sel === -1
          ? e.key === 'ArrowDown'
            ? 0
            : a.length - 1
          : (sel + a.length + (e.key === 'ArrowDown' ? 1 : -1)) % a.length;
      render();
      $('.selected').scrollIntoView({ block: 'nearest' });
    }
  });

  await refresh(true);
  function sync() {
    if (dirty && failures) save();
    else refresh();
  }
  channel?.addEventListener('message', (e) => {
    if (e.data === deskPath) refresh();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync();
  });
  window.addEventListener('focus', sync);
  window.addEventListener('online', sync);
  d.addEventListener('close', () => {
    if (!d.open) sync();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 10000);
}

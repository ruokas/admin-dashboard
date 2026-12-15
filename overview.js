import { I } from './icons.js';
import { nextDue } from './planner.js';

const panels = {
  day: 'Dienos darbai',
  directory: 'Sistemos',
  library: 'Žinių bazė',
};
export function preferences(value) {
  const valid = Array.isArray(value?.visible)
    ? value.visible.filter((key) => Object.hasOwn(panels, key))
    : [];
  return {
    stats: value?.stats !== false,
    visible: valid.length
      ? [...new Set(valid)]
      : ['day', 'directory', 'library'],
  };
}

export function notices(tasks, today) {
  const tomorrow = nextDue(today, 'daily');
  return tasks
    .filter((t) => !t.done && t.due && t.due <= tomorrow)
    .map((task) => {
      const label =
        task.due < today
          ? 'Vėluoja'
          : task.due === today
            ? 'Šiandien'
            : 'Rytoj';
      const token = task.due + '-' + label;
      return { task, label, token, read: task.readNotice === token };
    })
    .sort((a, b) => a.task.due.localeCompare(b.task.due));
}

function add(parent, tag, text) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

export function setupOverview(root, read, save, openDay) {
  const settings = add(root, 'dialog');
  settings.className = 'overviewDialog';
  settings.setAttribute('aria-labelledby', 'preferencesTitle');
  settings.innerHTML = `
    <h2 id="preferencesTitle">Pritaikyti apžvalgą</h2>
    <label><input type="checkbox" checked> Rodyti darbų rodiklius</label>
    <small>Pasirinkite bent vieną skiltį ir nustatykite jų eilę.</small>
    <div class="panelOptions"></div>
    <footer><button>Atkurti</button><button>Atšaukti</button><button>Išsaugoti</button></footer>`;
  const stats = settings.querySelector('input');
  const list = settings.querySelector('.panelOptions');
  const [reset, cancel, apply] = settings.querySelectorAll('footer button');
  function options(prefs) {
    stats.checked = prefs.stats;
    list.replaceChildren();
    for (const key of new Set([...prefs.visible, ...Object.keys(panels)])) {
      const row = add(list, 'div');
      const label = add(row, 'label');
      const box = add(label, 'input');
      box.type = 'checkbox';
      box.checked = prefs.visible.includes(key);
      box.value = key;
      label.append(panels[key]);
      for (const up of [true, false]) {
        const btn = add(row, 'button');
        btn.innerHTML = up ? I.arrowUp : I.arrowDown;
        btn.setAttribute(
          'aria-label',
          panels[key] + (up ? ' aukštyn' : ' žemyn'),
        );
        btn.onclick = () => {
          if (up) list.insertBefore(row, row.previousElementSibling);
          else list.insertBefore(row.nextElementSibling, row);
          sync();
          (btn.disabled ? row.querySelector('input') : btn).focus();
        };
      }
    }
    sync();
  }
  function sync() {
    apply.disabled = !list.querySelector(':checked');
    for (const row of list.children) {
      const [up, down] = row.querySelectorAll('button');
      up.disabled = !row.previousElementSibling;
      down.disabled = !row.nextElementSibling;
    }
  }
  list.onchange = sync;
  reset.onclick = () => options(preferences());
  cancel.onclick = () => settings.close();
  apply.onclick = () => {
    read().overview = {
      stats: stats.checked,
      visible: [...list.querySelectorAll(':checked')].map((el) => el.value),
    };
    settings.close();
    save();
  };
  const customize = root.querySelector('#customize');
  customize.onclick = () => {
    options(preferences(read().overview));
    settings.showModal();
  };

  const bell = root.querySelector('#alerts');
  const center = add(root, 'dialog');
  center.className = 'overviewDialog';
  center.setAttribute('aria-labelledby', 'noticesTitle');
  center.innerHTML = `<h2 id="noticesTitle">Pranešimai<button aria-label="Uždaryti">${I.close}</button></h2>
    <small>Vėluojantys darbai ir šiandienos bei rytojaus terminai</small>
    <div class="noticeItems"></div><footer><button>Pažymėti visus skaitytais</button></footer>`;
  const items = center.querySelector('.noticeItems');
  const mark = center.querySelector('footer button');
  center.querySelector('h2 button').onclick = () => center.close();
  bell.onclick = () => {
    center.showModal();
    renderEvents();
  };
  let renderEvents;
  function updateAlerts(tasks, today) {
    const events = notices(tasks, today);
    const count = events.filter((n) => !n.read).length;
    bell.querySelector('b').textContent = count || '';
    bell.setAttribute('aria-label', 'Pranešimai · neskaityta ' + count);
    renderEvents = () => renderRows(events, count);
    if (center.open) renderEvents();
  }
  function renderRows(events, count) {
    items.replaceChildren();
    if (!events.length) add(items, 'p', 'Artėjančių ar pradelstų darbų nėra.');
    for (const event of events) {
      const { task, token, label } = event;
      const row = add(items, 'div');
      const jump = add(row, 'button');
      row.classList.toggle('is-new', !event.read);
      add(jump, 'span', task.title);
      add(jump, 'small', label + ' · ' + task.due);
      jump.onclick = () => {
        task.readNotice = token;
        center.close();
        save();
        openDay(task.due);
      };
      const toggle = add(row, 'button');
      toggle.innerHTML = event.read ? I.eye : I.check;
      toggle.title =
        (event.read ? 'Pažymėti neskaitytu · ' : 'Pažymėti skaitytu · ') +
        task.title;
      toggle.setAttribute('aria-label', toggle.title);
      toggle.onclick = () => {
        task.readNotice = event.read ? null : token;
        save();
        items.children[events.indexOf(event)]?.lastElementChild.focus();
      };
    }
    mark.disabled = !count;
    mark.onclick = () => {
      for (const n of events) n.task.readNotice = n.token;
      save();
    };
  }
  return (tasks, today, home) => {
    updateAlerts(tasks, today);
    customize.hidden = !home;
    const prefs = preferences(read().overview);
    const content = root.querySelector('#contentPanels');
    const order = home ? prefs.visible : Object.keys(panels);
    let index = 0;
    for (const key of new Set([...order, ...Object.keys(panels)])) {
      const panel = root.querySelector('#' + key);
      if (home) panel.hidden = !order.includes(key);
      if (content.children[index] !== panel)
        content.insertBefore(panel, content.children[index]);
      index++;
    }
    if (home) root.querySelector('.stats').hidden = !prefs.stats;
  };
}
